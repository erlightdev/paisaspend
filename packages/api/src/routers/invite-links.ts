import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import type { Database } from "@paisaspend/db";
import { member, organization, session } from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	organizationInviteLinks,
	permissions,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import { syncMemberRoleSummary } from "../rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "../rbac/catalog";
import {
	assertCanGrantPermissions,
	requireOrganizationPermission,
} from "../rbac/evaluator";
import { assertSeatAvailable, getSeatUsage } from "../rbac/seats";

const DEFAULT_LINK_HOURS = 24 * 7;
const tokenSchema = z.string().min(16).max(128);
const hoursSchema = z
	.number()
	.int()
	.min(1)
	.max(24 * 30);

function newToken() {
	return crypto.randomBytes(24).toString("base64url");
}

function hoursFromNow(hours: number) {
	return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function readLink(db: Database, organizationId: string) {
	const [row] = await db
		.select({
			token: organizationInviteLinks.token,
			roleId: organizationInviteLinks.roleId,
			roleName: roles.name,
			enabled: organizationInviteLinks.enabled,
			expiresAt: organizationInviteLinks.expiresAt,
		})
		.from(organizationInviteLinks)
		.innerJoin(roles, eq(organizationInviteLinks.roleId, roles.id))
		.where(eq(organizationInviteLinks.organizationId, organizationId))
		.limit(1);
	return row ?? null;
}

/** The role a link hands out must be an organization role the caller may grant, never Owner. */
async function assertLinkRole(
	db: Database,
	organizationId: string,
	roleId: string,
	authz: { permissions: ReadonlySet<string>; isOrganizationOwner: boolean },
) {
	if (roleId === SYSTEM_ROLE_IDS.ORG_OWNER) {
		throw new ORPCError("BAD_REQUEST", {
			message: "An invite link can't make people owners.",
		});
	}
	const [role] = await db
		.select({ id: roles.id })
		.from(roles)
		.where(
			and(
				eq(roles.id, roleId),
				eq(roles.scope, "organization"),
				isNull(roles.projectId),
				or(eq(roles.isSystem, true), eq(roles.organizationId, organizationId)),
			),
		)
		.limit(1);
	if (!role) {
		throw new ORPCError("BAD_REQUEST", {
			message: "That role doesn't exist in this organization.",
		});
	}
	const permRows = await db
		.select({ key: permissions.key })
		.from(rolePermissions)
		.innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
		.where(eq(rolePermissions.roleId, roleId));
	assertCanGrantPermissions(
		authz.permissions,
		permRows.map((p) => p.key),
		authz.isOrganizationOwner,
	);
}

type LinkState = "ok" | "disabled" | "expired" | "full" | "inactive";

async function findLinkByToken(db: Database, token: string) {
	const [row] = await db
		.select({
			id: organizationInviteLinks.id,
			organizationId: organizationInviteLinks.organizationId,
			organizationName: organization.name,
			organizationStatus: organization.status,
			roleId: organizationInviteLinks.roleId,
			roleName: roles.name,
			roleSlug: roles.slug,
			enabled: organizationInviteLinks.enabled,
			expiresAt: organizationInviteLinks.expiresAt,
			createdBy: organizationInviteLinks.createdBy,
		})
		.from(organizationInviteLinks)
		.innerJoin(
			organization,
			eq(organizationInviteLinks.organizationId, organization.id),
		)
		.innerJoin(roles, eq(organizationInviteLinks.roleId, roles.id))
		.where(eq(organizationInviteLinks.token, token))
		.limit(1);
	if (!row) {
		throw new ORPCError("NOT_FOUND", {
			message: "This invite link isn't valid. Ask for a new one.",
		});
	}
	return row;
}

async function linkState(
	db: Database,
	link: Awaited<ReturnType<typeof findLinkByToken>>,
): Promise<LinkState> {
	if (link.organizationStatus !== "active") return "inactive";
	if (!link.enabled) return "disabled";
	if (link.expiresAt.getTime() <= Date.now()) return "expired";
	const usage = await getSeatUsage(db, link.organizationId);
	return usage.available > 0 ? "ok" : "full";
}

const STATE_MESSAGES: Record<Exclude<LinkState, "ok">, string> = {
	inactive: "This organization is no longer active.",
	disabled: "Joining by link is turned off for this organization.",
	expired: "This invite link has expired. Ask for a new one.",
	full: "This organization has no free seats right now.",
};

export const inviteLinksRouter = {
	get: protectedProcedure
		.input(z.object({ organizationId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.invite",
				{ readOnly: true },
			);
			return readLink(context.db, input.organizationId);
		}),

	/** Creates the link on first use; later calls change role, on/off or expiry. */
	update: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				roleId: z.string().min(1).optional(),
				enabled: z.boolean().optional(),
				expiresInHours: hoursSchema.optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const authz = await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.invite",
			);
			if (input.roleId) {
				await assertLinkRole(
					context.db,
					input.organizationId,
					input.roleId,
					authz,
				);
			}

			const existing = await readLink(context.db, input.organizationId);
			await context.db.transaction(async (tx) => {
				if (existing) {
					await tx
						.update(organizationInviteLinks)
						.set({
							...(input.roleId ? { roleId: input.roleId } : {}),
							...(input.enabled !== undefined
								? { enabled: input.enabled }
								: {}),
							...(input.expiresInHours
								? { expiresAt: hoursFromNow(input.expiresInHours) }
								: {}),
						})
						.where(
							eq(organizationInviteLinks.organizationId, input.organizationId),
						);
				} else {
					await tx.insert(organizationInviteLinks).values({
						id: crypto.randomUUID(),
						organizationId: input.organizationId,
						token: newToken(),
						roleId: input.roleId ?? SYSTEM_ROLE_IDS.ORG_MEMBER,
						enabled: input.enabled ?? true,
						expiresAt: hoursFromNow(input.expiresInHours ?? DEFAULT_LINK_HOURS),
						createdBy: context.user.id,
					});
				}
				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: existing
						? "organization.invite_link.updated"
						: "organization.invite_link.created",
					targetType: "organization",
					targetId: input.organizationId,
					metadata: {
						roleId: input.roleId,
						enabled: input.enabled,
						expiresInHours: input.expiresInHours,
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});
			return readLink(context.db, input.organizationId);
		}),

	/** Swaps in a new token so the old link stops working, and restarts its expiry. */
	reset: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				expiresInHours: hoursSchema.default(DEFAULT_LINK_HOURS),
			}),
		)
		.handler(async ({ context, input }) => {
			await requireOrganizationPermission(
				context.db,
				context.user.id,
				input.organizationId,
				"organization.members.invite",
			);
			const existing = await readLink(context.db, input.organizationId);
			if (!existing) {
				throw new ORPCError("NOT_FOUND", { message: "No invite link yet." });
			}
			await context.db.transaction(async (tx) => {
				await tx
					.update(organizationInviteLinks)
					.set({
						token: newToken(),
						expiresAt: hoursFromNow(input.expiresInHours),
						createdBy: context.user.id,
					})
					.where(
						eq(organizationInviteLinks.organizationId, input.organizationId),
					);
				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					action: "organization.invite_link.reset",
					targetType: "organization",
					targetId: input.organizationId,
					metadata: {},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});
			return readLink(context.db, input.organizationId);
		}),

	/** What the join page shows before someone signs in. */
	preview: publicProcedure
		.input(z.object({ token: tokenSchema }))
		.handler(async ({ context, input }) => {
			const link = await findLinkByToken(context.db, input.token);
			return {
				organizationName: link.organizationName,
				roleName: link.roleName,
				state: await linkState(context.db, link),
			};
		}),

	join: protectedProcedure
		.input(z.object({ token: tokenSchema }))
		.handler(async ({ context, input }) => {
			const link = await findLinkByToken(context.db, input.token);

			const [existingMember] = await context.db
				.select({ id: member.id, status: member.status })
				.from(member)
				.where(
					and(
						eq(member.organizationId, link.organizationId),
						eq(member.userId, context.user.id),
					),
				)
				.limit(1);
			if (existingMember?.status === "suspended") {
				throw new ORPCError("FORBIDDEN", {
					message: "Your membership in this organization is suspended.",
				});
			}

			if (!existingMember) {
				const state = await linkState(context.db, link);
				if (state !== "ok") {
					throw new ORPCError("BAD_REQUEST", {
						message: STATE_MESSAGES[state],
					});
				}
			}

			await context.db.transaction(async (tx) => {
				if (!existingMember) {
					// Checked again inside the transaction so two people can't take the last seat.
					await tx.execute(sqlLockOrganization(link.organizationId));
					await assertSeatAvailable(tx, link.organizationId);
					await tx.insert(member).values({
						id: crypto.randomUUID(),
						organizationId: link.organizationId,
						userId: context.user.id,
						role: link.roleSlug,
						status: "active",
					});
					await tx
						.insert(memberRoleAssignments)
						.values({
							id: crypto.randomUUID(),
							userId: context.user.id,
							roleId: link.roleId,
							scope: "organization",
							organizationId: link.organizationId,
							projectId: null,
							assignedBy: link.createdBy,
						})
						.onConflictDoNothing();
					await syncMemberRoleSummary(tx, context.user.id, link.organizationId);
					await recordAuditLog(tx, {
						actorUserId: context.user.id,
						scope: "organization",
						organizationId: link.organizationId,
						action: "organization.invite_link.joined",
						targetType: "member",
						targetId: context.user.id,
						metadata: { roleId: link.roleId },
						ipAddress: context.requestMeta?.ipAddress,
						userAgent: context.requestMeta?.userAgent,
					});
				}
				await tx
					.update(session)
					.set({ activeOrganizationId: link.organizationId })
					.where(eq(session.id, context.session.session.id));
			});

			return {
				organizationId: link.organizationId,
				alreadyMember: Boolean(existingMember),
			};
		}),
};

function sqlLockOrganization(organizationId: string) {
	return sql`select 1 from ${organization} where ${organization.id} = ${organizationId} for update`;
}
