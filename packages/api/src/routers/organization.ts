import { ORPCError } from "@orpc/server";
import {
	member,
	organization,
	session,
	user,
} from "@paisaspend/db/schema/auth";
import { auditLogs, memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { and, desc, eq, isNull } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { syncMemberRoleSummary } from "../rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	getOrganizationAuthorization,
	requireOrganizationPermission,
} from "../rbac/evaluator";
import {
	getSlugChangeAvailability,
	MAX_ORG_SLUG_LENGTH,
	MIN_ORG_SLUG_LENGTH,
	ORG_SLUG_REGEX,
} from "../rbac/org-policy";
import {
	checkOrganizationSlugAvailability,
	createOwnedOrganizationInTx,
} from "../rbac/org-slug";

export const organizationRouter = {
	checkAvailability: protectedProcedure
		.input(
			z.object({
				slug: z.string(),
				excludeOrganizationId: z.string().min(1).optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			return checkOrganizationSlugAvailability(
				context.db,
				input.slug,
				input.excludeOrganizationId,
			);
		}),

	create: protectedProcedure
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
			}),
		)
		.handler(async ({ context, input }) => {
			return context.db.transaction((tx) =>
				createOwnedOrganizationInTx(tx, {
					userId: context.user.id,
					sessionId: context.session.session.id,
					name: input.name,
					slug: input.slug,
					logo: input.logo || null,
					requestMeta: context.requestMeta,
				}),
			);
		}),

	switchActive: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1).nullable(),
			}),
		)
		.handler(async ({ context, input }) => {
			if (input.organizationId !== null) {
				const authz = await getOrganizationAuthorization(
					context.db,
					context.user.id,
					input.organizationId,
				);
				if (!authz || authz.memberStatus === "suspended") {
					throw new ORPCError("FORBIDDEN", {
						message: "You do not have active access to this organization.",
					});
				}
			}

			await context.db
				.update(session)
				.set({ activeOrganizationId: input.organizationId })
				.where(eq(session.id, context.session.session.id));

			return { activeOrganizationId: input.organizationId };
		}),

	getDetails: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.settings.read",
				{ readOnly: true },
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

			return {
				organization: org,
				roleSlugs: authz.roleSlugs,
				permissions: [...authz.permissions],
				isOrganizationOwner: authz.isOrganizationOwner,
				isOrganizationCreator: org.createdByUserId === context.user.id,
				slugPolicy: getSlugChangeAvailability({
					createdAt: org.createdAt,
					slugUpdatedAt: org.slugUpdatedAt,
				}),
				supportSessionId: authz.supportSessionId,
			};
		}),

	update: protectedProcedure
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
					.regex(ORG_SLUG_REGEX, "Invalid slug format."),
				logo: z.string().trim().url().nullable().optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.settings.update",
			);

			const [existing] = await context.db
				.select({
					id: organization.id,
					slug: organization.slug,
					createdAt: organization.createdAt,
					slugUpdatedAt: organization.slugUpdatedAt,
				})
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			const now = new Date();
			const isSlugChanged = input.slug !== existing.slug;

			if (isSlugChanged) {
				const cooldown = getSlugChangeAvailability({
					createdAt: existing.createdAt,
					slugUpdatedAt: existing.slugUpdatedAt,
					now,
				});
				if (!cooldown.canChangeSlug) {
					throw new ORPCError("BAD_REQUEST", {
						message: `Organization URL slug can only be changed every 14 days. Try again in ${cooldown.remainingDays} day${cooldown.remainingDays === 1 ? "" : "s"} (${cooldown.nextAllowedAt.toISOString().slice(0, 10)}).`,
					});
				}

				const [conflict] = await context.db
					.select({ id: organization.id })
					.from(organization)
					.where(eq(organization.slug, input.slug))
					.limit(1);

				if (conflict && conflict.id !== input.organizationId) {
					throw new ORPCError("BAD_REQUEST", {
						message: "This organization slug is already taken.",
					});
				}
			}

			const [updated] = await context.db.transaction(async (tx) => {
				const rows = await tx
					.update(organization)
					.set({
						name: input.name,
						slug: input.slug,
						...(isSlugChanged ? { slugUpdatedAt: now } : {}),
						...(input.logo !== undefined ? { logo: input.logo } : {}),
					})
					.where(eq(organization.id, input.organizationId))
					.returning();

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.settings.updated",
					targetType: "organization",
					targetId: input.organizationId,
					metadata: {
						name: input.name,
						slug: input.slug,
						slugChanged: isSlugChanged,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return rows;
			});

			return updated;
		}),

	transferOwnership: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				targetUserId: z.string().min(1),
				demoteCurrentOwnerToAdmin: z.boolean().default(true),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.ownership.transfer",
			);

			if (!authz.isOrganizationOwner) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only an active Organization Owner can transfer ownership.",
				});
			}

			if (input.targetUserId === context.user.id) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Select a different active member to transfer ownership to.",
				});
			}

			const [targetMember] = await context.db
				.select({
					id: member.id,
					status: member.status,
				})
				.from(member)
				.where(
					and(
						eq(member.organizationId, input.organizationId),
						eq(member.userId, input.targetUserId),
					),
				)
				.limit(1);

			if (targetMember?.status !== "active") {
				throw new ORPCError("BAD_REQUEST", {
					message: "Target user must be an active member of this organization.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.insert(memberRoleAssignments)
					.values({
						id: crypto.randomUUID(),
						userId: input.targetUserId,
						roleId: SYSTEM_ROLE_IDS.ORG_OWNER,
						scope: "organization",
						organizationId: input.organizationId,
						projectId: null,
						assignedBy: context.user.id,
					})
					.onConflictDoNothing();

				if (input.demoteCurrentOwnerToAdmin) {
					await tx
						.delete(memberRoleAssignments)
						.where(
							and(
								eq(memberRoleAssignments.userId, context.user.id),
								eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
								eq(memberRoleAssignments.scope, "organization"),
								eq(memberRoleAssignments.organizationId, input.organizationId),
								isNull(memberRoleAssignments.projectId),
							),
						);

					await tx
						.insert(memberRoleAssignments)
						.values({
							id: crypto.randomUUID(),
							userId: context.user.id,
							roleId: SYSTEM_ROLE_IDS.ORG_ADMIN,
							scope: "organization",
							organizationId: input.organizationId,
							projectId: null,
							assignedBy: context.user.id,
						})
						.onConflictDoNothing();
				}

				await syncMemberRoleSummary(
					tx,
					input.targetUserId,
					input.organizationId,
				);
				await syncMemberRoleSummary(tx, context.user.id, input.organizationId);

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.ownership.transferred",
					targetType: "user",
					targetId: input.targetUserId,
					metadata: {
						previousOwnerId: context.user.id,
						newOwnerId: input.targetUserId,
						demotePreviousOwner: input.demoteCurrentOwnerToAdmin,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	archiveOrDelete: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				confirmSlug: z.string().min(1),
				mode: z.enum(["archive", "delete"]),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.delete",
				{ allowMutatingOnArchived: true },
			);

			if (authz.organization.slug !== input.confirmSlug) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Confirmation slug does not match.",
				});
			}

			await context.db.transaction(async (tx) => {
				if (input.mode === "archive") {
					await tx
						.update(organization)
						.set({ status: "archived", archivedAt: new Date() })
						.where(eq(organization.id, input.organizationId));

					await recordAuditLog(tx, {
						actorUserId: context.user.id,
						scope: "organization",
						organizationId: input.organizationId,
						action: "organization.archived",
						targetType: "organization",
						targetId: input.organizationId,
						ipAddress: context.requestMeta?.ipAddress,
						userAgent: context.requestMeta?.userAgent,
					});
				} else {
					await recordAuditLog(tx, {
						actorUserId: context.user.id,
						scope: "platform",
						organizationId: null,
						action: "organization.deleted",
						targetType: "organization",
						targetId: input.organizationId,
						metadata: {
							name: authz.organization.name,
							slug: authz.organization.slug,
						},
						ipAddress: context.requestMeta?.ipAddress,
						userAgent: context.requestMeta?.userAgent,
					});

					await tx
						.update(session)
						.set({ activeOrganizationId: null })
						.where(eq(session.activeOrganizationId, input.organizationId));

					await tx
						.delete(organization)
						.where(eq(organization.id, input.organizationId));
				}
			});

			return { success: true, mode: input.mode };
		}),

	listAuditLogs: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				limit: z.number().int().min(1).max(200).default(75),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"audit.read",
				{ readOnly: true },
			);

			const rows = await context.db
				.select({
					id: auditLogs.id,
					scope: auditLogs.scope,
					action: auditLogs.action,
					targetType: auditLogs.targetType,
					targetId: auditLogs.targetId,
					projectId: auditLogs.projectId,
					supportSessionId: auditLogs.supportSessionId,
					metadata: auditLogs.metadata,
					ipAddress: auditLogs.ipAddress,
					createdAt: auditLogs.createdAt,
					actorName: user.name,
					actorEmail: user.email,
				})
				.from(auditLogs)
				.leftJoin(user, eq(auditLogs.actorUserId, user.id))
				.where(eq(auditLogs.organizationId, input.organizationId))
				.orderBy(desc(auditLogs.createdAt))
				.limit(input.limit);

			return rows;
		}),
};
