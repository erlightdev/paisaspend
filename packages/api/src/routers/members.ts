import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import {
	invitation,
	member,
	organization,
	session,
	user,
} from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	permissions,
	projectMembers,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { syncMemberRoleSummary } from "../rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	assertCanGrantPermissions,
	assertNotLastOrganizationOwner,
	requireOrganizationPermission,
} from "../rbac/evaluator";
import { assertSeatAvailable, getSeatUsage } from "../rbac/seats";

export const membersRouter = {
	list: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.read",
				{ readOnly: true },
			);

			const memberRows = await context.db
				.select({
					id: member.id,
					userId: member.userId,
					status: member.status,
					role: member.role,
					suspendedAt: member.suspendedAt,
					suspendedReason: member.suspendedReason,
					createdAt: member.createdAt,
					userName: user.name,
					userEmail: user.email,
					userImage: user.image,
				})
				.from(member)
				.innerJoin(user, eq(member.userId, user.id))
				.where(eq(member.organizationId, input.organizationId))
				.orderBy(desc(member.createdAt));

			const assignments = await context.db
				.select({
					userId: memberRoleAssignments.userId,
					roleId: roles.id,
					roleSlug: roles.slug,
					roleName: roles.name,
					isSystem: roles.isSystem,
				})
				.from(memberRoleAssignments)
				.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
				.where(
					and(
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.scope, "organization"),
						isNull(memberRoleAssignments.projectId),
					),
				);

			const rolesByUser = new Map<
				string,
				Array<{ id: string; slug: string; name: string; isSystem: boolean }>
			>();
			for (const a of assignments) {
				const list = rolesByUser.get(a.userId) ?? [];
				list.push({
					id: a.roleId,
					slug: a.roleSlug,
					name: a.roleName,
					isSystem: a.isSystem,
				});
				rolesByUser.set(a.userId, list);
			}

			const canSeeInvites = authz.permissions.has(
				"organization.members.invite",
			);
			const inviteRows = canSeeInvites
				? await context.db
						.select({
							id: invitation.id,
							email: invitation.email,
							role: invitation.role,
							status: invitation.status,
							expiresAt: invitation.expiresAt,
							createdAt: invitation.createdAt,
							inviterName: user.name,
						})
						.from(invitation)
						.innerJoin(user, eq(invitation.inviterId, user.id))
						.where(eq(invitation.organizationId, input.organizationId))
						.orderBy(desc(invitation.createdAt))
				: [];

			const filteredInvites = authz.isOrganizationOwner
				? inviteRows
				: inviteRows.filter(
						(inv) => !inv.role.split(",").includes("organization_owner"),
					);

			return {
				members: memberRows.map((m) => ({
					...m,
					roles: rolesByUser.get(m.userId) ?? [],
				})),
				invitations: filteredInvites,
				seats: await getSeatUsage(context.db, input.organizationId),
			};
		}),

	invite: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				email: z.email(),
				roleIds: z.array(z.string().min(1)).min(1),
				expiresInHours: z
					.number()
					.int()
					.min(1)
					.max(24 * 30)
					.default(24 * 7),
				replaceExisting: z.boolean().default(true),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.invite",
			);

			const normalizedEmail = input.email.trim().toLowerCase();
			const uniqueRoleIds = [...new Set(input.roleIds)];

			const targetRoles = await context.db
				.select()
				.from(roles)
				.where(
					and(
						inArray(roles.id, uniqueRoleIds),
						eq(roles.scope, "organization"),
						isNull(roles.projectId),
						or(
							eq(roles.isSystem, true),
							eq(roles.organizationId, input.organizationId),
						),
					),
				);

			if (targetRoles.length !== uniqueRoleIds.length) {
				throw new ORPCError("BAD_REQUEST", {
					message:
						"One or more selected roles are invalid for this organization.",
				});
			}

			if (
				uniqueRoleIds.includes(SYSTEM_ROLE_IDS.ORG_OWNER) &&
				!authz.isOrganizationOwner
			) {
				throw new ORPCError("FORBIDDEN", {
					message:
						"Only an Organization Owner can invite another Organization Owner.",
				});
			}

			const permRows = await context.db
				.select({ key: permissions.key })
				.from(rolePermissions)
				.innerJoin(
					permissions,
					eq(rolePermissions.permissionId, permissions.id),
				)
				.where(inArray(rolePermissions.roleId, uniqueRoleIds));

			assertCanGrantPermissions(
				authz.permissions,
				permRows.map((p) => p.key),
				authz.isOrganizationOwner,
			);

			const [existingMember] = await context.db
				.select({ id: member.id })
				.from(member)
				.innerJoin(user, eq(member.userId, user.id))
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(sql`lower(${user.email})`, normalizedEmail),
					),
				)
				.limit(1);

			if (existingMember) {
				throw new ORPCError("BAD_REQUEST", {
					message: "This user is already a member of the organization.",
				});
			}

			// A replaced invitation to the same email gives its seat back.
			await assertSeatAvailable(context.db, input.organizationId, {
				exceptEmail: input.replaceExisting ? normalizedEmail : undefined,
			});

			const roleSummary = targetRoles.map((r) => r.slug).join(",");
			const expiresAt = new Date(
				Date.now() + input.expiresInHours * 60 * 60 * 1000,
			);
			const invitationId = crypto.randomUUID();

			const created = await context.db.transaction(async (tx) => {
				if (input.replaceExisting) {
					await tx
						.update(invitation)
						.set({ status: "canceled" })
						.where(
							and(
								eq(invitation.organizationId, input.organizationId),
								eq(sql`lower(${invitation.email})`, normalizedEmail),
								eq(invitation.status, "pending"),
							),
						);
				}

				const [inv] = await tx
					.insert(invitation)
					.values({
						id: invitationId,
						organizationId: input.organizationId,
						email: normalizedEmail,
						role: roleSummary,
						status: "pending",
						expiresAt,
						inviterId: context.user.id,
					})
					.returning();

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.invitation.created",
					targetType: "invitation",
					targetId: invitationId,
					metadata: {
						email: normalizedEmail,
						roles: targetRoles.map((r) => r.slug),
						expiresAt: expiresAt.toISOString(),
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				if (!inv) {
					throw new ORPCError("INTERNAL_SERVER_ERROR", {
						message: "Failed to create invitation.",
					});
				}
				return inv;
			});

			return created;
		}),

	cancelInvitation: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				invitationId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.remove",
			);

			const [existing] = await context.db
				.select()
				.from(invitation)
				.where(
					and(
						eq(invitation.id, input.invitationId),
						eq(invitation.organizationId, input.organizationId),
					),
				)
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Invitation not found.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.update(invitation)
					.set({ status: "canceled" })
					.where(eq(invitation.id, existing.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.invitation.canceled",
					targetType: "invitation",
					targetId: existing.id,
					metadata: { email: existing.email },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	listMyInvitations: protectedProcedure.handler(async ({ context }) => {
		const rows = await context.db
			.select({
				id: invitation.id,
				organizationId: invitation.organizationId,
				organizationName: organization.name,
				organizationSlug: organization.slug,
				email: invitation.email,
				role: invitation.role,
				status: invitation.status,
				expiresAt: invitation.expiresAt,
				createdAt: invitation.createdAt,
				inviterName: user.name,
			})
			.from(invitation)
			.innerJoin(organization, eq(invitation.organizationId, organization.id))
			.innerJoin(user, eq(invitation.inviterId, user.id))
			.where(
				and(
					eq(sql`lower(${invitation.email})`, context.user.email.toLowerCase()),
					eq(invitation.status, "pending"),
					gt(invitation.expiresAt, new Date()),
				),
			)
			.orderBy(desc(invitation.createdAt));

		return rows;
	}),

	acceptInvitation: protectedProcedure
		.input(z.object({ invitationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const [inv] = await context.db
				.select()
				.from(invitation)
				.where(eq(invitation.id, input.invitationId))
				.limit(1);

			if (!inv) {
				throw new ORPCError("NOT_FOUND", { message: "Invitation not found." });
			}

			if (inv.email.toLowerCase() !== context.user.email.toLowerCase()) {
				throw new ORPCError("FORBIDDEN", {
					message: "This invitation was issued to a different email address.",
				});
			}

			if (inv.status !== "pending") {
				throw new ORPCError("BAD_REQUEST", {
					message: `This invitation is already ${inv.status}.`,
				});
			}

			if (inv.expiresAt.getTime() <= Date.now()) {
				await context.db
					.update(invitation)
					.set({ status: "expired" })
					.where(eq(invitation.id, inv.id));
				throw new ORPCError("BAD_REQUEST", {
					message: "This invitation has expired.",
				});
			}

			const [org] = await context.db
				.select({ id: organization.id, status: organization.status })
				.from(organization)
				.where(eq(organization.id, inv.organizationId))
				.limit(1);

			if (org?.status !== "active") {
				throw new ORPCError("BAD_REQUEST", {
					message: "Organization is no longer active.",
				});
			}

			const roleSlugs = inv.role
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean);

			const matchedRoles =
				roleSlugs.length > 0
					? await context.db
							.select({ id: roles.id, slug: roles.slug })
							.from(roles)
							.where(
								and(
									eq(roles.scope, "organization"),
									isNull(roles.projectId),
									inArray(roles.slug, roleSlugs),
									or(
										eq(roles.isSystem, true),
										eq(roles.organizationId, inv.organizationId),
									),
								),
							)
					: [];

			const roleIdsToAssign =
				matchedRoles.length > 0
					? matchedRoles.map((r) => r.id)
					: [SYSTEM_ROLE_IDS.ORG_MEMBER];

			await context.db.transaction(async (tx) => {
				const [existingMember] = await tx
					.select({ id: member.id })
					.from(member)
					.where(
						and(
							eq(member.organizationId, inv.organizationId),
							eq(member.userId, context.user.id),
						),
					)
					.limit(1);

				if (!existingMember) {
					await tx.insert(member).values({
						id: crypto.randomUUID(),
						organizationId: inv.organizationId,
						userId: context.user.id,
						role: inv.role,
						status: "active",
					});
				} else {
					await tx
						.update(member)
						.set({ status: "active", suspendedAt: null, suspendedReason: null })
						.where(eq(member.id, existingMember.id));
				}

				for (const roleId of roleIdsToAssign) {
					await tx
						.insert(memberRoleAssignments)
						.values({
							id: crypto.randomUUID(),
							userId: context.user.id,
							roleId,
							scope: "organization",
							organizationId: inv.organizationId,
							projectId: null,
							assignedBy: inv.inviterId,
						})
						.onConflictDoNothing();
				}

				await syncMemberRoleSummary(tx, context.user.id, inv.organizationId);

				await tx
					.update(invitation)
					.set({ status: "accepted" })
					.where(eq(invitation.id, inv.id));

				await tx
					.update(session)
					.set({ activeOrganizationId: inv.organizationId })
					.where(eq(session.id, context.session.session.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: inv.organizationId,
					action: "organization.invitation.accepted",
					targetType: "invitation",
					targetId: inv.id,
					metadata: { roles: roleIdsToAssign },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { organizationId: inv.organizationId };
		}),

	rejectInvitation: protectedProcedure
		.input(z.object({ invitationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const [inv] = await context.db
				.select()
				.from(invitation)
				.where(eq(invitation.id, input.invitationId))
				.limit(1);

			if (!inv) {
				throw new ORPCError("NOT_FOUND", { message: "Invitation not found." });
			}

			if (inv.email.toLowerCase() !== context.user.email.toLowerCase()) {
				throw new ORPCError("FORBIDDEN", {
					message: "This invitation was issued to a different email address.",
				});
			}

			if (inv.status !== "pending") {
				throw new ORPCError("BAD_REQUEST", {
					message: `Invitation is already ${inv.status}.`,
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.update(invitation)
					.set({ status: "rejected" })
					.where(eq(invitation.id, inv.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: inv.organizationId,
					action: "organization.invitation.rejected",
					targetType: "invitation",
					targetId: inv.id,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	assignRoles: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				userId: z.string().min(1),
				roleIds: z.array(z.string().min(1)).min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.update",
			);

			const [targetMember] = await context.db
				.select()
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.userId),
					),
				)
				.limit(1);

			if (!targetMember) {
				throw new ORPCError("NOT_FOUND", {
					message: "Member not found in this organization.",
				});
			}

			const uniqueRoleIds = [...new Set(input.roleIds)];
			const targetRoles = await context.db
				.select()
				.from(roles)
				.where(
					and(
						inArray(roles.id, uniqueRoleIds),
						eq(roles.scope, "organization"),
						isNull(roles.projectId),
						or(
							eq(roles.isSystem, true),
							eq(roles.organizationId, input.organizationId),
						),
					),
				);

			if (targetRoles.length !== uniqueRoleIds.length) {
				throw new ORPCError("BAD_REQUEST", {
					message: "One or more roles are invalid for this organization.",
				});
			}

			const currentAssignments = await context.db
				.select({ roleId: memberRoleAssignments.roleId })
				.from(memberRoleAssignments)
				.where(
					and(
						eq(memberRoleAssignments.userId, input.userId),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.scope, "organization"),
						isNull(memberRoleAssignments.projectId),
					),
				);

			const currentlyOwner = currentAssignments.some(
				(a) => a.roleId === SYSTEM_ROLE_IDS.ORG_OWNER,
			);
			const nextOwner = uniqueRoleIds.includes(SYSTEM_ROLE_IDS.ORG_OWNER);

			if ((currentlyOwner || nextOwner) && !authz.isOrganizationOwner) {
				throw new ORPCError("FORBIDDEN", {
					message:
						"Only an Organization Owner can assign or modify owner roles.",
				});
			}

			if (currentlyOwner && !nextOwner) {
				await assertNotLastOrganizationOwner(
					context.db,
					input.organizationId,
					input.userId,
				);
			}

			const currentRoleIds = currentAssignments.map((a) => a.roleId);
			const affectedRoleIds = [
				...new Set([...currentRoleIds, ...uniqueRoleIds]),
			];
			if (affectedRoleIds.length > 0) {
				const affectedPerms = await context.db
					.select({ key: permissions.key })
					.from(rolePermissions)
					.innerJoin(
						permissions,
						eq(rolePermissions.permissionId, permissions.id),
					)
					.where(inArray(rolePermissions.roleId, affectedRoleIds));

				assertCanGrantPermissions(
					authz.permissions,
					affectedPerms.map((p) => p.key),
					authz.isOrganizationOwner,
				);
			}

			await context.db.transaction(async (tx) => {
				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.organizationId, input.organizationId),
							eq(memberRoleAssignments.scope, "organization"),
							isNull(memberRoleAssignments.projectId),
						),
					);

				for (const roleId of uniqueRoleIds) {
					await tx.insert(memberRoleAssignments).values({
						id: crypto.randomUUID(),
						userId: input.userId,
						roleId,
						scope: "organization",
						organizationId: input.organizationId,
						projectId: null,
						assignedBy: context.user.id,
					});
				}

				await syncMemberRoleSummary(tx, input.userId, input.organizationId);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.member.roles_updated",
					targetType: "user",
					targetId: input.userId,
					metadata: {
						roleSlugs: targetRoles.map((r) => r.slug),
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	setStatus: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				userId: z.string().min(1),
				status: z.enum(["active", "suspended"]),
				reason: z.string().trim().max(300).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.suspend",
			);

			if (input.userId === context.user.id) {
				throw new ORPCError("BAD_REQUEST", {
					message: "You cannot suspend yourself.",
				});
			}

			const targetAssignments = await context.db
				.select({ roleId: memberRoleAssignments.roleId })
				.from(memberRoleAssignments)
				.where(
					and(
						eq(memberRoleAssignments.userId, input.userId),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.scope, "organization"),
					),
				);

			const targetIsOwner = targetAssignments.some(
				(a) => a.roleId === SYSTEM_ROLE_IDS.ORG_OWNER,
			);
			if (targetIsOwner && !authz.isOrganizationOwner) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only an Organization Owner can suspend another owner.",
				});
			}

			if (input.status === "suspended" && targetIsOwner) {
				await assertNotLastOrganizationOwner(
					context.db,
					input.organizationId,
					input.userId,
				);
			}

			await context.db.transaction(async (tx) => {
				await tx
					.update(member)
					.set({
						status: input.status,
						suspendedAt: input.status === "suspended" ? new Date() : null,
						suspendedReason:
							input.status === "suspended" ? (input.reason ?? null) : null,
					})
					.where(
						and(
							eq(member.organizationId, input.organizationId),
							eq(member.userId, input.userId),
						),
					);

				if (input.status === "suspended") {
					await tx
						.update(session)
						.set({ activeOrganizationId: null })
						.where(
							and(
								eq(session.userId, input.userId),
								eq(session.activeOrganizationId, input.organizationId),
							),
						);
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action:
						input.status === "suspended"
							? "organization.member.suspended"
							: "organization.member.reactivated",
					targetType: "user",
					targetId: input.userId,
					metadata: { reason: input.reason ?? null },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	remove: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				userId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.remove",
			);

			const [targetMember] = await context.db
				.select({ id: member.id })
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.userId),
					),
				)
				.limit(1);

			if (!targetMember) {
				throw new ORPCError("NOT_FOUND", {
					message: "Member not found.",
				});
			}

			const targetAssignments = await context.db
				.select({ roleId: memberRoleAssignments.roleId })
				.from(memberRoleAssignments)
				.where(
					and(
						eq(memberRoleAssignments.userId, input.userId),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.scope, "organization"),
					),
				);

			if (
				targetAssignments.some((a) => a.roleId === SYSTEM_ROLE_IDS.ORG_OWNER) &&
				!authz.isOrganizationOwner
			) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only an Organization Owner can remove another owner.",
				});
			}

			await assertNotLastOrganizationOwner(
				context.db,
				input.organizationId,
				input.userId,
			);

			await context.db.transaction(async (tx) => {
				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.organizationId, input.organizationId),
						),
					);

				await tx
					.delete(projectMembers)
					.where(
						and(
							eq(projectMembers.userId, input.userId),
							eq(projectMembers.organizationId, input.organizationId),
						),
					);

				await tx
					.delete(member)
					.where(
						and(
							eq(member.userId, input.userId),
							eq(member.organizationId, input.organizationId),
						),
					);

				await tx
					.update(session)
					.set({ activeOrganizationId: null })
					.where(
						and(
							eq(session.userId, input.userId),
							eq(session.activeOrganizationId, input.organizationId),
						),
					);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.member.removed",
					targetType: "user",
					targetId: input.userId,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	leave: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const [existingMember] = await context.db
				.select({ id: member.id })
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, context.user.id),
					),
				)
				.limit(1);

			if (!existingMember) {
				throw new ORPCError("NOT_FOUND", {
					message: "You are not a member of this organization.",
				});
			}

			await assertNotLastOrganizationOwner(
				context.db,
				input.organizationId,
				context.user.id,
			);

			const [targetOrg] = await context.db
				.select({
					id: organization.id,
					createdByUserId: organization.createdByUserId,
				})
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (targetOrg?.createdByUserId === context.user.id) {
				throw new ORPCError("FORBIDDEN", {
					message: "You cannot leave an organization you created.",
				});
			}

			const userMemberships = await context.db
				.select({ id: member.id })
				.from(member)
				.where(eq(member.userId, context.user.id));

			if (userMemberships.length <= 1) {
				throw new ORPCError("FORBIDDEN", {
					message: "You cannot leave your only organization.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, context.user.id),
							eq(memberRoleAssignments.organizationId, input.organizationId),
						),
					);
				await tx
					.delete(projectMembers)
					.where(
						and(
							eq(projectMembers.userId, context.user.id),
							eq(projectMembers.organizationId, input.organizationId),
						),
					);
				await tx.delete(member).where(eq(member.id, existingMember.id));

				await tx
					.update(session)
					.set({ activeOrganizationId: null })
					.where(
						and(
							eq(session.userId, context.user.id),
							eq(session.activeOrganizationId, input.organizationId),
						),
					);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.member.left",
					targetType: "user",
					targetId: context.user.id,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),
};
