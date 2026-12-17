import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import {
	member,
	organization,
	session,
	user,
} from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	projectMembers,
	projects,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, count, desc, eq, inArray, isNull, or } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { syncMemberRoleSummary } from "../rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	assertNotLastOrganizationOwner,
	requirePlatformPermission,
} from "../rbac/evaluator";
import {
	getSlugChangeAvailability,
	MAX_ORG_SLUG_LENGTH,
	MIN_ORG_SLUG_LENGTH,
	ORG_SLUG_REGEX,
} from "../rbac/org-policy";
import {
	assertOrganizationSlugUsable,
	createOwnedOrganizationInTx,
	rethrowSlugConflict,
} from "../rbac/org-slug";

export const platformOrgProcedures = {
	listOrganizations: protectedProcedure.handler(async ({ context }) => {
		await requirePlatformPermission(
			context.db,
			context.user.id,
			"platform.organizations.read",
		);

		const orgs = await context.db
			.select({
				id: organization.id,
				name: organization.name,
				slug: organization.slug,
				logo: organization.logo,
				metadata: organization.metadata,
				status: organization.status,
				createdByUserId: organization.createdByUserId,
				slugUpdatedAt: organization.slugUpdatedAt,
				createdAt: organization.createdAt,
				updatedAt: organization.updatedAt,
				archivedAt: organization.archivedAt,
				creatorName: user.name,
				creatorEmail: user.email,
			})
			.from(organization)
			.leftJoin(user, eq(organization.createdByUserId, user.id))
			.orderBy(desc(organization.createdAt));

		const memberCounts = await context.db
			.select({
				organizationId: member.organizationId,
				value: count(),
			})
			.from(member)
			.groupBy(member.organizationId);

		const projectCounts = await context.db
			.select({
				organizationId: projects.organizationId,
				value: count(),
			})
			.from(projects)
			.groupBy(projects.organizationId);

		const memberMap = new Map(
			memberCounts.map((m) => [m.organizationId, m.value]),
		);
		const projectMap = new Map(
			projectCounts.map((p) => [p.organizationId, p.value]),
		);

		return orgs.map((o) => ({
			...o,
			memberCount: memberMap.get(o.id) ?? 0,
			projectCount: projectMap.get(o.id) ?? 0,
		}));
	}),

	getOrganizationDetails: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.read",
			);

			const [org] = await context.db
				.select()
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!org) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			const [creator] = org.createdByUserId
				? await context.db
						.select({ id: user.id, name: user.name, email: user.email })
						.from(user)
						.where(eq(user.id, org.createdByUserId))
						.limit(1)
				: [null];

			const memberRows = await context.db
				.select({
					id: member.id,
					userId: member.userId,
					status: member.status,
					role: member.role,
					createdAt: member.createdAt,
					userName: user.name,
					userEmail: user.email,
				})
				.from(member)
				.innerJoin(user, eq(member.userId, user.id))
				.where(eq(member.organizationId, input.organizationId))
				.orderBy(user.name);

			const roleRows = await context.db
				.select({
					userId: memberRoleAssignments.userId,
					roleId: roles.id,
					roleSlug: roles.slug,
					roleName: roles.name,
				})
				.from(memberRoleAssignments)
				.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
				.where(
					and(
						eq(memberRoleAssignments.scope, "organization"),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						isNull(memberRoleAssignments.projectId),
					),
				);

			const orgProjects = await context.db
				.select({
					id: projects.id,
					name: projects.name,
					slug: projects.slug,
					status: projects.status,
				})
				.from(projects)
				.where(eq(projects.organizationId, input.organizationId))
				.orderBy(projects.name);

			const orgRoles = await context.db
				.select({
					id: roles.id,
					slug: roles.slug,
					name: roles.name,
					isSystem: roles.isSystem,
				})
				.from(roles)
				.where(
					and(
						eq(roles.scope, "organization"),
						isNull(roles.projectId),
						or(
							eq(roles.isSystem, true),
							eq(roles.organizationId, input.organizationId),
						),
					),
				);

			const rolesByUser = new Map<
				string,
				Array<{ id: string; slug: string; name: string }>
			>();
			for (const row of roleRows) {
				const list = rolesByUser.get(row.userId) ?? [];
				list.push({ id: row.roleId, slug: row.roleSlug, name: row.roleName });
				rolesByUser.set(row.userId, list);
			}

			return {
				organization: org,
				creator: creator ?? null,
				slugPolicy: getSlugChangeAvailability({
					createdAt: org.createdAt,
					slugUpdatedAt: org.slugUpdatedAt,
				}),
				members: memberRows.map((m) => ({
					...m,
					roles: rolesByUser.get(m.userId) ?? [],
				})),
				projects: orgProjects,
				orgRoles,
			};
		}),

	createOrganization: protectedProcedure
		.input(
			z.object({
				name: z.string().trim().min(2).max(80),
				slug: z
					.string()
					.trim()
					.toLowerCase()
					.min(MIN_ORG_SLUG_LENGTH)
					.max(MAX_ORG_SLUG_LENGTH)
					.regex(
						ORG_SLUG_REGEX,
						"Slug may only contain lowercase letters, numbers, and hyphens.",
					),
				logo: z.string().trim().url().optional().or(z.literal("")),
				ownerUserId: z.string().min(1).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.create",
			);

			const ownerUserId = input.ownerUserId ?? context.user.id;
			const [owner] = await context.db
				.select({ id: user.id, banned: user.banned })
				.from(user)
				.where(eq(user.id, ownerUserId))
				.limit(1);

			if (!owner) {
				throw new ORPCError("NOT_FOUND", {
					message: "Selected owner user was not found.",
				});
			}
			if (owner.banned) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot assign a banned user as organization owner.",
				});
			}

			return context.db.transaction(async (tx) => {
				const created = await createOwnedOrganizationInTx(tx, {
					userId: ownerUserId,
					sessionId:
						ownerUserId === context.user.id ? context.session.session.id : null,
					name: input.name,
					slug: input.slug,
					logo: input.logo || null,
					metadata: { createdByPlatformAdmin: context.user.id },
					requestMeta: context.requestMeta,
				});

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					organizationId: created.id,
					action: "platform.organization.created",
					targetType: "organization",
					targetId: created.id,
					metadata: {
						name: created.name,
						slug: created.slug,
						ownerUserId,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return created;
			});
		}),

	updateOrganization: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				name: z.string().trim().min(2).max(80),
				slug: z
					.string()
					.trim()
					.toLowerCase()
					.min(MIN_ORG_SLUG_LENGTH)
					.max(MAX_ORG_SLUG_LENGTH)
					.regex(
						ORG_SLUG_REGEX,
						"Slug may only contain lowercase letters, numbers, and hyphens.",
					),
				logo: z.string().trim().url().nullable().optional().or(z.literal("")),
				status: z.enum(["active", "suspended", "archived"]),
				seatLimit: z.number().int().min(1).max(10_000).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.update",
			);

			const [existing] = await context.db
				.select()
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			if (input.status === "suspended" && existing.status !== "suspended") {
				await requirePlatformPermission(
					context.db,
					context.user.id,
					"platform.organizations.suspend",
				);
			}

			const isSlugChanged = input.slug !== existing.slug;
			if (isSlugChanged) {
				await assertOrganizationSlugUsable(
					context.db,
					input.slug,
					input.organizationId,
				);
			}

			const now = new Date();
			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(organization)
					.set({
						name: input.name,
						slug: input.slug,
						...(isSlugChanged ? { slugUpdatedAt: now } : {}),
						...(input.logo !== undefined ? { logo: input.logo || null } : {}),
						...(input.seatLimit !== undefined
							? { seatLimit: input.seatLimit }
							: {}),
						status: input.status,
						archivedAt:
							input.status === "archived" ? (existing.archivedAt ?? now) : null,
					})
					.where(eq(organization.id, input.organizationId))
					.returning()
					.catch(rethrowSlugConflict);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					organizationId: input.organizationId,
					action: "platform.organization.updated",
					targetType: "organization",
					targetId: input.organizationId,
					metadata: {
						previousName: existing.name,
						nextName: input.name,
						previousSlug: existing.slug,
						nextSlug: input.slug,
						previousStatus: existing.status,
						nextStatus: input.status,
						previousSeatLimit: existing.seatLimit,
						nextSeatLimit: input.seatLimit ?? existing.seatLimit,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return updated;
		}),

	updateOrganizationStatus: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				status: z.enum(["active", "suspended", "archived"]),
				reason: z.string().trim().max(300).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				input.status === "suspended"
					? "platform.organizations.suspend"
					: "platform.organizations.update",
			);

			const [existing] = await context.db
				.select()
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(organization)
					.set({
						status: input.status,
						archivedAt: input.status === "archived" ? new Date() : null,
					})
					.where(eq(organization.id, input.organizationId))
					.returning();

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					organizationId: input.organizationId,
					action: `platform.organization.${input.status}`,
					targetType: "organization",
					targetId: input.organizationId,
					metadata: {
						previousStatus: existing.status,
						nextStatus: input.status,
						reason: input.reason ?? null,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return updated;
		}),

	manageOrganizationMember: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				userId: z.string().min(1),
				roleIds: z.array(z.string().min(1)).min(1),
				status: z.enum(["active", "suspended"]).default("active"),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.update",
			);

			const [[org], [targetUser]] = await Promise.all([
				context.db
					.select({ id: organization.id })
					.from(organization)
					.where(eq(organization.id, input.organizationId))
					.limit(1),
				context.db
					.select({ id: user.id, banned: user.banned })
					.from(user)
					.where(eq(user.id, input.userId))
					.limit(1),
			]);

			if (!org) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}
			if (!targetUser) {
				throw new ORPCError("NOT_FOUND", { message: "User not found." });
			}

			const uniqueRoleIds = [...new Set(input.roleIds)];
			const validRoles = await context.db
				.select({ id: roles.id, slug: roles.slug })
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

			if (validRoles.length !== uniqueRoleIds.length) {
				throw new ORPCError("BAD_REQUEST", {
					message: "One or more organization roles are invalid.",
				});
			}

			const [existingMember] = await context.db
				.select()
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.userId),
					),
				)
				.limit(1);

			if (existingMember) {
				const existingOwnerRole = await context.db
					.select({ id: memberRoleAssignments.id })
					.from(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.organizationId, input.organizationId),
							eq(memberRoleAssignments.scope, "organization"),
							eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
						),
					)
					.limit(1);

				const currentlyOwner = existingOwnerRole.length > 0;
				const keepsOwner = uniqueRoleIds.includes(SYSTEM_ROLE_IDS.ORG_OWNER);
				if (currentlyOwner && (!keepsOwner || input.status === "suspended")) {
					await assertNotLastOrganizationOwner(
						context.db,
						input.organizationId,
						input.userId,
					);
				}
			}

			await context.db.transaction(async (tx) => {
				if (!existingMember) {
					await tx.insert(member).values({
						id: crypto.randomUUID(),
						organizationId: input.organizationId,
						userId: input.userId,
						role: validRoles.map((r) => r.slug).join(","),
						status: input.status,
					});
				} else {
					await tx
						.update(member)
						.set({
							status: input.status,
							suspendedAt: input.status === "suspended" ? new Date() : null,
							suspendedReason:
								input.status === "suspended"
									? "Suspended by platform admin"
									: null,
						})
						.where(eq(member.id, existingMember.id));
				}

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
					scope: "platform",
					organizationId: input.organizationId,
					action: existingMember
						? "platform.organization.member_updated"
						: "platform.organization.member_added",
					targetType: "user",
					targetId: input.userId,
					metadata: {
						roleSlugs: validRoles.map((r) => r.slug),
						status: input.status,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	removeOrganizationMember: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				userId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.update",
			);

			const [existingMember] = await context.db
				.select({ id: member.id })
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.userId),
					),
				)
				.limit(1);

			if (!existingMember) {
				throw new ORPCError("NOT_FOUND", {
					message: "Member not found in this organization.",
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
				await tx.delete(member).where(eq(member.id, existingMember.id));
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
					scope: "platform",
					organizationId: input.organizationId,
					action: "platform.organization.member_removed",
					targetType: "user",
					targetId: input.userId,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	deleteOrganization: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				confirmSlug: z.string().trim().toLowerCase(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.organizations.delete",
			);

			const [existing] = await context.db
				.select()
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			if (input.confirmSlug !== existing.slug) {
				throw new ORPCError("BAD_REQUEST", {
					message: `Confirmation slug must match "${existing.slug}".`,
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.update(session)
					.set({ activeOrganizationId: null })
					.where(eq(session.activeOrganizationId, input.organizationId));

				await tx
					.delete(organization)
					.where(eq(organization.id, input.organizationId));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					organizationId: null,
					action: "platform.organization.deleted",
					targetType: "organization",
					targetId: input.organizationId,
					metadata: { name: existing.name, slug: existing.slug },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),
};
