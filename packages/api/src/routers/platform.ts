import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import { organization, session, user } from "@paisaspend/db/schema/auth";
import {
	auditLogs,
	projects,
	supportSessions,
} from "@paisaspend/db/schema/rbac";
import { and, count, desc, eq, gt } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import {
	getPlatformAuthorization,
	requirePlatformPermission,
} from "../rbac/evaluator";
import { platformOrgProcedures } from "./platform-orgs";
import { platformUserProcedures } from "./platform-users";

export const platformRouter = {
	overview: protectedProcedure.handler(async ({ context }) => {
		const auth = await getPlatformAuthorization(context.db, context.user.id);
		if (
			!auth.permissions.has("platform.organizations.read") &&
			!auth.permissions.has("platform.users.read") &&
			!auth.permissions.has("platform.audit.read")
		) {
			throw new ORPCError("FORBIDDEN", {
				message: "Missing platform overview permissions.",
			});
		}

		const [[orgCount], [userCount], [projectCount], [activeSupportCount]] =
			await Promise.all([
				context.db.select({ value: count() }).from(organization),
				context.db.select({ value: count() }).from(user),
				context.db.select({ value: count() }).from(projects),
				context.db
					.select({ value: count() })
					.from(supportSessions)
					.where(
						and(
							eq(supportSessions.status, "active"),
							gt(supportSessions.expiresAt, new Date()),
						),
					),
			]);

		return {
			organizations: orgCount?.value ?? 0,
			users: userCount?.value ?? 0,
			projects: projectCount?.value ?? 0,
			activeSupportSessions: activeSupportCount?.value ?? 0,
		};
	}),

	...platformOrgProcedures,
	...platformUserProcedures,

	startSupportSession: protectedProcedure
		.input(
			z.object({
				organizationId: z.string().min(1),
				reason: z
					.string()
					.trim()
					.min(8, "Support access requires a documented reason (8+ chars).")
					.max(500),
				durationMinutes: z.number().int().min(15).max(240).default(60),
			}),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.support.access",
			);

			const [org] = await context.db
				.select({ id: organization.id, name: organization.name })
				.from(organization)
				.where(eq(organization.id, input.organizationId))
				.limit(1);

			if (!org) {
				throw new ORPCError("NOT_FOUND", {
					message: "Organization not found.",
				});
			}

			const expiresAt = new Date(
				Date.now() + input.durationMinutes * 60 * 1000,
			);
			const supportSessionId = crypto.randomUUID();

			await context.db.transaction(async (tx) => {
				await tx
					.update(supportSessions)
					.set({ status: "ended", endedAt: new Date() })
					.where(
						and(
							eq(supportSessions.platformUserId, context.user.id),
							eq(supportSessions.organizationId, input.organizationId),
							eq(supportSessions.status, "active"),
						),
					);

				await tx.insert(supportSessions).values({
					id: supportSessionId,
					platformUserId: context.user.id,
					organizationId: input.organizationId,
					reason: input.reason,
					status: "active",
					expiresAt,
				});

				await tx
					.update(session)
					.set({ activeOrganizationId: input.organizationId })
					.where(eq(session.id, context.session.session.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: input.organizationId,
					supportSessionId,
					action: "platform.support_session.started",
					targetType: "support_session",
					targetId: supportSessionId,
					metadata: {
						reason: input.reason,
						durationMinutes: input.durationMinutes,
						expiresAt: expiresAt.toISOString(),
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return {
				id: supportSessionId,
				organizationId: input.organizationId,
				expiresAt,
			};
		}),

	endSupportSession: protectedProcedure
		.input(z.object({ supportSessionId: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.support.access",
			);

			const [existing] = await context.db
				.select()
				.from(supportSessions)
				.where(
					and(
						eq(supportSessions.id, input.supportSessionId),
						eq(supportSessions.platformUserId, context.user.id),
					),
				)
				.limit(1);

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Support session not found.",
				});
			}

			await context.db.transaction(async (tx) => {
				await tx
					.update(supportSessions)
					.set({ status: "ended", endedAt: new Date() })
					.where(eq(supportSessions.id, existing.id));

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: existing.organizationId,
					supportSessionId: existing.id,
					action: "platform.support_session.ended",
					targetType: "support_session",
					targetId: existing.id,
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});
			});

			return { success: true };
		}),

	listSupportSessions: protectedProcedure.handler(async ({ context }) => {
		const auth = await getPlatformAuthorization(context.db, context.user.id);
		if (
			!auth.permissions.has("platform.support.access") &&
			!auth.permissions.has("platform.audit.read")
		) {
			throw new ORPCError("FORBIDDEN", {
				message: "Missing support session visibility permission.",
			});
		}

		return context.db
			.select({
				id: supportSessions.id,
				platformUserId: supportSessions.platformUserId,
				platformUserName: user.name,
				platformUserEmail: user.email,
				organizationId: supportSessions.organizationId,
				organizationName: organization.name,
				reason: supportSessions.reason,
				status: supportSessions.status,
				expiresAt: supportSessions.expiresAt,
				endedAt: supportSessions.endedAt,
				createdAt: supportSessions.createdAt,
			})
			.from(supportSessions)
			.innerJoin(user, eq(supportSessions.platformUserId, user.id))
			.innerJoin(
				organization,
				eq(supportSessions.organizationId, organization.id),
			)
			.orderBy(desc(supportSessions.createdAt))
			.limit(50);
	}),

	listAuditLogs: protectedProcedure
		.input(
			z
				.object({
					scope: z.enum(["platform", "organization", "project"]).optional(),
					limit: z.number().int().min(1).max(200).default(75),
				})
				.optional(),
		)
		.handler(async ({ context, input }) => {
			await requirePlatformPermission(
				context.db,
				context.user.id,
				"platform.audit.read",
			);

			return context.db
				.select({
					id: auditLogs.id,
					scope: auditLogs.scope,
					action: auditLogs.action,
					targetType: auditLogs.targetType,
					targetId: auditLogs.targetId,
					organizationId: auditLogs.organizationId,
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
				.where(input?.scope ? eq(auditLogs.scope, input.scope) : undefined)
				.orderBy(desc(auditLogs.createdAt))
				.limit(input?.limit ?? 75);
		}),
};
