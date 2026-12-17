import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import {
	memberRoleAssignments,
	permissions,
	projects,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { isCatalogPermissionKey } from "../rbac/catalog";
import {
	assertCanGrantPermissions,
	requireOrganizationPermission,
	requirePlatformPermission,
} from "../rbac/evaluator";

const slugRegex = /^[a-z0-9]+(?:_[a-z0-9]+|-?[a-z0-9]+)*$/;

async function resolveCatalogPermissions(
	db: Parameters<typeof requirePlatformPermission>[0],
	scope: "platform" | "organization" | "project",
	keys: readonly string[],
) {
	const uniqueKeys = [...new Set(keys)];
	if (uniqueKeys.some((key) => !isCatalogPermissionKey(scope, key))) {
		throw new ORPCError("BAD_REQUEST", {
			message: "One or more permissions do not exist in this scope.",
		});
	}
	const validPerms = await db
		.select()
		.from(permissions)
		.where(
			and(eq(permissions.scope, scope), inArray(permissions.key, uniqueKeys)),
		);
	if (validPerms.length !== uniqueKeys.length) {
		throw new ORPCError("BAD_REQUEST", {
			message: "One or more permissions do not exist in this scope.",
		});
	}
	return { uniqueKeys, validPerms };
}

export const rolesRouter = {
	list: protectedProcedure
		.input(
			z.object({
				scope: z.enum(["platform", "organization", "project"]),
				organizationId: z.string().min(1).optional(),
				projectId: z.string().min(1).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const orgId = input.organizationId;
			if (input.scope === "platform") {
				await requirePlatformPermission(
					context.db,
					context.user.id,
					"platform.roles.read",
				);
			} else {
				if (!orgId) {
					throw new ORPCError("BAD_REQUEST", {
						message:
							"organizationId is required for organization or project roles.",
					});
				}
				await requireOrganizationPermission(
					context.db,
					context.user.id,
					orgId,
					"organization.roles.read",
					{ readOnly: true },
				);
			}

			const roleRows =
				input.scope === "platform"
					? await context.db
							.select()
							.from(roles)
							.where(eq(roles.scope, "platform"))
					: input.scope === "organization"
						? await context.db
								.select()
								.from(roles)
								.where(
									and(
										eq(roles.scope, "organization"),
										isNull(roles.projectId),
										or(
											eq(roles.isSystem, true),
											eq(roles.organizationId, orgId ?? ""),
										),
									),
								)
						: await context.db
								.select()
								.from(roles)
								.where(
									and(
										eq(roles.scope, "project"),
										or(
											and(
												eq(roles.isSystem, true),
												isNull(roles.organizationId),
												isNull(roles.projectId),
											),
											and(
												eq(roles.organizationId, orgId ?? ""),
												input.projectId
													? or(
															isNull(roles.projectId),
															eq(roles.projectId, input.projectId),
														)
													: isNull(roles.projectId),
											),
										),
									),
								);

			const roleIds = roleRows.map((r) => r.id);
			const permLinks =
				roleIds.length > 0
					? await context.db
							.select({
								roleId: rolePermissions.roleId,
								permissionKey: permissions.key,
							})
							.from(rolePermissions)
							.innerJoin(
								permissions,
								eq(rolePermissions.permissionId, permissions.id),
							)
							.where(inArray(rolePermissions.roleId, roleIds))
					: [];

			const permsByRole = new Map<string, string[]>();
			for (const link of permLinks) {
				if (!isCatalogPermissionKey(input.scope, link.permissionKey)) continue;
				const arr = permsByRole.get(link.roleId) ?? [];
				arr.push(link.permissionKey);
				permsByRole.set(link.roleId, arr);
			}

			return roleRows.map((r) => ({
				...r,
				permissionKeys: permsByRole.get(r.id) ?? [],
			}));
		}),

	create: protectedProcedure
		.input(
			z.object({
				scope: z.enum(["platform", "organization", "project"]),
				organizationId: z.string().min(1).optional(),
				projectId: z.string().min(1).optional(),
				name: z.string().trim().min(2).max(60),
				slug: z
					.string()
					.trim()
					.toLowerCase()
					.min(2)
					.max(50)
					.regex(slugRegex, "Invalid role slug."),
				description: z.string().trim().max(240).optional(),
				permissionKeys: z.array(z.string().min(1)).min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			let actorPermissions: ReadonlySet<string>;
			let isTopOwner = false;

			if (input.scope === "platform") {
				if (input.organizationId || input.projectId) {
					throw new ORPCError("BAD_REQUEST", {
						message: "Platform roles cannot target an organization or project.",
					});
				}
				const platformAuth = await requirePlatformPermission(
					context.db,
					context.user.id,
					"platform.roles.manage",
				);
				actorPermissions = platformAuth.permissions;
				isTopOwner = platformAuth.isPlatformOwner;
			} else {
				if (!input.organizationId) {
					throw new ORPCError("BAD_REQUEST", {
						message: "organizationId is required.",
					});
				}
				if (input.scope === "organization" && input.projectId) {
					throw new ORPCError("BAD_REQUEST", {
						message: "Organization roles cannot target a project.",
					});
				}
				if (input.scope === "project" && input.projectId) {
					const [proj] = await context.db
						.select({ id: projects.id })
						.from(projects)
						.where(
							and(
								eq(projects.id, input.projectId),
								eq(projects.organizationId, input.organizationId),
							),
						)
						.limit(1);
					if (!proj) {
						throw new ORPCError("NOT_FOUND", {
							message: "Project not found in this organization.",
						});
					}
				}
				const orgAuth = await requireOrganizationPermission(
					context.db,
					context.user.id,
					input.organizationId,
					"organization.roles.manage",
				);
				actorPermissions = orgAuth.permissions;
				isTopOwner = orgAuth.isOrganizationOwner;
			}

			const { uniqueKeys, validPerms } = await resolveCatalogPermissions(
				context.db,
				input.scope,
				input.permissionKeys,
			);

			if (input.scope !== "project") {
				assertCanGrantPermissions(actorPermissions, uniqueKeys, isTopOwner);
			} else if (
				!isTopOwner &&
				!actorPermissions.has("projects.members.manage")
			) {
				throw new ORPCError("FORBIDDEN", {
					message: "Insufficient permissions to define custom project roles.",
				});
			}

			const [systemConflict] = await context.db
				.select({ id: roles.id })
				.from(roles)
				.where(
					and(
						eq(roles.scope, input.scope),
						eq(roles.slug, input.slug),
						or(
							eq(roles.isSystem, true),
							input.organizationId
								? eq(roles.organizationId, input.organizationId)
								: isNull(roles.organizationId),
						),
					),
				)
				.limit(1);

			if (systemConflict) {
				throw new ORPCError("BAD_REQUEST", {
					message: "A system or custom role with this slug already exists.",
				});
			}

			const roleId = crypto.randomUUID();

			const created = await context.db.transaction(async (tx) => {
				const [roleRow] = await tx
					.insert(roles)
					.values({
						id: roleId,
						scope: input.scope,
						organizationId: input.organizationId ?? null,
						projectId: input.projectId ?? null,
						name: input.name,
						slug: input.slug,
						description: input.description ?? null,
						isSystem: false,
					})
					.returning();

				for (const perm of validPerms) {
					await tx.insert(rolePermissions).values({
						id: crypto.randomUUID(),
						roleId,
						permissionId: perm.id,
					});
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: input.scope,
					organizationId: input.organizationId ?? null,
					projectId: input.projectId ?? null,
					action: "role.created",
					targetType: "role",
					targetId: roleId,
					metadata: {
						name: input.name,
						slug: input.slug,
						permissionKeys: uniqueKeys,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				if (!roleRow) {
					throw new ORPCError("INTERNAL_SERVER_ERROR", {
						message: "Failed to create role.",
					});
				}
				return roleRow;
			});

			return { ...created, permissionKeys: uniqueKeys };
		}),

	update: protectedProcedure
		.input(
			z.object({
				roleId: z.string().min(1),
				organizationId: z.string().min(1).optional(),
				name: z.string().trim().min(2).max(60),
				description: z.string().trim().max(240).nullable().optional(),
				permissionKeys: z.array(z.string().min(1)).min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const [existing] = await context.db
				.select()
				.from(roles)
				.where(eq(roles.id, input.roleId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", { message: "Role not found." });
			}

			if (existing.isSystem) {
				throw new ORPCError("BAD_REQUEST", {
					message: "System roles are immutable and cannot be edited.",
				});
			}

			let actorPermissions: ReadonlySet<string>;
			let isTopOwner = false;

			if (existing.scope === "platform") {
				const auth = await requirePlatformPermission(
					context.db,
					context.user.id,
					"platform.roles.manage",
				);
				actorPermissions = auth.permissions;
				isTopOwner = auth.isPlatformOwner;
			} else {
				if (
					!input.organizationId ||
					existing.organizationId !== input.organizationId
				) {
					throw new ORPCError("NOT_FOUND", {
						message: "Role not found in this organization.",
					});
				}
				const auth = await requireOrganizationPermission(
					context.db,
					context.user.id,
					input.organizationId,
					"organization.roles.manage",
				);
				actorPermissions = auth.permissions;
				isTopOwner = auth.isOrganizationOwner;
			}

			const existingPermRows = await context.db
				.select({ key: permissions.key })
				.from(rolePermissions)
				.innerJoin(
					permissions,
					eq(rolePermissions.permissionId, permissions.id),
				)
				.where(eq(rolePermissions.roleId, existing.id));

			const { uniqueKeys, validPerms } = await resolveCatalogPermissions(
				context.db,
				existing.scope,
				input.permissionKeys,
			);

			if (existing.scope !== "project") {
				// Prevent modifying a role that holds permissions actor lacks, or elevating it
				assertCanGrantPermissions(
					actorPermissions,
					[
						...existingPermRows
							.map((p) => p.key)
							.filter((k) => isCatalogPermissionKey(existing.scope, k)),
						...uniqueKeys,
					],
					isTopOwner,
				);
			}

			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(roles)
					.set({
						name: input.name,
						...(input.description !== undefined
							? { description: input.description }
							: {}),
					})
					.where(eq(roles.id, existing.id))
					.returning();

				await tx
					.delete(rolePermissions)
					.where(eq(rolePermissions.roleId, existing.id));

				for (const perm of validPerms) {
					await tx.insert(rolePermissions).values({
						id: crypto.randomUUID(),
						roleId: existing.id,
						permissionId: perm.id,
					});
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: existing.scope,
					organizationId: existing.organizationId,
					projectId: existing.projectId,
					action: "role.updated",
					targetType: "role",
					targetId: existing.id,
					metadata: {
						previousPermissions: existingPermRows.map((p) => p.key),
						nextPermissions: uniqueKeys,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return { ...updated, permissionKeys: uniqueKeys };
		}),

	delete: protectedProcedure
		.input(
			z.object({
				roleId: z.string().min(1),
				organizationId: z.string().min(1).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const [existing] = await context.db
				.select()
				.from(roles)
				.where(eq(roles.id, input.roleId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", { message: "Role not found." });
			}

			if (existing.isSystem) {
				throw new ORPCError("BAD_REQUEST", {
					message: "System roles cannot be deleted.",
				});
			}

			if (existing.scope === "platform") {
				await requirePlatformPermission(
					context.db,
					context.user.id,
					"platform.roles.manage",
				);
			} else {
				if (
					!input.organizationId ||
					existing.organizationId !== input.organizationId
				) {
					throw new ORPCError("NOT_FOUND", {
						message: "Role not found in this organization.",
					});
				}
				await requireOrganizationPermission(
					context.db,
					context.user.id,
					input.organizationId,
					"organization.roles.manage",
				);
			}

			const [assigned] = await context.db
				.select({ id: memberRoleAssignments.id })
				.from(memberRoleAssignments)
				.where(eq(memberRoleAssignments.roleId, existing.id))
				.limit(1);

			if (assigned) {
				throw new ORPCError("BAD_REQUEST", {
					message:
						"Cannot delete a role currently assigned to members. Reassign members first.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx.delete(roles).where(eq(roles.id, existing.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: existing.scope,
					organizationId: existing.organizationId,
					projectId: existing.projectId,
					action: "role.deleted",
					targetType: "role",
					targetId: existing.id,
					metadata: { slug: existing.slug, name: existing.name },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),
};
