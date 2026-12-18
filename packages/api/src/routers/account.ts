import { ORPCError } from "@orpc/server";
import { recordAuthEvent } from "@paisaspend/auth/security";
import {
	account,
	session,
	user,
	userNotificationPreferences,
} from "@paisaspend/db/schema/auth";
import { and, eq, gt, isNotNull, ne } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { getAccountDeletionBlockers } from "../rbac/account-deletion";

/** The signed-in user's own account settings. */
const NOTIFICATION_DEFAULTS = {
	weeklySummary: true,
	billReminders: true,
	budgetAlerts: true,
	workspaceActivity: true,
	productUpdates: false,
};

// A photo is a small square data URL the browser already resized (256px WebP/JPEG/PNG).
const MAX_PHOTO_CHARS = 300_000;
const photoSchema = z
	.string()
	.max(MAX_PHOTO_CHARS, "That photo is too large.")
	.regex(
		/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
		"Upload a PNG, JPEG or WebP image.",
	);

export const accountRouter = {
	sessions: protectedProcedure.handler(({ context }) =>
		context.db
			.select({
				id: session.id,
				userAgent: session.userAgent,
				ipAddress: session.ipAddress,
				updatedAt: session.updatedAt,
			})
			.from(session)
			.where(
				and(
					eq(session.userId, context.user.id),
					gt(session.expiresAt, new Date()),
				),
			),
	),
	revokeSession: protectedProcedure
		.input(z.object({ id: z.string().min(1) }))
		.handler(async ({ context, input }) => {
			const deleted = await context.db
				.delete(session)
				.where(
					and(
						eq(session.id, input.id),
						eq(session.userId, context.user.id),
						ne(session.id, context.session.session.id),
					),
				)
				.returning({ id: session.id });
			if (deleted.length)
				await recordAuthEvent(context.db, {
					action: "auth.sessions_revoked",
					userId: context.user.id,
					ipAddress: context.requestMeta?.ipAddress ?? null,
					userAgent: context.requestMeta?.userAgent ?? null,
				});
			return { revoked: deleted.length > 0 };
		}),
	profile: protectedProcedure.handler(async ({ context }) => {
		const [row] = await context.db
			.select({
				name: user.name,
				firstName: user.firstName,
				lastName: user.lastName,
				username: user.username,
				gender: user.gender,
				email: user.email,
				image: user.image,
			})
			.from(user)
			.where(eq(user.id, context.user.id))
			.limit(1);
		return row ?? null;
	}),

	updateProfile: protectedProcedure
		.input(
			z.object({
				firstName: z.string().trim().min(1, "Enter your first name.").max(50),
				lastName: z.string().trim().max(50).default(""),
				/** Empty clears it. */
				username: z
					.string()
					.trim()
					.toLowerCase()
					.regex(
						/^$|^[a-z0-9](?:[a-z0-9_]{1,28})[a-z0-9]$/,
						"Usernames are 3–30 letters, numbers or underscores.",
					)
					.optional(),
				gender: z.enum(["male", "female", "other"]).nullable().optional(),
				/** A new photo, null to remove it, or left out to keep it. */
				image: photoSchema.nullable().optional(),
			}),
		)
		.handler(async ({ context, input }) => {
			const name = [input.firstName, input.lastName].filter(Boolean).join(" ");
			if (input.username) {
				const [taken] = await context.db
					.select({ id: user.id })
					.from(user)
					.where(
						and(
							eq(user.username, input.username),
							ne(user.id, context.user.id),
						),
					)
					.limit(1);
				if (taken) {
					throw new ORPCError("CONFLICT", {
						message: "That username is taken.",
					});
				}
			}
			await context.db
				.update(user)
				.set({
					name,
					firstName: input.firstName,
					lastName: input.lastName || null,
					...(input.username !== undefined
						? { username: input.username || null }
						: {}),
					...(input.gender !== undefined ? { gender: input.gender } : {}),
					...(input.image !== undefined ? { image: input.image } : {}),
				})
				.where(eq(user.id, context.user.id))
				.catch((error: unknown) => {
					// Two people saving the same username at once: the unique index wins.
					if (
						String((error as { cause?: { code?: string } })?.cause?.code) ===
						"23505"
					) {
						throw new ORPCError("CONFLICT", {
							message: "That username is taken.",
						});
					}
					throw error;
				});
			return { name };
		}),

	notifications: protectedProcedure.handler(async ({ context }) => {
		const [row] = await context.db
			.select()
			.from(userNotificationPreferences)
			.where(eq(userNotificationPreferences.userId, context.user.id))
			.limit(1);
		if (!row) return NOTIFICATION_DEFAULTS;
		const { userId: _userId, updatedAt: _updatedAt, ...prefs } = row;
		return prefs;
	}),

	updateNotifications: protectedProcedure
		.input(
			z
				.object({
					weeklySummary: z.boolean(),
					billReminders: z.boolean(),
					budgetAlerts: z.boolean(),
					workspaceActivity: z.boolean(),
					productUpdates: z.boolean(),
				})
				.partial(),
		)
		.handler(async ({ context, input }) => {
			const [row] = await context.db
				.insert(userNotificationPreferences)
				.values({ userId: context.user.id, ...NOTIFICATION_DEFAULTS, ...input })
				.onConflictDoUpdate({
					target: userNotificationPreferences.userId,
					set: input,
				})
				.returning();
			if (!row) return NOTIFICATION_DEFAULTS;
			const { userId: _userId, updatedAt: _updatedAt, ...prefs } = row;
			return prefs;
		}),

	overview: protectedProcedure.handler(async ({ context }) => {
		const [credential] = await context.db
			.select({ id: account.id })
			.from(account)
			.where(
				and(
					eq(account.userId, context.user.id),
					eq(account.providerId, "credential"),
					isNotNull(account.password),
				),
			)
			.limit(1);

		const [twoFactorRow] = await context.db
			.select({ enabled: user.twoFactorEnabled })
			.from(user)
			.where(eq(user.id, context.user.id))
			.limit(1);

		const linked = await context.db
			.select({ providerId: account.providerId })
			.from(account)
			.where(eq(account.userId, context.user.id));

		return {
			email: context.user.email,
			twoFactorEnabled: Boolean(twoFactorRow?.enabled),
			hasPassword: Boolean(credential),
			providers: [...new Set(linked.map((a) => a.providerId))],
			deletionBlockers: await getAccountDeletionBlockers(
				context.db,
				context.user.id,
			),
		};
	}),
};
