import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import { hashPassword } from "@paisaspend/auth";
import type { Database } from "@paisaspend/db";
import {
	account,
	member,
	organization,
	session,
	user,
} from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	permissions,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { syncMemberRoleSummary } from "../rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	assertCanGrantPermissions,
	getPlatformAuthorization,
	type PlatformAuthorization,
	requirePlatformPermission,
} from "../rbac/evaluator";

async function validatePlatformRolesToGrant(params: {
	db: Database;
	actorAuth: PlatformAuthorization;
	roleIds: string[];
	currentlyHasPlatformOwner?: boolean;
}) {
	const uniqueRoleIds = [...new Set(params.roleIds)];
	const targetRoles =
		uniqueRoleIds.length > 0
			? await params.db
					.select()
					.from(roles)
					.where(
						and(
							inArray(roles.id, uniqueRoleIds),
							eq(roles.scope, "platform"),
							isNull(roles.organizationId),
						),
					)
			: [];

	if (targetRoles.length !== uniqueRoleIds.length) {
		throw new ORPCError("BAD_REQUEST", {
			message: "One or more platform roles are invalid.",
		});
	}

	const nextHasPlatformOwner = uniqueRoleIds.includes(
		SYSTEM_ROLE_IDS.PLATFORM_OWNER,
	);
	const currentlyOwner = params.currentlyHasPlatformOwner ?? false;

	if (
		currentlyOwner !== nextHasPlatformOwner &&
		!params.actorAuth.isPlatformOwner
	) {
		throw new ORPCError("FORBIDDEN", {
			message: "Only a Platform Owner can assign or revoke Platform Owner.",
		});
	}

	if (uniqueRoleIds.length > 0) {
		const requestedPerms = await params.db
			.select({ key: permissions.key })
			.from(rolePermissions)
			.innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
			.where(inArray(rolePermissions.roleId, uniqueRoleIds));

		assertCanGrantPermissions(
			params.actorAuth.permissions,
			requestedPerms.map((p) => p.key),
			params.actorAuth.isPlatformOwner,
		);
	}

	return { uniqueRoleIds, targetRoles, nextHasPlatformOwner };
}

async function assertCanEditPlatformTarget(
	db: Database,
	actorAuth: PlatformAuthorization,
	targetUserId: string,
) {
	const targetAuth = await getPlatformAuthorization(db, targetUserId);
	if (targetAuth.isPlatformOwner && !actorAuth.isPlatformOwner) {
		throw new ORPCError("FORBIDDEN", {
			message: "Only a Platform Owner can modify another Platform Owner.",
		});
	}
	return targetAuth;
}

async function countPlatformOwners(db: Database): Promise<number> {
	const owners = await db
		.select({ userId: memberRoleAssignments.userId })
		.from(memberRoleAssignments)
		.where(
			and(
				eq(memberRoleAssignments.scope, "platform"),
				eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.PLATFORM_OWNER),
			),
		);
	return new Set(owners.map((o) => o.userId)).size;
}

