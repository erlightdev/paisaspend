import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { expo } from "@better-auth/expo";
import type { Database } from "@paisaspend/db";
import * as schema from "@paisaspend/db/schema/auth";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins/admin";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { organization } from "better-auth/plugins/organization";

export { hashPassword } from "better-auth/crypto";

export type AuthConfig = {
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	GOOGLE_CLIENT_ID?: string;
	GOOGLE_CLIENT_SECRET?: string;
	PLATFORM_OWNER_EMAIL?: string;
};

// All org/admin RBAC mutations and tenant queries are enforced by the unified
// oRPC authorization layer (which checks member.status, multi-scope permissions,
// support sessions, and writes audit logs). Disable raw plugin HTTP endpoints
// so direct calls cannot bypass custom permission or suspension checks.
const DISABLED_PLUGIN_HTTP_PATHS = [
	"/organization/create",
	"/organization/update",
	"/organization/delete",
	"/organization/set-active",
	"/organization/get-organization",
	"/organization/get-full-organization",
	"/organization/list",
	"/organization/check-slug",
	"/organization/invite-member",
	"/organization/cancel-invitation",
	"/organization/accept-invitation",
	"/organization/reject-invitation",
	"/organization/get-invitation",
	"/organization/list-invitations",
	"/organization/list-user-invitations",
	"/organization/add-member",
	"/organization/remove-member",
	"/organization/update-member-role",
	"/organization/leave",
	"/organization/list-members",
	"/organization/get-active-member",
	"/organization/get-active-member-role",
	"/organization/has-permission",
	"/organization/create-role",
	"/organization/delete-role",
	"/organization/update-role",
	"/organization/list-roles",
	"/organization/get-role",
	"/admin/set-role",
	"/admin/get-user",
	"/admin/create-user",
	"/admin/update-user",
	"/admin/list-users",
	"/admin/list-user-sessions",
	"/admin/unban-user",
	"/admin/ban-user",
	"/admin/impersonate-user",
	"/admin/stop-impersonating",
	"/admin/revoke-user-session",
	"/admin/revoke-user-sessions",
	"/admin/remove-user",
	"/admin/set-user-password",
	"/admin/has-permission",
];

export function createAuth(
	env: AuthConfig,
	database: Database,
	desktopOrigins: readonly string[] = [],
) {
	return betterAuth({
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
		}),
		trustedOrigins: [
			env.CORS_ORIGIN,
			...desktopOrigins,
			"paisaspend://",
			"exp://",
			"http://localhost:8081",
		],
		emailAndPassword: { enabled: true },
		// Google is enabled only when both credentials are set, so local setups
		// without OAuth keep working with email and password alone.
		socialProviders:
			env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
				? {
						google: {
							clientId: env.GOOGLE_CLIENT_ID,
							clientSecret: env.GOOGLE_CLIENT_SECRET,
							prompt: "select_account",
						},
					}
				: undefined,
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		disabledPaths: DISABLED_PLUGIN_HTTP_PATHS,
		advanced: {
			defaultCookieAttributes: {
				sameSite: "none",
				secure: true,
				httpOnly: true,
			},
		},
		plugins: [
			expo(),
			admin({
				defaultRole: "user",
				adminRoles: [
					"platform_owner",
					"super_admin",
					"platform_admin",
					"platform_support",
				],
				roles: {
					user: userAc,
					platform_owner: adminAc,
					super_admin: adminAc,
					platform_admin: adminAc,
					platform_support: userAc,
				},
			}),
			organization({
				allowUserToCreateOrganization: true,
				creatorRole: "organization_owner",
				invitationExpiresIn: 60 * 60 * 24 * 7,
			}),
		],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
