import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import { member, user } from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	permissions,
	projectMembers,
	projects,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	assertCanGrantPermissions,
	getOrganizationAuthorization,
	getProjectAuthorization,
	requireOrganizationPermission,
	requireProjectPermission,
} from "../rbac/evaluator";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const projectsRouter = {
	list: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const orgAuth = await getOrganizationAuthorization(
				context.db,
				context.user.id,
				input.organizationId,
			);

			if (!orgAuth || orgAuth.memberStatus === "suspended") {
				throw new ORPCError("FORBIDDEN", {
					message: "You do not have active access to this organization.",
				});
			}

			const allProjects = await context.db
				.select()
				.from(projects)
				.where(eq(projects.organizationId, input.organizationId))
				.orderBy(desc(projects.createdAt));

			const authorized: Array<{
				id: string;
				organizationId: string;
				name: string;
				slug: string;
				description: string | null;
				status: "active" | "archived";
				createdAt: Date;
				roleSlugs: string[];
				permissions: string[];
				isProjectMember: boolean;
			}> = [];

			for (const proj of allProjects) {
				const projAuth = await getProjectAuthorization(
					context.db,
					context.user.id,
					input.organizationId,
					proj.id,
				);
				if (projAuth?.permissions.has("projects.read")) {
					authorized.push({
						id: proj.id,
						organizationId: proj.organizationId,
						name: proj.name,
						slug: proj.slug,
						description: proj.description,
						status: proj.status,
						createdAt: proj.createdAt,
						roleSlugs: projAuth.roleSlugs,
						permissions: [...projAuth.permissions],
						isProjectMember: projAuth.isProjectMember,
					});
				}
			}

			return authorized;
		}),

	get: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				projectId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const projAuth = await requireProjectPermission(
				context.db,
				context.user.id,
				input.organizationId,
				input.projectId,
				"projects.read",
				{ readOnly: true },
			);

			const canReadMembers = projAuth.permissions.has("projects.members.read");
			if (!canReadMembers) {
				return {
					project: projAuth.project,
					permissions: [...projAuth.permissions],
					roleSlugs: projAuth.roleSlugs,
					members: [],
				};
			}

			const orgAuth = await getOrganizationAuthorization(
				context.db,
				context.user.id,
				input.organizationId,
			);
			const canViewMemberEmails =
				projAuth.permissions.has("projects.members.manage") ||
				(orgAuth?.isOrganizationOwner ?? false) ||
				(orgAuth?.permissions.has("organization.members.invite") ?? false) ||
				(orgAuth?.permissions.has("organization.members.update") ?? false) ||
				(orgAuth?.permissions.has("organization.members.remove") ?? false);

			const memberRows = await context.db
				.select({
					id: projectMembers.id,
					userId: projectMembers.userId,
					status: projectMembers.status,
					createdAt: projectMembers.createdAt,
					userName: user.name,
					userEmail: user.email,
				})
				.from(projectMembers)
				.innerJoin(user, eq(projectMembers.userId, user.id))
				.where(
					and(
						eq(projectMembers.projectId, input.projectId),
						eq(projectMembers.organizationId, input.organizationId),
					),
				);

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
						eq(memberRoleAssignments.scope, "project"),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.projectId, input.projectId),
					),
				);

			const rolesByUser = new Map<
				string,
				Array<{ id: string; slug: string; name: string }>
			>();
			for (const a of assignments) {
				const list = rolesByUser.get(a.userId) ?? [];
				list.push({ id: a.roleId, slug: a.roleSlug, name: a.roleName });
				rolesByUser.set(a.userId, list);
			}

			return {
				project: projAuth.project,
				permissions: [...projAuth.permissions],
				roleSlugs: projAuth.roleSlugs,
				members: memberRows.map((m) => ({
					...m,
					userEmail:
						canViewMemberEmails || m.userId === context.user.id
							? m.userEmail
							: null,
					roles: rolesByUser.get(m.userId) ?? [],
				})),
			};
		}),

	create: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				name: z.string().trim().min(2).max(80),
				slug: z
					.string()
					.trim()
					.toLowerCase()
					.min(2)
					.max(60)
					.regex(slugRegex, "Invalid project slug."),
				description: z.string().trim().max(300).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"projects.create",
			);

			const [existingSlug] = await context.db
				.select({ id: projects.id })
				.from(projects)
				.where(
					and(
						eq(projects.organizationId, input.organizationId),
						eq(projects.slug, input.slug),
					),
				)
				.limit(1);

			if (existingSlug) {
				throw new ORPCError("BAD_REQUEST", {
					message:
						"A project with this slug already exists in this organization.",
				});
			}

			const projectId = crypto.randomUUID();

			const created = await context.db.transaction(async (tx) => {
				const [proj] = await tx
					.insert(projects)
					.values({
						id: projectId,
						organizationId: input.organizationId,
						name: input.name,
						slug: input.slug,
						description: input.description ?? null,
						status: "active",
						createdBy: context.user.id,
					})
					.returning();

				await tx.insert(projectMembers).values({
					id: crypto.randomUUID(),
					organizationId: input.organizationId,
					projectId,
					userId: context.user.id,
					status: "active",
				});

				await tx.insert(memberRoleAssignments).values({
					id: crypto.randomUUID(),
					userId: context.user.id,
					roleId: SYSTEM_ROLE_IDS.PROJECT_OWNER,
					scope: "project",
					organizationId: input.organizationId,
					projectId,
					assignedBy: context.user.id,
				});

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "project",
					organizationId: input.organizationId,
					projectId,
					action: "project.created",
					targetType: "project",
					targetId: projectId,
					metadata: { name: input.name, slug: input.slug },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				if (!proj) {
					throw new ORPCError("INTERNAL_SERVER_ERROR", {
						message: "Failed to create project.",
					});
				}
				return proj;
			});

			return created;
		}),

	update: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				projectId: z.string().min(1),
				name: z.string().trim().min(2).max(80),
				description: z.string().trim().max(300).nullable().optional(),
				status: z.enum(["active", "archived"]).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireProjectPermission(
				context.db,
				context.user.id,
				input.organizationId,
				input.projectId,
				input.status !== undefined ? "projects.archive" : "projects.update",
			);

			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(projects)
					.set({
						name: input.name,
						...(input.description !== undefined
							? { description: input.description }
							: {}),
						...(input.status !== undefined
							? {
									status: input.status,
									archivedAt: input.status === "archived" ? new Date() : null,
								}
							: {}),
					})
					.where(
						and(
							eq(projects.id, input.projectId),
							eq(projects.organizationId, input.organizationId),
						),
					)
					.returning();

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "project",
					organizationId: input.organizationId,
					projectId: input.projectId,
					action: "project.updated",
					targetType: "project",
					targetId: input.projectId,
					metadata: { name: input.name, status: input.status ?? null },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return updated;
		}),

	delete: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				projectId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireProjectPermission(
				context.db,
				context.user.id,
				input.organizationId,
				input.projectId,
				"projects.delete",
			);

			await context.db.transaction(async (tx) => {
				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					projectId: null,
					action: "project.deleted",
					targetType: "project",
					targetId: input.projectId,
					metadata: {
						name: authz.project.name,
						slug: authz.project.slug,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				await tx
					.delete(projects)
					.where(
						and(
							eq(projects.id, input.projectId),
							eq(projects.organizationId, input.organizationId),
						),
					);
			});

			return { success: true };
		}),

	assignMemberRoles: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				projectId: z.string().min(1),
				userId: z.string().min(1),
				roleIds: z.array(z.string().min(1)).min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const projAuth = await requireProjectPermission(
				context.db,
				context.user.id,
				input.organizationId,
				input.projectId,
				"projects.members.manage",
			);

			const [orgMember] = await context.db
				.select({ id: member.id, status: member.status })
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.userId),
					),
				)
				.limit(1);

			if (orgMember?.status !== "active") {
				throw new ORPCError("BAD_REQUEST", {
					message:
						"User must be an active member of the parent organization before joining a project.",
				});
			}

			const uniqueRoleIds = [...new Set(input.roleIds)];
			const targetRoles = await context.db
				.select()
				.from(roles)
				.where(
					and(
						inArray(roles.id, uniqueRoleIds),
						eq(roles.scope, "project"),
						or(
							and(
								eq(roles.isSystem, true),
								isNull(roles.organizationId),
								isNull(roles.projectId),
							),
							and(
								eq(roles.organizationId, input.organizationId),
								or(
									isNull(roles.projectId),
									eq(roles.projectId, input.projectId),
								),
							),
						),
					),
				);

			if (targetRoles.length !== uniqueRoleIds.length) {
				throw new ORPCError("BAD_REQUEST", {
					message: "One or more project roles are invalid.",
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
				projAuth.permissions,
				permRows.map((p) => p.key),
				projAuth.orgAuth.isOrganizationOwner ||
					projAuth.orgAuth.permissions.has("projects.members.manage"),
			);

			await context.db.transaction(async (tx) => {
				await tx
					.insert(projectMembers)
					.values({
						id: crypto.randomUUID(),
						organizationId: input.organizationId,
						projectId: input.projectId,
						userId: input.userId,
						status: "active",
					})
					.onConflictDoUpdate({
						target: [projectMembers.projectId, projectMembers.userId],
						set: { status: "active" },
					});

				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.scope, "project"),
							eq(memberRoleAssignments.organizationId, input.organizationId),
							eq(memberRoleAssignments.projectId, input.projectId),
						),
					);

				for (const roleId of uniqueRoleIds) {
					await tx.insert(memberRoleAssignments).values({
						id: crypto.randomUUID(),
						userId: input.userId,
						roleId,
						scope: "project",
						organizationId: input.organizationId,
						projectId: input.projectId,
						assignedBy: context.user.id,
					});
				}

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "project",
					organizationId: input.organizationId,
					projectId: input.projectId,
					action: "project.member.roles_updated",
					targetType: "user",
					targetId: input.userId,
					metadata: { roleSlugs: targetRoles.map((r) => r.slug) },
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	removeMember: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				projectId: z.string().min(1),
				userId: z.string().min(1),
			}),
		)
		.handler(async ({ context, input }) => {
			const projAuth = await requireProjectPermission(
				context.db,
				context.user.id,
				input.organizationId,
				input.projectId,
				"projects.members.manage",
			);

			const owners = await context.db
				.select({ userId: memberRoleAssignments.userId })
				.from(memberRoleAssignments)
				.where(
					and(
						eq(memberRoleAssignments.scope, "project"),
						eq(memberRoleAssignments.organizationId, input.organizationId),
						eq(memberRoleAssignments.projectId, input.projectId),
						eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.PROJECT_OWNER),
					),
				);

			const ownerSet = new Set(owners.map((o) => o.userId));
			if (
				ownerSet.has(input.userId) &&
				ownerSet.size <= 1 &&
				!projAuth.orgAuth.isOrganizationOwner &&
				!projAuth.orgAuth.permissions.has("projects.members.manage")
			) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot remove the last Project Owner.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.delete(memberRoleAssignments)
					.where(
						and(
							eq(memberRoleAssignments.userId, input.userId),
							eq(memberRoleAssignments.scope, "project"),
							eq(memberRoleAssignments.organizationId, input.organizationId),
							eq(memberRoleAssignments.projectId, input.projectId),
						),
					);

				await tx
					.delete(projectMembers)
					.where(
						and(
							eq(projectMembers.projectId, input.projectId),
							eq(projectMembers.organizationId, input.organizationId),
							eq(projectMembers.userId, input.userId),
						),
					);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "project",
					organizationId: input.organizationId,
					projectId: input.projectId,
					action: "project.member.removed",
					targetType: "user",
					targetId: input.userId,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),
};
