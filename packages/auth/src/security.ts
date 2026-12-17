import crypto from "node:crypto";
import type { Database } from "@paisaspend/db";
import { user as userTable } from "@paisaspend/db/schema/auth";
import { auditLogs } from "@paisaspend/db/schema/rbac";
import { and, eq, isNull } from "drizzle-orm";

/**
 * Auth events written to the shared audit log. They use the "platform" scope
 * with the user as both actor and target, so platform admins can review them
 * alongside RBAC changes.
 */
export type AuthAuditAction =
	| "auth.login"
	| "auth.login_failed"
	| "auth.logout"
	| "auth.password_changed"
	| "auth.password_reset"
	| "auth.two_factor_enabled"
	| "auth.two_factor_disabled"
	| "auth.backup_codes_regenerated"
	| "auth.sessions_revoked"
	| "auth.account_deletion_requested";

export type RequestInfo = {
	ipAddress: string | null;
	userAgent: string | null;
};

export function requestInfo(headers: Headers | undefined | null): RequestInfo {
	const forwarded = headers?.get("x-forwarded-for");
	return {
		ipAddress:
			forwarded?.split(",")[0]?.trim() || headers?.get("x-real-ip") || null,
		userAgent: headers?.get("user-agent") ?? null,
	};
}

export async function recordAuthEvent(
	db: Database,
	event: {
		action: AuthAuditAction;
		userId: string | null;
		metadata?: Record<string, unknown>;
	} & RequestInfo,
): Promise<void> {
	await db.insert(auditLogs).values({
		id: crypto.randomUUID(),
		actorUserId: event.userId,
		scope: "platform",
		action: event.action,
		targetType: "user",
		targetId: event.userId,
		metadata: event.metadata ?? null,
		ipAddress: event.ipAddress,
		userAgent: event.userAgent,
	});
}

/**
 * Whether this login comes from a browser or app the user hasn't logged in
 * with before. The first login of a new account isn't "new": there's nothing
 * to compare against and the owner just signed up.
 */
export async function isNewDevice(
	db: Database,
	userId: string,
	userAgent: string | null,
): Promise<boolean> {
	const loginsBy = (sameDevice: boolean) =>
		db
			.select({ id: auditLogs.id })
			.from(auditLogs)
			.where(
				and(
					eq(auditLogs.actorUserId, userId),
					eq(auditLogs.action, "auth.login"),
					sameDevice
						? userAgent === null
							? isNull(auditLogs.userAgent)
							: eq(auditLogs.userAgent, userAgent)
						: undefined,
				),
			)
			.limit(1);
	const [anyLogin] = await loginsBy(false);
	if (!anyLogin) return false;
	const [sameDevice] = await loginsBy(true);
	return !sameDevice;
}

export async function hasTwoFactor(
	db: Database,
	userId: string,
): Promise<boolean> {
	const [row] = await db
		.select({ enabled: userTable.twoFactorEnabled })
		.from(userTable)
		.where(eq(userTable.id, userId))
		.limit(1);
	return Boolean(row?.enabled);
}

/** Session-creating paths that prove only inbox access, never a second factor. */
export const PASSWORDLESS_SIGN_IN_PATHS = new Set([
	"/sign-in/email-otp",
	"/magic-link/verify",
	"/email-otp/verify-email",
]);

/** Paths whose new session is a log-in (not a session swap after a settings change). */
export function isLoginPath(path: string): boolean {
	return (
		path === "/sign-in/email" ||
		path.startsWith("/two-factor/verify-") ||
		path.startsWith("/callback/") ||
		PASSWORDLESS_SIGN_IN_PATHS.has(path)
	);
}

/** How each session-creating path is described in the audit log. */
export function loginMethod(path: string): string {
	if (path === "/sign-in/email") return "password";
	if (path.startsWith("/two-factor/")) return "password+2fa";
	if (path === "/sign-in/email-otp") return "email_code";
	if (path === "/magic-link/verify") return "magic_link";
	if (path === "/email-otp/verify-email") return "email_verification";
	if (path.startsWith("/callback/")) return `oauth:${path.slice(10)}`;
	if (path === "/reset-password") return "password_reset";
	return path || "unknown";
}
