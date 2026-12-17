import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { expo } from "@better-auth/expo";
import type { Database } from "@paisaspend/db";
import * as schema from "@paisaspend/db/schema/auth";
import { type BetterAuthPlugin, betterAuth } from "better-auth";
import {
	APIError,
	createAuthMiddleware,
	getSessionFromCtx,
} from "better-auth/api";
import { deleteSessionCookie } from "better-auth/cookies";
import { admin } from "better-auth/plugins/admin";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { emailOTP } from "better-auth/plugins/email-otp";
import { magicLink } from "better-auth/plugins/magic-link";
import { organization } from "better-auth/plugins/organization";
import { twoFactor } from "better-auth/plugins/two-factor";
import { and, eq } from "drizzle-orm";
import { describeDevice } from "./device";
import {
	deleteAccountEmail,
	emailChangedEmail,
	magicLinkEmail,
	newLoginEmail,
	noAccountEmail,
	passwordChangedEmail,
	passwordResetEmail,
	signInCodeEmail,
	twoFactorChangedEmail,
	verifyEmailCodeEmail,
} from "./emails";
import {
	type AuthAuditAction,
	hasTwoFactor,
	isLoginPath,
	isNewDevice,
	loginMethod,
	PASSWORDLESS_SIGN_IN_PATHS,
	recordAuthEvent,
	requestInfo,
} from "./security";

export { hashPassword } from "better-auth/crypto";

export type EmailMessage = {
	to: string;
	subject: string;
	text: string;
	html: string;
};

export type SendEmail = (message: EmailMessage) => Promise<void>;