export const platformUserProcedures = {
	listUsers: protectedProcedure.handler(async ({ context }) => {
		await requirePlatformPermission(
			context.db,
			context.user.id,
			"platform.users.read",
		);

		const users = await context.db
			.select({
				id: user.id,
				name: user.name,
				firstName: user.firstName,
				lastName: user.lastName,
				gender: user.gender,
				onboardingCompletedAt: user.onboardingCompletedAt,
				email: user.email,
				emailVerified: user.emailVerified,
				role: user.role,
				banned: user.banned,
				banReason: user.banReason,
				banExpires: user.banExpires,
				createdAt: user.createdAt,
			})
			.from(user)
			.orderBy(desc(user.createdAt));

		const assignments = await context.db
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
					eq(memberRoleAssignments.scope, "platform"),
					isNull(memberRoleAssignments.organizationId),
					isNull(memberRoleAssignments.projectId),
				),
			);

		const memberships = await context.db
			.select({
				userId: member.userId,
				organizationId: organization.id,
				organizationName: organization.name,
				organizationSlug: organization.slug,
				memberStatus: member.status,
				role: member.role,
			})
			.from(member)
			.innerJoin(organization, eq(member.organizationId, organization.id));

		const rolesByUser = new Map<
			string,
			Array<{ id: string; slug: string; name: string }>
		>();
		for (const a of assignments) {
			const list = rolesByUser.get(a.userId) ?? [];
			list.push({ id: a.roleId, slug: a.roleSlug, name: a.roleName });
			rolesByUser.set(a.userId, list);
		}

		const orgsByUser = new Map<
			string,
			Array<{
				organizationId: string;
				organizationName: string;
				organizationSlug: string;
				memberStatus: string;
				role: string;
			}>
		>();
		for (const m of memberships) {
			const list = orgsByUser.get(m.userId) ?? [];
			list.push({
				organizationId: m.organizationId,
				organizationName: m.organizationName,
				organizationSlug: m.organizationSlug,
				memberStatus: m.memberStatus,
				role: m.role,
			});
			orgsByUser.set(m.userId, list);
		}

		return users.map((u) => {
			const userOrgs = orgsByUser.get(u.id) ?? [];
			return {
				...u,
				platformRoles: rolesByUser.get(u.id) ?? [],
				organizationCount: userOrgs.length,
				organizations: userOrgs,
			};
		});
	}),

	createUser: protectedProcedure
		.input(
			z.object({
				firstName: z.string().trim().max(60).optional().default(""),
				lastName: z.string().trim().max(60).optional().default(""),
				email: z.string().trim().email("Enter a valid email address."),
				password: z
					.string()
					.min(8, "Password must be at least 8 characters.")
					.max(128),
				gender: z.enum(["male", "female", "other"]).nullable().optional(),
				emailVerified: z.boolean().default(true),
				markOnboardingComplete: z.boolean().default(false),
				platformRoleIds: z.array(z.string().min(1)).default([]),
				initialOrganizationId: z.string().min(1).nullable().optional(),
				initialOrganizationRoleId: z
					.string()
					.min(1)
					.default(SYSTEM_ROLE_IDS.ORG_MEMBER),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.create",
			);

			const normalizedEmail = input.email.toLowerCase();
			const [existingEmail] = await context.db
				.select({ id: user.id })
				.from(user)
				.where(eq(sql`lower(${user.email})`, normalizedEmail))
				.limit(1);

			if (existingEmail) {
				throw new ORPCError("BAD_REQUEST", {
					message: "A user with this email address already exists.",
				});
			}

			const { uniqueRoleIds, targetRoles } = await validatePlatformRolesToGrant(
				{
					db: context.db,
					actorAuth,
					roleIds: input.platformRoleIds,
				},
			);

			let initialOrgRole: { id: string; slug: string } | null = null;
			if (input.initialOrganizationId) {
				const [org] = await context.db
					.select({ id: organization.id })
					.from(organization)
					.where(eq(organization.id, input.initialOrganizationId))
					.limit(1);
				if (!org) {
					throw new ORPCError("NOT_FOUND", {
						message: "Selected initial organization not found.",
					});
				}
				const [role] = await context.db
					.select({ id: roles.id, slug: roles.slug })
					.from(roles)
					.where(
						and(
							eq(roles.id, input.initialOrganizationRoleId),
							eq(roles.scope, "organization"),
						),
					)
					.limit(1);
				if (!role) {
					throw new ORPCError("BAD_REQUEST", {
						message: "Selected organization role is invalid.",
					});
				}
				initialOrgRole = role;
			}

			const passwordHash = await hashPassword(input.password);
			const userId = crypto.randomUUID();
			const firstName = input.firstName.trim() || null;
			const lastName = input.lastName.trim() || null;
			const fullName =
				[firstName, lastName].filter(Boolean).join(" ").trim() ||
				normalizedEmail.split("@")[0] ||
				"User";
			const roleSummary =
				targetRoles.length > 0
					? targetRoles.map((r) => r.slug).join(",")
					: "user";
			const onboardingCompletedAt =
				input.markOnboardingComplete || input.initialOrganizationId
					? new Date()
					: null;

			const created = await context.db.transaction(async (tx) => {
				const [newUser] = await tx
					.insert(user)
					.values({
						id: userId,
						name: fullName,
						firstName,
						lastName,
						gender: input.gender ?? null,
						onboardingCompletedAt,
						email: normalizedEmail,
						emailVerified: input.emailVerified,
						role: roleSummary,
						banned: false,
					})
					.returning();

				await tx.insert(account).values({
					id: crypto.randomUUID(),
					accountId: userId,
					providerId: "credential",
					userId,
					password: passwordHash,
				});

				for (const roleId of uniqueRoleIds) {
					await tx.insert(memberRoleAssignments).values({
						id: crypto.randomUUID(),
						userId,
						roleId,
						scope: "platform",
						organizationId: null,
						projectId: null,
						assignedBy: context.user.id,
					});
				}

				if (input.initialOrganizationId && initialOrgRole) {
					await tx.insert(member).values({
						id: crypto.randomUUID(),
						organizationId: input.initialOrganizationId,
						userId,
						role: initialOrgRole.slug,
						status: "active",
					});
					await tx.insert(memberRoleAssignments).values({
						id: crypto.randomUUID(),
						userId,
						roleId: initialOrgRole.id,
						scope: "organization",
						organizationId: input.initialOrganizationId,
						projectId: null,
						assignedBy: context.user.id,
					});
					await syncMemberRoleSummary(tx, userId, input.initialOrganizationId);
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.created",
					targetType: "user",
					targetId: userId,
					metadata: {
						email: normalizedEmail,
						platformRoles: targetRoles.map((r) => r.slug),
						initialOrganizationId: input.initialOrganizationId ?? null,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return newUser;
			});

			return created;
		}),

	updateUser: protectedProcedure
		.input(
			z.object({
				userId: z.string().min(1),
				firstName: z.string().trim().max(60).nullable(),
				lastName: z.string().trim().max(60).nullable(),
				email: z.string().trim().email("Enter a valid email address."),
				gender: z.enum(["male", "female", "other"]).nullable(),
				emailVerified: z.boolean(),
				onboardingCompleted: z.boolean(),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.update",
			);

			const [existing] = await context.db
				.select()
				.from(user)
				.where(eq(user.id, input.userId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", { message: "User not found." });
			}

			await assertCanEditPlatformTarget(context.db, actorAuth, input.userId);

			const normalizedEmail = input.email.toLowerCase();
			if (normalizedEmail !== existing.email.toLowerCase()) {
				const [conflict] = await context.db
					.select({ id: user.id })
					.from(user)
					.where(
						and(
							eq(sql`lower(${user.email})`, normalizedEmail),
							ne(user.id, input.userId),
						),
					)
					.limit(1);
				if (conflict) {
					throw new ORPCError("BAD_REQUEST", {
						message: "Another user already uses this email address.",
					});
				}
			}

			const firstName = input.firstName?.trim() || null;
			const lastName = input.lastName?.trim() || null;
			const fullName =
				[firstName, lastName].filter(Boolean).join(" ").trim() ||
				existing.name ||
				normalizedEmail.split("@")[0] ||
				"User";

			const nextOnboardingAt = input.onboardingCompleted
				? (existing.onboardingCompletedAt ?? new Date())
				: null;

			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(user)
					.set({
						firstName,
						lastName,
						name: fullName,
						email: normalizedEmail,
						gender: input.gender,
						emailVerified: input.emailVerified,
						onboardingCompletedAt: nextOnboardingAt,
					})
					.where(eq(user.id, input.userId))
					.returning();

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.updated",
					targetType: "user",
					targetId: input.userId,
					metadata: {
						previousEmail: existing.email,
						nextEmail: normalizedEmail,
						name: fullName,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return updated;
		}),

	setUserPassword: protectedProcedure
		.input(
			z.object({
				userId: z.string().min(1),
				newPassword: z
					.string()
					.min(8, "Password must be at least 8 characters.")
					.max(128),
				revokeSessions: z.boolean().default(true),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.update",
			);

			const [targetUser] = await context.db
				.select({ id: user.id })
				.from(user)
				.where(eq(user.id, input.userId))
				.limit(1);

			if (!targetUser) {
				throw new ORPCError("NOT_FOUND", { message: "User not found." });
			}

			await assertCanEditPlatformTarget(context.db, actorAuth, input.userId);
			const passwordHash = await hashPassword(input.newPassword);

			await context.db.transaction(async (tx) => {
				const [credAccount] = await tx
					.select({ id: account.id })
					.from(account)
					.where(
						and(
							eq(account.userId, input.userId),
							eq(account.providerId, "credential"),
						),
					)
					.limit(1);

				if (credAccount) {
					await tx
						.update(account)
						.set({ password: passwordHash })
						.where(eq(account.id, credAccount.id));
				} else {
					await tx.insert(account).values({
						id: crypto.randomUUID(),
						accountId: input.userId,
						providerId: "credential",
						userId: input.userId,
						password: passwordHash,
					});
				}

				if (input.revokeSessions && input.userId !== context.user.id) {
					await tx.delete(session).where(eq(session.userId, input.userId));
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.password_reset",
					targetType: "user",
					targetId: input.userId,
					metadata: { revokeSessions: input.revokeSessions },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	revokeUserSessions: protectedProcedure
		.input(z.object({ userId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.update",
			);

			if (input.userId === context.user.id) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Use Sign out to end your own active session.",
				});
			}

			await assertCanEditPlatformTarget(context.db, actorAuth, input.userId);

			await context.db.transaction(async (tx) => {
				await tx.delete(session).where(eq(session.userId, input.userId));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.sessions_revoked",
					targetType: "user",
					targetId: input.userId,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	assignPlatformRoles: protectedProcedure
		.input(
			z.object({
				userId: z.string().min(1),
				roleIds: z.array(z.string().min(1)),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.update",
			);

			const [targetUser] = await context.db
				.select({ id: user.id, email: user.email })
				.from(user)
				.where(eq(user.id, input.userId))
				.limit(1);

			if (!targetUser) {
				throw new ORPCError("NOT_FOUND", { message: "User not found." });
			}

			const currentAssignments = await context.db
				.select({ roleId: memberRoleAssignments.roleId })
				.from(memberRoleAssignments)
				.where(
					and(
						eq(memberRoleAssignments.userId, input.userId),
						eq(memberRoleAssignments.scope, "platform"),
						isNull(memberRoleAssignments.organizationId),
						isNull(memberRoleAssignments.projectId),
					),
				);

			const currentlyHasPlatformOwner = currentAssignments.some(
				(a) => a.roleId === SYSTEM_ROLE_IDS.PLATFORM_OWNER,
			);

			const { uniqueRoleIds, targetRoles, nextHasPlatformOwner } =
				await validatePlatformRolesToGrant({
					db: context.db,
					actorAuth,
					roleIds: input.roleIds,
					currentlyHasPlatformOwner,
				});

			if (currentlyHasPlatformOwner && !nextHasPlatformOwner) {
				if ((await countPlatformOwners(context.db)) <= 1) {
					throw new ORPCError("BAD_REQUEST", {
						message: "Cannot remove the last Platform Owner.",
					});
				}
			}

			await context.db.transaction(async (tx) => {
				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.scope, "platform"),
							isNull(memberRoleAssignments.organizationId),
							isNull(memberRoleAssignments.projectId),
						),
					);

				for (const roleId of uniqueRoleIds) {
					await tx.insert(memberRoleAssignments).values({
						id: crypto.randomUUID(),
						userId: input.userId,
						roleId,
						scope: "platform",
						organizationId: null,
						projectId: null,
						assignedBy: context.user.id,
					});
				}

				const summary =
					targetRoles.length > 0
						? targetRoles.map((r) => r.slug).join(",")
						: "user";

				await tx
					.update(user)
					.set({ role: summary })
					.where(eq(user.id, input.userId));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.roles_updated",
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

	setUserBanStatus: protectedProcedure
		.input(
			z.object({
				userId: z.string().min(1),
				banned: z.boolean(),
				banReason: z.string().trim().max(300).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.ban",
			);

			if (input.userId === context.user.id) {
				throw new ORPCError("BAD_REQUEST", {
					message: "You cannot ban your own account.",
				});
			}

			await assertCanEditPlatformTarget(context.db, actorAuth, input.userId);

			await context.db.transaction(async (tx) => {
				await tx
					.update(user)
					.set({
						banned: input.banned,
						banReason: input.banned
							? input.banReason || "Banned by platform admin"
							: null,
						banExpires: null,
					})
					.where(eq(user.id, input.userId));

				if (input.banned) {
					await tx.delete(session).where(eq(session.userId, input.userId));
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: input.banned
						? "platform.user.banned"
						: "platform.user.unbanned",
					targetType: "user",
					targetId: input.userId,
					metadata: { reason: input.banReason ?? null },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	deleteUser: protectedProcedure
		.input(
			z.object({
				userId: z.string().min(1),
				confirmEmail: z.string().trim().toLowerCase(),
			}),
		)
		.handler(async ({ context, input }) => {
			const actorAuth = await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.users.delete",
			);

			if (input.userId === context.user.id) {
				throw new ORPCError("BAD_REQUEST", {
					message: "You cannot delete your own active account.",
				});
			}

			const [targetUser] = await context.db
				.select({ id: user.id, email: user.email, name: user.name })
				.from(user)
				.where(eq(user.id, input.userId))
				.limit(1);

			if (!targetUser) {
				throw new ORPCError("NOT_FOUND", { message: "User not found." });
			}

			if (input.confirmEmail !== targetUser.email.toLowerCase()) {
				throw new ORPCError("BAD_REQUEST", {
					message: `Confirmation email must match "${targetUser.email}".`,
				});
			}

			const targetAuth = await assertCanEditPlatformTarget(
				context.db,
				actorAuth,
				input.userId,
			);
			if (
				targetAuth.isPlatformOwner &&
				(await countPlatformOwners(context.db)) <= 1
			) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot delete the last Platform Owner.",
				});
			}

			// Protect organizations from becoming ownerless
			const ownedOrgs = await context.db
				.select({
					organizationId: memberRoleAssignments.organizationId,
					orgName: organization.name,
				})
				.from(memberRoleAssignments)
				.innerJoin(
					organization,
					eq(memberRoleAssignments.organizationId, organization.id),
				)
				.where(
					and(
						eq(memberRoleAssignments.userId, input.userId),
						eq(memberRoleAssignments.scope, "organization"),
						eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
					),
				);

			for (const owned of ownedOrgs) {
				if (!owned.organizationId) continue;
				const otherOwners = await context.db
					.select({ userId: memberRoleAssignments.userId })
					.from(memberRoleAssignments)
					.innerJoin(
						member,
						and(
							eq(member.organizationId, owned.organizationId),
							eq(member.userId, memberRoleAssignments.userId),
						),
					)
					.where(
						and(
							eq(memberRoleAssignments.organizationId, owned.organizationId),
							eq(memberRoleAssignments.scope, "organization"),
							eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
							eq(member.status, "active"),
							ne(memberRoleAssignments.userId, input.userId),
						),
					)
					.limit(1);

				if (otherOwners.length === 0) {
					throw new ORPCError("BAD_REQUEST", {
						message: `Transfer ownership or delete "${owned.orgName}" before deleting this user.`,
					});
				}
			}

			await context.db.transaction(async (tx) => {
				await tx.delete(user).where(eq(user.id, input.userId));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "platform",
					action: "platform.user.deleted",
					targetType: "user",
					targetId: input.userId,
					metadata: { email: targetUser.email, name: targetUser.name },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),
};