export type AuthServices = {
	sendEmail: SendEmail;
	/**
	 * Why this user can't be deleted yet (sole organization owner, last
	 * Platform Owner), or null when deletion may go ahead.
	 */
	getAccountDeletionBlocker?: (userId: string) => Promise<string | null>;
};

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
	services: AuthServices,
	desktopOrigins: readonly string[] = [],
) {
	/**
	 * Sends without awaiting: auth responses must take the same time whether or
	 * not an email belongs to an account, and SMTP latency would reveal it.
	 */
	const emailContext = { appUrl: env.CORS_ORIGIN };

	function sendInBackground(kind: string, message: EmailMessage) {
		void services.sendEmail(message).catch((error: unknown) => {
			console.error(`Failed to send ${kind} email`, error);
		});
	}

	/**
	 * Runs before a deletion request is emailed: password accounts must enter
	 * their password, and blocked accounts are told why straight away instead
	 * of after clicking the link.
	 */
	async function assertCanRequestDeletion(
		ctx: Parameters<Parameters<typeof createAuthMiddleware>[0]>[0],
	) {
		const body = (ctx.body ?? {}) as { password?: unknown; token?: unknown };
		if (body.token) return;
		const session = await getSessionFromCtx(ctx);
		if (!session) return;
		const [credential] = await database
			.select({ password: schema.account.password })
			.from(schema.account)
			.where(
				and(
					eq(schema.account.userId, session.user.id),
					eq(schema.account.providerId, "credential"),
				),
			)
			.limit(1);
		if (credential?.password && typeof body.password !== "string") {
			throw new APIError("BAD_REQUEST", {
				code: "PASSWORD_REQUIRED",
				message: "Enter your password to delete your account.",
			});
		}
		const blocker = await services.getAccountDeletionBlocker?.(session.user.id);
		if (blocker) {
			throw new APIError("BAD_REQUEST", {
				code: "ACCOUNT_DELETION_BLOCKED",
				message: blocker,
			});
		}
	}

	/**
	 * Better Auth's `/delete-user/callback` throws raw JSON (`FAILED_TO_GET_USER_INFO`
	 * or `INVALID_TOKEN`) when clicked after deletion, without a session, or after
	 * expiry. Redirect back to the app with an error code instead.
	 */
	async function validateDeleteCallback(
		ctx: Parameters<Parameters<typeof createAuthMiddleware>[0]>[0],
	) {
		const query = (ctx.query ?? {}) as {
			token?: unknown;
			callbackURL?: unknown;
		};
		let origin = new URL(env.CORS_ORIGIN).origin;
		if (typeof query.callbackURL === "string" && query.callbackURL) {
			if (
				!ctx.context.isTrustedOrigin(query.callbackURL, {
					allowRelativePaths: true,
				})
			) {
				throw new APIError("FORBIDDEN", { message: "Invalid callbackURL" });
			}
			const resolved = new URL(query.callbackURL, env.CORS_ORIGIN);
			if (!ctx.context.isTrustedOrigin(resolved.origin)) {
				throw new APIError("FORBIDDEN", { message: "Invalid callbackURL" });
			}
			origin = resolved.origin;
		}

		const redirectWithError = (hasSession: boolean, errorCode: string) => {
			const target = new URL(hasSession ? "/app/account" : "/login", origin);
			target.searchParams.set("error", errorCode);
			return ctx.redirect(target.toString());
		};

		const token = typeof query.token === "string" ? query.token : "";
		const [verificationRow] = token
			? await database
					.select({
						value: schema.verification.value,
						expiresAt: schema.verification.expiresAt,
					})
					.from(schema.verification)
					.where(eq(schema.verification.identifier, `delete-account-${token}`))
					.limit(1)
			: [];
		const isValidToken = Boolean(
			verificationRow && verificationRow.expiresAt > new Date(),
		);

		const session = await getSessionFromCtx(ctx);
		if (!session) {
			throw redirectWithError(
				false,
				isValidToken ? "delete_login_required" : "delete_link_invalid",
			);
		}
		if (!isValidToken || verificationRow?.value !== session.user.id) {
			throw redirectWithError(true, "delete_link_invalid");
		}
		const blocker = await services.getAccountDeletionBlocker?.(session.user.id);
		if (blocker) {
			throw redirectWithError(true, "delete_blocked");
		}
	}

	/**
	 * Audit log, login alerts and second-factor enforcement. A plugin (not the
	 * top-level hooks) because it has to run after the twoFactor plugin, which
	 * cancels the session of a password login that still needs its code.
	 */
	/** Which "no account" email a request would trigger, if any. */
	function noAccountAttempt(
		path: string,
		body: unknown,
	): "login" | "password-reset" | null {
		if (path === "/request-password-reset") return "password-reset";
		if (path === "/sign-in/magic-link") return "login";
		if (
			path === "/email-otp/send-verification-otp" &&
			(body as { type?: unknown } | undefined)?.type === "sign-in"
		) {
			return "login";
		}
		return null;
	}

	async function emailIfNoAccount(
		rawEmail: string,
		attempt: "login" | "password-reset",
	): Promise<void> {
		try {
			const email = rawEmail.trim().toLowerCase();
			const [existing] = await database
				.select({ id: schema.user.id })
				.from(schema.user)
				.where(eq(schema.user.email, email))
				.limit(1);
			if (existing) return;
			sendInBackground("no account", {
				to: email,
				...noAccountEmail(emailContext, attempt),
			});
		} catch (error) {
			console.error("[auth] no-account email failed", error);
		}
	}

	const security = {
		id: "paisaspend-security",
		hooks: {
			before: [
				{
					// The session is gone once sign-out finishes, so log it on the way in.
					matcher: (ctx) => ctx.path === "/sign-out",
					handler: createAuthMiddleware(async (ctx) => {
						const current = await getSessionFromCtx(ctx);
						if (!current) return;
						await recordAuthEvent(database, {
							action: "auth.logout",
							userId: current.user.id,
							...requestInfo(ctx.headers ?? ctx.request?.headers),
						});
					}),
				},
			],
			after: [
				{
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						const info = requestInfo(ctx.headers ?? ctx.request?.headers);
						const failed = ctx.context.returned instanceof Error;
						const newSession = ctx.context.newSession;

						const attempt = noAccountAttempt(ctx.path, ctx.body);
						if (attempt && !failed) {
							const email = (ctx.body as { email?: unknown }).email;
							if (typeof email === "string") {
								// Not awaited, so response time doesn't reveal whether the account exists.
								void emailIfNoAccount(email, attempt);
							}
							return;
						}

						if (ctx.path === "/sign-in/email" && failed) {
							const email = (ctx.body as { email?: unknown } | undefined)
								?.email;
							await recordAuthEvent(database, {
								action: "auth.login_failed",
								userId: null,
								metadata: {
									email: typeof email === "string" ? email.toLowerCase() : null,
								},
								...info,
							});
							return;
						}

						// Confirming the first authenticator code (turning 2FA on) swaps the
						// session too. Only a real 2FA log-in carries the pending-login cookie.
						const pendingLoginCookie =
							ctx.context.createAuthCookie("two_factor").name;
						const isTwoFactorLogin = (
							ctx.headers?.get("cookie") ?? ""
						).includes(`${pendingLoginCookie}=`);
						if (
							newSession &&
							!failed &&
							ctx.path.startsWith("/two-factor/verify-") &&
							!isTwoFactorLogin
						) {
							await recordAuthEvent(database, {
								action: "auth.two_factor_enabled",
								userId: newSession.user.id,
								...info,
							});
							sendInBackground("2fa enabled", {
								to: newSession.user.email,
								...twoFactorChangedEmail(emailContext, true),
							});
							return;
						}

						if (newSession && !failed && isLoginPath(ctx.path)) {
							// Inbox-only log-ins can't satisfy two-factor: cancel them.
							if (
								PASSWORDLESS_SIGN_IN_PATHS.has(ctx.path) &&
								(await hasTwoFactor(database, newSession.user.id))
							) {
								await ctx.context.internalAdapter.deleteSession(
									newSession.session.token,
								);
								deleteSessionCookie(ctx);
								if (ctx.path === "/magic-link/verify") {
									const query = (ctx.query ?? {}) as Record<
										string,
										string | undefined
									>;
									const target = new URL(
										query.errorCallbackURL || query.callbackURL || "/",
										ctx.context.baseURL,
									);
									target.searchParams.set("error", "TWO_FACTOR_REQUIRED");
									throw ctx.redirect(target.toString());
								}
								throw new APIError("FORBIDDEN", {
									code: "TWO_FACTOR_REQUIRED",
									message:
										"Your account uses two-factor authentication. Log in with your password.",
								});
							}

							const userId = newSession.user.id;
							const newDevice = await isNewDevice(
								database,
								userId,
								info.userAgent,
							);
							await recordAuthEvent(database, {
								action: "auth.login",
								userId,
								metadata: { method: loginMethod(ctx.path) },
								...info,
							});
							if (newDevice) {
								sendInBackground("new login", {
									to: newSession.user.email,
									...newLoginEmail(emailContext, {
										device: describeDevice(info.userAgent),
										ipAddress: info.ipAddress,
										when: new Date(),
									}),
								});
							}
							return;
						}

						// Some actions (turning 2FA off, changing the password) swap the
						// session; either one identifies the user.
						const session = ctx.context.session ?? newSession;
						if (failed || !session) return;
						const userId = session.user.id;
						const simple: Partial<Record<string, AuthAuditAction>> = {
							"/revoke-session": "auth.sessions_revoked",
							"/revoke-other-sessions": "auth.sessions_revoked",
							"/revoke-sessions": "auth.sessions_revoked",
							"/delete-user": "auth.account_deletion_requested",
							"/two-factor/generate-backup-codes":
								"auth.backup_codes_regenerated",
						};
						const action = simple[ctx.path];
						if (action) {
							await recordAuthEvent(database, { action, userId, ...info });
							return;
						}
						if (ctx.path === "/change-password") {
							await recordAuthEvent(database, {
								action: "auth.password_changed",
								userId,
								...info,
							});
							sendInBackground("password changed", {
								to: session.user.email,
								...passwordChangedEmail(emailContext),
							});
							return;
						}
						if (ctx.path === "/two-factor/disable") {
							await recordAuthEvent(database, {
								action: "auth.two_factor_disabled",
								userId,
								...info,
							});
							sendInBackground("2fa disabled", {
								to: session.user.email,
								...twoFactorChangedEmail(emailContext, false),
							});
						}
					}),
				},
			],
		},
	} satisfies BetterAuthPlugin;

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
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 8,
			maxPasswordLength: 128,
			// Password log-in needs a confirmed email. Unverified users get a fresh
			// code when they try.
			requireEmailVerification: true,
			onPasswordReset: async ({ user }, request) => {
				await recordAuthEvent(database, {
					action: "auth.password_reset",
					userId: user.id,
					...requestInfo(request?.headers),
				});
				sendInBackground("password changed", {
					to: user.email,
					...passwordChangedEmail(emailContext),
				});
			},
			resetPasswordTokenExpiresIn: 60 * 60,
			// A reset signs the account out everywhere, in case it was compromised.
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: async ({ user, url }) => {
				// Not awaited: the response time must not reveal whether the
				// email belongs to an account, and SMTP latency would.
				sendInBackground("password reset", {
					to: user.email,
					...passwordResetEmail(emailContext, url),
				});
			},
		},
		emailVerification: {
			// Entering the code is proof of the inbox, so log the user straight in.
			autoSignInAfterVerification: true,
		},
		user: {
			deleteUser: {
				enabled: true,
				// Deletion is confirmed from the inbox, so a stolen session alone
				// can't delete the account.
				deleteTokenExpiresIn: 60 * 60,
				sendDeleteAccountVerification: async ({ user, url }) => {
					sendInBackground("delete account", {
						to: user.email,
						...deleteAccountEmail(emailContext, url),
					});
				},
				// Checked again when the emailed link is opened, since roles may
				// have changed in between.
				beforeDelete: async (user) => {
					const blocker = await services.getAccountDeletionBlocker?.(user.id);
					if (blocker) {
						throw new APIError("BAD_REQUEST", {
							code: "ACCOUNT_DELETION_BLOCKED",
							message: blocker,
						});
					}
				},
			},
			additionalFields: {
				termsAcceptedAt: { type: "date", required: false, input: false },
			},
		},
		hooks: {
			// The Terms checkbox is enforced here too, so the API can't skip it.
			before: createAuthMiddleware(async (ctx) => {
				if (ctx.path === "/delete-user") {
					await assertCanRequestDeletion(ctx);
					return;
				}
				if (ctx.path === "/delete-user/callback") {
					await validateDeleteCallback(ctx);
					return;
				}
				if (ctx.path !== "/sign-up/email") return;
				const { acceptTerms, ...body } = (ctx.body ?? {}) as Record<
					string,
					unknown
				>;
				if (acceptTerms !== true) {
					throw new APIError("BAD_REQUEST", {
						code: "TERMS_NOT_ACCEPTED",
						message: "Please accept the Terms and Privacy Policy.",
					});
				}
				const email =
					typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
				if (email) {
					const [existing] = await database
						.select({ id: schema.user.id })
						.from(schema.user)
						.where(eq(schema.user.email, email))
						.limit(1);
					if (existing) {
						throw new APIError("UNPROCESSABLE_ENTITY", {
							code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
							message:
								"An account with this email already exists. Log in instead.",
						});
					}
				}
				return { context: { body } };
			}),
		},
		databaseHooks: {
			user: {
				create: {
					// Self-service sign-ups (email form, Google) agree to the Terms;
					// admin-created and seeded users don't, so leave theirs empty.
					before: async (user, ctx) => {
						const path = ctx?.path ?? "";
						const selfService =
							path === "/sign-up/email" || path.startsWith("/callback/");
						return selfService
							? { data: { ...user, termsAcceptedAt: new Date() } }
							: { data: user };
					},
				},
				update: {
					// After a confirmed email change, tell the OLD address, so an
					// owner whose account was taken over hears about it.
					after: async (updated, ctx) => {
						if (ctx?.path !== "/email-otp/change-email") return;
						const oldEmail = ctx.context.session?.user.email;
						const newEmail = (updated as { email?: string }).email;
						if (!oldEmail || !newEmail || oldEmail === newEmail) return;
						sendInBackground("email changed", {
							to: oldEmail,
							...emailChangedEmail(emailContext, newEmail),
						});
					},
				},
			},
		},
		session: {
			// Sessions last 7 days and slide forward once a day while in use.
			expiresIn: 60 * 60 * 24 * 7,
			updateAge: 60 * 60 * 24,
			// Sensitive actions (like 2FA changes) need a login from the last hour.
			freshAge: 60 * 60,
			// No cookie cache: it would keep a signed-out, banned or deleted user's
			// session working for minutes. Every request checks the database.
		},
		rateLimit: {
			// Counters live in Postgres so limits hold across server instances.
			storage: "database",
			customRules: {
				"/two-factor/verify-totp": { window: 5 * 60, max: 10 },
				"/two-factor/verify-backup-code": { window: 5 * 60, max: 10 },
				"/two-factor/enable": { window: 15 * 60, max: 10 },
				"/request-password-reset": { window: 15 * 60, max: 5 },
				"/reset-password": { window: 15 * 60, max: 10 },
				"/sign-in/magic-link": { window: 15 * 60, max: 5 },
				// Sends email (a code, or a "no account" note), so keep it tight.
				"/email-otp/send-verification-otp": { window: 15 * 60, max: 5 },
				"/sign-in/email-otp": { window: 15 * 60, max: 10 },
				"/delete-user": { window: 15 * 60, max: 3 },
				"/email-otp/request-email-change": { window: 15 * 60, max: 5 },
				"/email-otp/change-email": { window: 15 * 60, max: 10 },
			},
		},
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
			// Passwordless log-in for existing accounts only. New accounts go
			// through sign-up, which records acceptance of the Terms.
			magicLink({
				disableSignUp: true,
				expiresIn: 10 * 60,
				storeToken: "hashed",
				sendMagicLink: async ({ email, url }) => {
					// The plugin emails any address; only email real accounts so
					// the form can't be used to send mail to strangers.
					const [existing] = await database
						.select({ id: schema.user.id })
						.from(schema.user)
						.where(eq(schema.user.email, email.toLowerCase()))
						.limit(1);
					if (!existing) return;
					sendInBackground("magic link", {
						to: email,
						...magicLinkEmail(emailContext, url),
					});
				},
			}),
			emailOTP({
				disableSignUp: true,
				// Email verification uses a code too, entered on /verify-email.
				overrideDefaultEmailVerification: true,
				otpLength: 6,
				expiresIn: 10 * 60,
				allowedAttempts: 5,
				storeOTP: "hashed",
				// Changing email sends a code to the new address; the change only
				// happens once that code is entered, so the new inbox is proven.
				changeEmail: { enabled: true },
				sendVerificationOTP: async ({ email, otp, type }) => {
					if (type === "sign-in") {
						sendInBackground("login code", {
							to: email,
							...signInCodeEmail(emailContext, otp),
						});
					} else if (type === "email-verification") {
						sendInBackground("verification code", {
							to: email,
							...verifyEmailCodeEmail(emailContext, otp),
						});
					} else if (type === "change-email") {
						sendInBackground("change email code", {
							to: email,
							...verifyEmailCodeEmail(emailContext, otp),
						});
					}
					// Password reset by code isn't used.
				},
			}),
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
			twoFactor({
				issuer: "PaisaSpend",
				// Turning 2FA on or off asks for the password again.
				allowPasswordless: false,
				// "Trust this device" skips the code for 30 days.
				trustDeviceMaxAge: 60 * 60 * 24 * 30,
				backupCodeOptions: { amount: 10, length: 10 },
			}),
			// Must stay after twoFactor; see the note on `security`.
			security,
		],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
