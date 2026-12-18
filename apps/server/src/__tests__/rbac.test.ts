import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { ensureRbacSeeded } from "@paisaspend/api/rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "@paisaspend/api/rbac/catalog";
import type { AppRouterClient } from "@paisaspend/api/routers/index";
import { createAuth } from "@paisaspend/auth";
import {
	invitation,
	organization,
	session,
	user,
	verification,
} from "@paisaspend/db/schema/auth";
import { auditLogs, memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { and, desc, eq, inArray } from "drizzle-orm";

import { ENV } from "../env.server";
import app from "../index";
import { auth, db } from "../services";

const RUN_ID = crypto.randomUUID().slice(0, 8);
const TEST_DOMAIN = `rbac-${RUN_ID}.test.local`;

const createdUserIds: string[] = [];
const createdOrgIds: string[] = [];

type UserHandle = {
	id: string;
	email: string;
	name: string;
	cookie: string;
	rpc: AppRouterClient;
};

function makeClient(cookie: string): AppRouterClient {
	const link = new RPCLink({
		url: `${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/rpc`,
		async fetch(request, init) {
			const headers = new Headers(request.headers);
			if (cookie) {
				headers.set("Cookie", cookie);
			}
			headers.set("Origin", ENV.CORS_ORIGIN);
			return app.request(new Request(request, { ...init, headers }));
		},
	});
	return createORPCClient(link);
}

const AUTH_URL = `${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth`;

async function authRequest(path: string, body: unknown): Promise<Response> {
	return app.request(
		new Request(`${AUTH_URL}${path}`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Origin: ENV.CORS_ORIGIN,
			},
			body: JSON.stringify(body),
		}),
	);
}

const TEST_PASSWORD = "TestPassword#1234";

/**
 * Signs up, marks the email verified (standing in for entering the emailed
 * code), then logs in with the password to get a session cookie.
 */
async function signUpUser(name: string, slug: string): Promise<UserHandle> {
	const email = `${slug}@${TEST_DOMAIN}`;
	const res = await authRequest("/sign-up/email", {
		name,
		email,
		password: TEST_PASSWORD,
		acceptTerms: true,
	});

	if (!res.ok) {
		throw new Error(
			`Failed to sign up ${email}: ${res.status} ${await res.text()}`,
		);
	}

	const body = (await res.json()) as {
		user: { id: string; email: string; name: string };
	};
	createdUserIds.push(body.user.id);

	await db
		.update(user)
		.set({ emailVerified: true })
		.where(eq(user.id, body.user.id));

	const signIn = await authRequest("/sign-in/email", {
		email,
		password: TEST_PASSWORD,
	});
	if (!signIn.ok) {
		throw new Error(
			`Failed to sign in ${email}: ${signIn.status} ${await signIn.text()}`,
		);
	}
	const cookie = signIn.headers
		.getSetCookie()
		.map((c) => c.split(";")[0])
		.join("; ");

	return {
		id: body.user.id,
		email: body.user.email,
		name: body.user.name,
		cookie,
		rpc: makeClient(cookie),
	};
}

async function grantPlatformRole(
	userId: string,
	roleId: string,
	roleSlug: string,
) {
	await db
		.insert(memberRoleAssignments)
		.values({
			id: crypto.randomUUID(),
			userId,
			roleId,
			scope: "platform",
			organizationId: null,
			projectId: null,
			assignedBy: userId,
		})
		.onConflictDoNothing();
	await db.update(user).set({ role: roleSlug }).where(eq(user.id, userId));
}

async function expectError(
	promise: Promise<unknown>,
	expectedCodeOrSubstring?: string,
) {
	let caught: unknown;
	try {
		await promise;
	} catch (err) {
		caught = err;
	}
	expect(caught).toBeDefined();
	if (expectedCodeOrSubstring && caught instanceof Error) {
		const msg = `${(caught as { code?: string }).code ?? ""} ${caught.message}`;
		expect(msg.toLowerCase()).toContain(expectedCodeOrSubstring.toLowerCase());
	}
}

describe("Multi-Tenant RBAC & Organization Management Integration", () => {
	let platformOwner: UserHandle;
	let platformSupport: UserHandle;
	let orgAOwner: UserHandle;
	let orgAAdmin: UserHandle;
	let memberUser: UserHandle;
	let outsiderUser: UserHandle;

	let orgAId: string;
	let orgBId: string;
	let projA1Id: string;
	let projA2Id: string;
	let projB1Id: string;

	beforeAll(async () => {
		await ensureRbacSeeded(db);

		platformOwner = await signUpUser("Platform Owner", "plat-owner");
		platformSupport = await signUpUser("Platform Support", "plat-support");
		orgAOwner = await signUpUser("Org A Owner", "org-a-owner");
		orgAAdmin = await signUpUser("Org A Admin", "org-a-admin");
		memberUser = await signUpUser("Member User", "member");
		outsiderUser = await signUpUser("Outsider User", "outsider");

		await grantPlatformRole(
			platformOwner.id,
			SYSTEM_ROLE_IDS.PLATFORM_OWNER,
			"platform_owner",
		);
		await grantPlatformRole(
			platformSupport.id,
			SYSTEM_ROLE_IDS.PLATFORM_SUPPORT,
			"platform_support",
		);

		const orgA = await orgAOwner.rpc.organization.create({
			name: `Alpha Org ${RUN_ID}`,
			slug: `alpha-${RUN_ID}`,
		});
		orgAId = orgA.id;
		createdOrgIds.push(orgAId);

		const orgB = await outsiderUser.rpc.organization.create({
			name: `Beta Org ${RUN_ID}`,
			slug: `beta-${RUN_ID}`,
		});
		orgBId = orgB.id;
		createdOrgIds.push(orgBId);
	});

	afterAll(async () => {
		if (createdOrgIds.length > 0) {
			await db
				.delete(auditLogs)
				.where(inArray(auditLogs.organizationId, createdOrgIds));
			await db
				.delete(organization)
				.where(inArray(organization.id, createdOrgIds));
		}
		if (createdUserIds.length > 0) {
			await db
				.delete(auditLogs)
				.where(inArray(auditLogs.actorUserId, createdUserIds));
			await db.delete(user).where(inArray(user.id, createdUserIds));
		}
	});

	test("1. Unauthenticated and disabled raw plugin HTTP paths are denied", async () => {
		const anonRpc = makeClient("");
		await expectError(anonRpc.rbac.context(), "UNAUTHORIZED");

		const rawOrgRes = await app.request(
			new Request(
				`${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/organization/list-members`,
				{
					method: "GET",
					headers: { Cookie: orgAOwner.cookie },
				},
			),
		);
		expect(rawOrgRes.status).toBe(404);

		const rawAdminRes = await app.request(
			new Request(
				`${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/admin/list-users`,
				{
					method: "GET",
					headers: { Cookie: platformOwner.cookie },
				},
			),
		);
		expect(rawAdminRes.status).toBe(404);
	});

	test("2. Platform owner is isolated from tenant organizations by default", async () => {
		const platOverview = await platformOwner.rpc.platform.overview();
		expect(platOverview.organizations).toBeGreaterThanOrEqual(2);

		// Platform owner cannot read Org A's internal members or projects without membership/support session
		await expectError(
			platformOwner.rpc.members.list({ organizationId: orgAId }),
			"FORBIDDEN",
		);
		await expectError(
			platformOwner.rpc.projects.list({ organizationId: orgAId }),
			"FORBIDDEN",
		);
		// Standard user cannot access platform endpoints
		await expectError(orgAOwner.rpc.platform.listUsers(), "FORBIDDEN");
	});

	test("3. Invitation security: email check, expiry, acceptance, and multi-org role separation", async () => {
		// Invite orgAAdmin as organization_admin in Org A
		const adminInvite = await orgAOwner.rpc.members.invite({
			organizationId: orgAId,
			email: orgAAdmin.email,
			roleIds: [SYSTEM_ROLE_IDS.ORG_ADMIN],
		});

		// Outsider cannot accept someone else's invitation
		await expectError(
			outsiderUser.rpc.members.acceptInvitation({
				invitationId: adminInvite.id,
			}),
			"FORBIDDEN",
		);

		// Admin accepts invitation
		await orgAAdmin.rpc.members.acceptInvitation({
			invitationId: adminInvite.id,
		});

		// Invite memberUser as organization_member in Org A, and organization_owner in Org B
		const memberInvite = await orgAOwner.rpc.members.invite({
			organizationId: orgAId,
			email: memberUser.email,
			roleIds: [SYSTEM_ROLE_IDS.ORG_MEMBER],
		});
		await memberUser.rpc.members.acceptInvitation({
			invitationId: memberInvite.id,
		});

		const orgBInvite = await outsiderUser.rpc.members.invite({
			organizationId: orgBId,
			email: memberUser.email,
			roleIds: [SYSTEM_ROLE_IDS.ORG_ADMIN],
		});
		await memberUser.rpc.members.acceptInvitation({
			invitationId: orgBInvite.id,
		});

		// Expired invitation cannot be accepted
		const expiredInvite = await orgAOwner.rpc.members.invite({
			organizationId: orgAId,
			email: outsiderUser.email,
			roleIds: [SYSTEM_ROLE_IDS.ORG_MEMBER],
		});
		await db
			.update(invitation)
			.set({ expiresAt: new Date(Date.now() - 60_000) })
			.where(eq(invitation.id, expiredInvite.id));

		await expectError(
			outsiderUser.rpc.members.acceptInvitation({
				invitationId: expiredInvite.id,
			}),
			"expired",
		);

		// Multiple org isolation: memberUser can invite in Org B (where admin), CANNOT invite in Org A (where member)
		await expectError(
			memberUser.rpc.members.invite({
				organizationId: orgAId,
				email: outsiderUser.email,
				roleIds: [SYSTEM_ROLE_IDS.ORG_MEMBER],
			}),
			"FORBIDDEN",
		);
		const bInvite = await memberUser.rpc.members.invite({
			organizationId: orgBId,
			email: orgAAdmin.email,
			roleIds: [SYSTEM_ROLE_IDS.ORG_MEMBER],
		});
		expect(bInvite.organizationId).toBe(orgBId);
		await memberUser.rpc.members.cancelInvitation({
			organizationId: orgBId,
			invitationId: bInvite.id,
		});
	});

	test("4. Cross-tenant IDOR & Project-to-Organization boundary isolation", async () => {
		const p1 = await orgAOwner.rpc.projects.create({
			organizationId: orgAId,
			name: "Alpha Project 1",
			slug: "alpha-p1",
		});
		const p2 = await orgAOwner.rpc.projects.create({
			organizationId: orgAId,
			name: "Alpha Project 2",
			slug: "alpha-p2",
		});
		const pb1 = await outsiderUser.rpc.projects.create({
			organizationId: orgBId,
			name: "Beta Project 1",
			slug: "beta-p1",
		});
		projA1Id = p1.id;
		projA2Id = p2.id;
		projB1Id = pb1.id;

		// Assign memberUser only to Project A1 as project_member
		await orgAOwner.rpc.projects.assignMemberRoles({
			organizationId: orgAId,
			projectId: projA1Id,
			userId: memberUser.id,
			roleIds: [SYSTEM_ROLE_IDS.PROJECT_MEMBER],
		});

		// memberUser sees ONLY Project A1 in Org A (isolated from Project A2)
		const visibleInA = await memberUser.rpc.projects.list({
			organizationId: orgAId,
		});
		expect(visibleInA.map((p) => p.id)).toEqual([projA1Id]);

		// Cross-project isolation inside same org: memberUser cannot read Project A2
		await expectError(
			memberUser.rpc.projects.get({
				organizationId: orgAId,
				projectId: projA2Id,
			}),
			"NOT_FOUND",
		);

		// Standard project member does not see other teammates' or owners' emails in projects.get
		const projA1ForMember = await memberUser.rpc.projects.get({
			organizationId: orgAId,
			projectId: projA1Id,
		});
		const ownerEntryForMember = projA1ForMember.members.find(
			(m) => m.userId === orgAOwner.id,
		);
		const selfEntryForMember = projA1ForMember.members.find(
			(m) => m.userId === memberUser.id,
		);
		expect(ownerEntryForMember?.userEmail).toBeNull();
		expect(selfEntryForMember?.userEmail).toBe(memberUser.email);

		const projA1ForOwner = await orgAOwner.rpc.projects.get({
			organizationId: orgAId,
			projectId: projA1Id,
		});
		const memberEntryForOwner = projA1ForOwner.members.find(
			(m) => m.userId === memberUser.id,
		);
		expect(memberEntryForOwner?.userEmail).toBe(memberUser.email);

		// Cross-tenant ID manipulation: passing Org A id with Project B1 id returns NOT_FOUND
		await expectError(
			orgAOwner.rpc.projects.get({
				organizationId: orgAId,
				projectId: projB1Id,
			}),
			"NOT_FOUND",
		);

		// Non-org member cannot be added to Org A's project
		await expectError(
			orgAOwner.rpc.projects.assignMemberRoles({
				organizationId: orgAId,
				projectId: projA1Id,
				userId: outsiderUser.id,
				roleIds: [SYSTEM_ROLE_IDS.PROJECT_MEMBER],
			}),
			"active member of the parent organization",
		);
	});

	test("5. Custom roles, multiple project roles, permission changes & revocation", async () => {
		// Create custom org role with reports.read + projects.create (no member deletion)
		const customOrgRole = await orgAOwner.rpc.roles.create({
			scope: "organization",
			organizationId: orgAId,
			name: "Budget Analyst",
			slug: "budget_analyst",
			permissionKeys: [
				"organization.settings.read",
				"reports.read",
				"projects.create",
			],
		});

		// Create custom project role allowing updates
		const customProjRole = await orgAOwner.rpc.roles.create({
			scope: "project",
			organizationId: orgAId,
			name: "Project Editor",
			slug: "project_editor",
			permissionKeys: ["projects.read", "projects.update"],
		});

		// Assign multiple project roles (project_member + project_editor) to memberUser on projA1
		await orgAOwner.rpc.projects.assignMemberRoles({
			organizationId: orgAId,
			projectId: projA1Id,
			userId: memberUser.id,
			roleIds: [SYSTEM_ROLE_IDS.PROJECT_MEMBER, customProjRole.id],
		});

		const updated = await memberUser.rpc.projects.update({
			organizationId: orgAId,
			projectId: projA1Id,
			name: "Alpha Project 1 Renamed",
		});
		expect(updated?.name).toBe("Alpha Project 1 Renamed");

		// Revoke projects.update from custom project role -> immediate denial
		await orgAOwner.rpc.roles.update({
			roleId: customProjRole.id,
			organizationId: orgAId,
			name: "Project Editor",
			permissionKeys: ["projects.read"],
		});

		await expectError(
			memberUser.rpc.projects.update({
				organizationId: orgAId,
				projectId: projA1Id,
				name: "Should Fail",
			}),
			"FORBIDDEN",
		);

		// Assign customOrgRole alongside organization_member (multiple org roles)
		await orgAOwner.rpc.members.assignRoles({
			organizationId: orgAId,
			userId: memberUser.id,
			roleIds: [SYSTEM_ROLE_IDS.ORG_MEMBER, customOrgRole.id],
		});

		const ctx = await memberUser.rpc.rbac.context();
		const orgCtx = ctx.organizations.find((o) => o.id === orgAId);
		expect(orgCtx?.permissions).toContain("reports.read");
		expect(orgCtx?.permissions).toContain("projects.create");

		// Cannot delete role while assigned
		await expectError(
			orgAOwner.rpc.roles.delete({
				roleId: customOrgRole.id,
				organizationId: orgAId,
			}),
			"currently assigned",
		);

		// Suspend memberUser -> immediately loses all Org A & Project A1 permissions
		await orgAOwner.rpc.members.setStatus({
			organizationId: orgAId,
			userId: memberUser.id,
			status: "suspended",
			reason: "Audit check",
		});

		await expectError(
			memberUser.rpc.projects.list({ organizationId: orgAId }),
			"FORBIDDEN",
		);

		// Reactivate memberUser and remove custom roles cleanly
		await orgAOwner.rpc.members.setStatus({
			organizationId: orgAId,
			userId: memberUser.id,
			status: "active",
		});
	});

	test("6. Privilege escalation prevention", async () => {
		// Org Admin (lacks organization.delete and organization.ownership.transfer) cannot create a role with those permissions
		await expectError(
			orgAAdmin.rpc.roles.create({
				scope: "organization",
				organizationId: orgAId,
				name: "Shadow Owner",
				slug: "shadow_owner",
				permissionKeys: [
					"organization.ownership.transfer",
					"organization.delete",
				],
			}),
			"Privilege escalation blocked",
		);

		// Org Admin cannot assign organization_owner to themselves or anyone else
		await expectError(
			orgAAdmin.rpc.members.assignRoles({
				organizationId: orgAId,
				userId: orgAAdmin.id,
				roleIds: [SYSTEM_ROLE_IDS.ORG_OWNER],
			}),
			"Only an Organization Owner",
		);

		// Org Admin cannot delete the organization
		await expectError(
			orgAAdmin.rpc.organization.archiveOrDelete({
				organizationId: orgAId,
				confirmSlug: `alpha-${RUN_ID}`,
				mode: "delete",
			}),
			"FORBIDDEN",
		);

		// Platform Support cannot assign platform_owner
		await expectError(
			platformSupport.rpc.platform.assignPlatformRoles({
				userId: platformSupport.id,
				roleIds: [SYSTEM_ROLE_IDS.PLATFORM_OWNER],
			}),
			"FORBIDDEN",
		);
	});

	test("7. Audited support session lifecycle (explicit, time-boxed, read-only)", async () => {
		// Before support session, platformSupport cannot view Org A
		await expectError(
			platformSupport.rpc.organization.getDetails({ organizationId: orgAId }),
			"FORBIDDEN",
		);

		const ss = await platformSupport.rpc.platform.startSupportSession({
			organizationId: orgAId,
			reason: "Investigating ticket #9001 permission discrepancy",
			durationMinutes: 30,
		});

		// Read-only access succeeds during support session
		const details = await platformSupport.rpc.organization.getDetails({
			organizationId: orgAId,
		});
		expect(details.supportSessionId).toBe(ss.id);

		const sessions = await platformSupport.rpc.platform.listSupportSessions();
		expect(sessions.some((s) => s.id === ss.id && s.status === "active")).toBe(
			true,
		);

		// Mutating operations are blocked in support sessions even if endpoint checks permissions
		await expectError(
			platformSupport.rpc.organization.update({
				organizationId: orgAId,
				name: "Hacked Name",
				slug: `alpha-${RUN_ID}`,
			}),
			"FORBIDDEN",
		);

		// Ending support session immediately revokes access
		await platformSupport.rpc.platform.endSupportSession({
			supportSessionId: ss.id,
		});
		await expectError(
			platformSupport.rpc.organization.getDetails({ organizationId: orgAId }),
			"FORBIDDEN",
		);
	});

	test("8. Last-owner protection and secure ownership transfer", async () => {
		// Last owner cannot be removed, suspended, demoted, or leave
		await expectError(
			orgAOwner.rpc.members.leave({ organizationId: orgAId }),
			"last active organization owner",
		);
		await expectError(
			orgAOwner.rpc.members.assignRoles({
				organizationId: orgAId,
				userId: orgAOwner.id,
				roleIds: [SYSTEM_ROLE_IDS.ORG_ADMIN],
			}),
			"last active organization owner",
		);

		// Transfer ownership to orgAAdmin (demoting orgAOwner to organization_admin)
		await orgAOwner.rpc.organization.transferOwnership({
			organizationId: orgAId,
			targetUserId: orgAAdmin.id,
			demoteCurrentOwnerToAdmin: true,
		});

		// Now orgAAdmin is the owner and orgAOwner is admin
		const oldOwnerDetails = await orgAOwner.rpc.organization.getDetails({
			organizationId: orgAId,
		});
		expect(oldOwnerDetails.isOrganizationOwner).toBe(false);
		expect(oldOwnerDetails.roleSlugs).toContain("organization_admin");

		const newOwnerDetails = await orgAAdmin.rpc.organization.getDetails({
			organizationId: orgAId,
		});
		expect(newOwnerDetails.isOrganizationOwner).toBe(true);

		// Verify audit logs recorded ownership transfer
		const logs = await db
			.select()
			.from(auditLogs)
			.where(
				and(
					eq(auditLogs.organizationId, orgAId),
					eq(auditLogs.action, "organization.ownership.transferred"),
				),
			)
			.orderBy(desc(auditLogs.createdAt))
			.limit(1);
		expect(logs.length).toBe(1);
	});

	test("9. Platform ban immediately invalidates existing user session access", async () => {
		const tempUser = await signUpUser("Banned Candidate", "ban-candidate");
		const ctxBefore = await tempUser.rpc.rbac.context();
		expect(ctxBefore.user.id).toBe(tempUser.id);

		await platformOwner.rpc.platform.setUserBanStatus({
			userId: tempUser.id,
			banned: true,
			banReason: "Policy violation",
		});

		await expectError(tempUser.rpc.rbac.context(), "UNAUTHORIZED");

		const signInRes = await app.request(
			new Request(
				`${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/sign-in/email`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Origin: ENV.CORS_ORIGIN,
					},
					body: JSON.stringify({
						email: tempUser.email,
						password: "TestPassword#1234",
					}),
				},
			),
		);
		expect(signInRes.status).toBe(403);
	});

	test("10. Onboarding flow, slug availability, 14-day slug cooldown, and creator no-leave policy", async () => {
		const newcomer = await signUpUser("Newcomer", "onboard-user");
		const initialCtx = await newcomer.rpc.rbac.context();
		expect(initialCtx.user.onboardingCompletedAt).toBeNull();

		const orgADetails = await orgAAdmin.rpc.organization.getDetails({
			organizationId: orgAId,
		});
		const takenSlug = orgADetails.organization.slug;
		const takenCheck = await newcomer.rpc.organization.checkAvailability({
			slug: takenSlug,
		});
		expect(takenCheck.available).toBe(false);
		expect(takenCheck.reason).toBe("taken");
		expect(takenCheck.suggestedSlug).not.toBe(takenSlug);

		const reservedCheck = await newcomer.rpc.organization.checkAvailability({
			slug: "admin",
		});
		expect(reservedCheck.available).toBe(false);
		expect(reservedCheck.reason).toBe("reserved");

		// Submitting a taken or reserved slug is refused without completing
		// onboarding, so the user can pick another one.
		for (const badSlug of [takenSlug, "admin"]) {
			await expectError(
				newcomer.rpc.onboarding.complete({
					firstName: "Priya",
					lastName: "Sharma",
					organizationSlug: badSlug,
				}),
				"CONFLICT",
			);
		}
		const stillPending = await newcomer.rpc.rbac.context();
		expect(stillPending.user.onboardingCompletedAt).toBeNull();

		const uniqueSlug = `priya-sharma-${RUN_ID}`;
		const freeCheck = await newcomer.rpc.organization.checkAvailability({
			slug: uniqueSlug,
		});
		expect(freeCheck.available).toBe(true);
		expect(freeCheck.normalizedSlug).toBe(uniqueSlug);

		const completed = await newcomer.rpc.onboarding.complete({
			firstName: "Priya",
			lastName: "Sharma",
			gender: "female",
			organizationName: "Priya Finance",
			organizationSlug: uniqueSlug,
		});
		expect(completed.completed).toBe(true);
		expect(completed.organization?.slug).toBe(uniqueSlug);

		const createdOrgId = completed.organization?.id ?? "";
		if (createdOrgId) {
			createdOrgIds.push(createdOrgId);
		}

		const onboardedCtx = await newcomer.rpc.rbac.context();
		expect(onboardedCtx.user.firstName).toBe("Priya");
		expect(onboardedCtx.user.lastName).toBe("Sharma");
		expect(onboardedCtx.user.gender).toBe("female");
		expect(onboardedCtx.user.onboardingCompletedAt).not.toBeNull();
		expect(onboardedCtx.activeOrganization?.slug).toBe(uniqueSlug);
		expect(onboardedCtx.activeOrganization?.isOrganizationCreator).toBe(true);

		// Two people racing for one slug: exactly one wins, the other gets a
		// readable CONFLICT instead of a database error.
		const racerA = await signUpUser("Racer A", "race-a");
		const racerB = await signUpUser("Racer B", "race-b");
		const raceSlug = `race-${RUN_ID}`;
		const results = await Promise.allSettled(
			[racerA, racerB].map((racer) =>
				racer.rpc.organization.create({ name: "Race Org", slug: raceSlug }),
			),
		);
		const winners = results.filter((r) => r.status === "fulfilled");
		const losers = results.filter((r) => r.status === "rejected");
		expect(winners).toHaveLength(1);
		expect(losers).toHaveLength(1);
		for (const r of winners) createdOrgIds.push(r.value.id);
		expect((losers[0]?.reason as { code?: string }).code).toBe("CONFLICT");

		// Renaming organization anytime succeeds
		const renamed = await newcomer.rpc.organization.update({
			organizationId: createdOrgId,
			name: "Priya Capital",
			slug: uniqueSlug,
		});
		expect(renamed?.name).toBe("Priya Capital");

		// Changing slug within 14 days is rejected
		await expectError(
			newcomer.rpc.organization.update({
				organizationId: createdOrgId,
				name: "Priya Capital",
				slug: `${uniqueSlug}-v2`,
			}),
			"14 days",
		);

		// Creator cannot leave organization (even after ownership transfer in #8 for orgAOwner)
		await expectError(
			orgAOwner.rpc.members.leave({ organizationId: orgAId }),
			"cannot leave an organization you created",
		);
	});

	test("11. Platform Owner complete user and organization management lifecycle", async () => {
		const signInWithPassword = async (email: string, password: string) =>
			app.request(
				new Request(
					`${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/sign-in/email`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Origin: ENV.CORS_ORIGIN,
						},
						body: JSON.stringify({ email, password }),
					},
				),
			);

		// Unauthorized user cannot create platform users or organizations
		await expectError(
			outsiderUser.rpc.platform.createUser({
				firstName: "Blocked",
				lastName: "User",
				email: `blocked-${RUN_ID}@rbac.test.local`,
				password: "Password!1234",
			}),
			"FORBIDDEN",
		);
		await expectError(
			outsiderUser.rpc.platform.createOrganization({
				name: "Blocked Org",
				slug: `blocked-org-${RUN_ID}`,
			}),
			"FORBIDDEN",
		);

		// 1. Platform Owner creates a new user with credentials
		const managedEmail = `plat-managed-${RUN_ID}@rbac.test.local`;
		const createdUser = await platformOwner.rpc.platform.createUser({
			firstName: "Dev",
			lastName: "Managed",
			email: managedEmail,
			password: "InitialPass!123",
			gender: "other",
			emailVerified: true,
			markOnboardingComplete: false,
			platformRoleIds: [],
		});
		expect(createdUser?.email).toBe(managedEmail);
		if (createdUser?.id) createdUserIds.push(createdUser.id);

		// User can sign in immediately with platform-provisioned password
		const initialLogin = await signInWithPassword(
			managedEmail,
			"InitialPass!123",
		);
		expect(initialLogin.status).toBe(200);
		const initialCookie = initialLogin.headers
			.getSetCookie()
			.map((c) => c.split(";")[0])
			.join("; ");
		const managedUserRpc = makeClient(initialCookie);

		// 2. Platform Owner creates an organization assigned to createdUser
		const managedOrgSlug = `plat-org-${RUN_ID}`;
		const createdOrg = await platformOwner.rpc.platform.createOrganization({
			name: "Platform Managed Org",
			slug: managedOrgSlug,
			ownerUserId: createdUser?.id,
		});
		expect(createdOrg.slug).toBe(managedOrgSlug);
		createdOrgIds.push(createdOrg.id);

		// 3. Platform Owner updates org profile, slug, and status
		const nextSlug = `plat-org-v2-${RUN_ID}`;
		const updatedOrg = await platformOwner.rpc.platform.updateOrganization({
			organizationId: createdOrg.id,
			name: "Platform Renamed Org",
			slug: nextSlug,
			logo: null,
			status: "active",
		});
		expect(updatedOrg?.name).toBe("Platform Renamed Org");
		expect(updatedOrg?.slug).toBe(nextSlug);

		// 4. Platform Owner adds & removes a member in that org
		await platformOwner.rpc.platform.manageOrganizationMember({
			organizationId: createdOrg.id,
			userId: outsiderUser.id,
			roleIds: [SYSTEM_ROLE_IDS.ORG_ADMIN],
			status: "active",
		});
		const orgDetails = await platformOwner.rpc.platform.getOrganizationDetails({
			organizationId: createdOrg.id,
		});
		expect(orgDetails.members.some((m) => m.userId === outsiderUser.id)).toBe(
			true,
		);
		await platformOwner.rpc.platform.removeOrganizationMember({
			organizationId: createdOrg.id,
			userId: outsiderUser.id,
		});

		// 5. Platform Owner updates user profile, resets password (revoking sessions), and protects last org owner on deleteUser
		await platformOwner.rpc.platform.updateUser({
			userId: createdUser?.id ?? "",
			firstName: "Devendra",
			lastName: "Updated",
			email: managedEmail,
			gender: "male",
			emailVerified: true,
			onboardingCompleted: true,
		});

		await platformOwner.rpc.platform.setUserPassword({
			userId: createdUser?.id ?? "",
			newPassword: "RotatedPass!456",
			revokeSessions: true,
		});
		await expectError(managedUserRpc.rbac.context(), "UNAUTHORIZED");

		const rotatedLogin = await signInWithPassword(
			managedEmail,
			"RotatedPass!456",
		);
		expect(rotatedLogin.status).toBe(200);

		// Deleting user while sole owner of Platform Renamed Org is blocked
		await expectError(
			platformOwner.rpc.platform.deleteUser({
				userId: createdUser?.id ?? "",
				confirmEmail: managedEmail,
			}),
			"Transfer ownership or delete",
		);

		// 6. Platform Owner deletes org (after confirming slug) then deletes user cleanly
		await expectError(
			platformOwner.rpc.platform.deleteOrganization({
				organizationId: createdOrg.id,
				confirmSlug: "wrong-slug",
			}),
			"Confirmation slug",
		);
		await platformOwner.rpc.platform.deleteOrganization({
			organizationId: createdOrg.id,
			confirmSlug: nextSlug,
		});
		await platformOwner.rpc.platform.deleteUser({
			userId: createdUser?.id ?? "",
			confirmEmail: managedEmail,
		});

		const remainingUsers = await platformOwner.rpc.platform.listUsers();
		expect(remainingUsers.some((u) => u.id === createdUser?.id)).toBe(false);
		const remainingOrgs = await platformOwner.rpc.platform.listOrganizations();
		expect(remainingOrgs.some((o) => o.id === createdOrg.id)).toBe(false);
	});
});

describe("Email sign-up rules", () => {
	const flowUserIds: string[] = [];

	afterAll(async () => {
		if (flowUserIds.length > 0) {
			await db.delete(user).where(inArray(user.id, flowUserIds));
		}
	});

	test("rejects sign-up without accepting the Terms", async () => {
		const res = await authRequest("/sign-up/email", {
			name: "",
			email: `no-terms@${TEST_DOMAIN}`,
			password: TEST_PASSWORD,
		});
		expect(res.status).toBe(400);
		expect(((await res.json()) as { code: string }).code).toBe(
			"TERMS_NOT_ACCEPTED",
		);
	});

	test("records Terms acceptance and blocks log-in until the email is verified", async () => {
		const email = `verify-me@${TEST_DOMAIN}`;
		const res = await authRequest("/sign-up/email", {
			name: "",
			email,
			password: TEST_PASSWORD,
			acceptTerms: true,
		});
		expect(res.ok).toBe(true);
		// No session until the email is confirmed.
		expect(res.headers.getSetCookie()).toHaveLength(0);
		const body = (await res.json()) as { user: { id: string } };
		flowUserIds.push(body.user.id);

		const [stored] = await db
			.select({
				termsAcceptedAt: user.termsAcceptedAt,
				emailVerified: user.emailVerified,
			})
			.from(user)
			.where(eq(user.id, body.user.id));
		expect(stored?.termsAcceptedAt).toBeInstanceOf(Date);
		expect(stored?.emailVerified).toBe(false);

		const signIn = await authRequest("/sign-in/email", {
			email,
			password: TEST_PASSWORD,
		});
		expect(signIn.status).toBe(403);
		expect(((await signIn.json()) as { code: string }).code).toBe(
			"EMAIL_NOT_VERIFIED",
		);
	});

	test("rejects sign-up when an account with the email already exists", async () => {
		const res = await authRequest("/sign-up/email", {
			name: "",
			email: `Verify-Me@${TEST_DOMAIN}`,
			password: "AnotherPassword#99",
			acceptTerms: true,
		});
		expect(res.status).toBe(422);
		expect(res.headers.getSetCookie()).toHaveLength(0);
		expect(((await res.json()) as { code: string }).code).toBe(
			"USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
		);
	});
});

describe("Account security", () => {
	const ownedUserIds: string[] = [];
	const ownedOrgIds: string[] = [];

	afterAll(async () => {
		if (ownedOrgIds.length > 0) {
			await db
				.delete(organization)
				.where(inArray(organization.id, ownedOrgIds));
		}
		if (ownedUserIds.length > 0) {
			await db.delete(user).where(inArray(user.id, ownedUserIds));
		}
	});

	async function deleteRequest(cookie: string, body: unknown) {
		return app.request(
			new Request(`${AUTH_URL}/delete-user`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: ENV.CORS_ORIGIN,
					Cookie: cookie,
				},
				body: JSON.stringify(body),
			}),
		);
	}

	test("overview reports a password and no deletion blockers for a new user", async () => {
		const u = await signUpUser("Security Plain", "security-plain");
		ownedUserIds.push(u.id);
		const overview = await u.rpc.account.overview();
		expect(overview.email).toBe(u.email);
		expect(overview.hasPassword).toBe(true);
		expect(overview.providers).toContain("credential");
		expect(overview.deletionBlockers).toEqual({
			soleOwnedOrganizations: [],
			isLastPlatformOwner: false,
		});
	});

	test("old logins can manage only their own sessions without exposing tokens", async () => {
		const u = await signUpUser("Sessions User", "sessions-user");
		const other = await signUpUser("Sessions Other", "sessions-other");
		ownedUserIds.push(u.id, other.id);
		await db
			.update(session)
			.set({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) })
			.where(eq(session.userId, u.id));
		const initial = await u.rpc.account.sessions();
		expect(initial.length).toBeGreaterThan(0);
		expect(initial[0]).not.toHaveProperty("token");
		const current = await auth.api.getSession({
			headers: new Headers({ cookie: u.cookie }),
		});
		const otherSession = (await other.rpc.account.sessions())[0];
		if (!current || !otherSession) throw new Error("Expected active sessions");
		const currentId = current.session.id;
		const otherId = otherSession.id;
		expect((await u.rpc.account.revokeSession({ id: currentId })).revoked).toBe(
			false,
		);
		expect((await u.rpc.account.revokeSession({ id: otherId })).revoked).toBe(
			false,
		);
		const login = await authRequest("/sign-in/email", {
			email: u.email,
			password: TEST_PASSWORD,
		});
		expect(login.ok).toBe(true);
		const second = (await u.rpc.account.sessions()).find(
			(s) => !initial.some((original) => original.id === s.id),
		);
		if (!second) throw new Error("Expected another session");
		expect((await u.rpc.account.revokeSession({ id: second.id })).revoked).toBe(
			true,
		);
		expect(
			(await u.rpc.account.sessions()).some((s) => s.id === second.id),
		).toBe(false);
	});

	test("deleting requires the password, rejects a wrong one, and emails a confirmation", async () => {
		const u = await signUpUser("Security Delete", "security-delete");
		ownedUserIds.push(u.id);

		const missing = await deleteRequest(u.cookie, {});
		expect(missing.status).toBe(400);
		expect(((await missing.json()) as { code: string }).code).toBe(
			"PASSWORD_REQUIRED",
		);

		const wrong = await deleteRequest(u.cookie, { password: "nope-nope-nope" });
		expect(wrong.status).toBe(400);

		const ok = await deleteRequest(u.cookie, { password: TEST_PASSWORD });
		expect(ok.status).toBe(200);
		expect(((await ok.json()) as { message: string }).message).toBe(
			"Verification email sent",
		);
		// Nothing is deleted until the emailed link is opened.
		const [stillThere] = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.id, u.id));
		expect(stillThere?.id).toBe(u.id);

		const [verif] = await db
			.select({ identifier: verification.identifier })
			.from(verification)
			.where(eq(verification.value, u.id))
			.limit(1);
		expect(verif?.identifier).toStartWith("delete-account-");
		const token = (verif?.identifier ?? "").slice("delete-account-".length);
		const callbackURL = `${ENV.CORS_ORIGIN.replace(/\/$/, "")}/login?deleted=1`;
		const callbackReqUrl = `${AUTH_URL}/delete-user/callback?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(callbackURL)}`;

		// Opening the link without a session redirects to /login with delete_login_required.
		const withoutSession = await app.request(new Request(callbackReqUrl));
		expect(withoutSession.status).toBe(302);
		expect(withoutSession.headers.get("location")).toBe(
			`${ENV.CORS_ORIGIN.replace(/\/$/, "")}/login?error=delete_login_required`,
		);

		// Opening the link with the owner's session deletes the account and redirects.
		const firstClick = await app.request(
			new Request(callbackReqUrl, { headers: { Cookie: u.cookie } }),
		);
		expect(firstClick.status).toBe(302);
		expect(firstClick.headers.get("location")).toBe(callbackURL);

		const [deletedUser] = await db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.id, u.id));
		expect(deletedUser).toBeUndefined();

		// Clicking the link again after deletion redirects cleanly instead of 404 JSON.
		const secondClick = await app.request(new Request(callbackReqUrl));
		expect(secondClick.status).toBe(302);
		expect(secondClick.headers.get("location")).toBe(
			`${ENV.CORS_ORIGIN.replace(/\/$/, "")}/login?error=delete_link_invalid`,
		);
	});

	test("the only owner of an organization can't delete their account", async () => {
		const u = await signUpUser("Security Owner", "security-owner");
		ownedUserIds.push(u.id);
		const done = await u.rpc.onboarding.complete({
			firstName: "Sole",
			lastName: "Owner",
			gender: "female",
			organizationName: "Sole Owner Co",
			organizationSlug: `sole-owner-${RUN_ID}`,
		});
		if (done.organization?.id) ownedOrgIds.push(done.organization.id);

		const overview = await u.rpc.account.overview();
		expect(overview.deletionBlockers.soleOwnedOrganizations).toHaveLength(1);

		const res = await deleteRequest(u.cookie, { password: TEST_PASSWORD });
		expect(res.status).toBe(400);
		expect(((await res.json()) as { code: string }).code).toBe(
			"ACCOUNT_DELETION_BLOCKED",
		);
	});
});

/** RFC 6238 code (SHA-1, 30 s, 6 digits), as an authenticator app would show it. */
function totpCode(base32Secret: string, at = Date.now()): string {
	const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
	let bits = "";
	for (const char of base32Secret.replace(/=+$/, "").toUpperCase()) {
		bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
	}
	const key = Buffer.from(
		(bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)),
	);
	const counter = Buffer.alloc(8);
	counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
	const hmac = crypto.createHmac("sha1", key).update(counter).digest();
	const offset = (hmac[hmac.length - 1] ?? 0) & 0xf;
	const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
	return value.toString().padStart(6, "0");
}

function cookiesFrom(res: Response): string {
	return res.headers
		.getSetCookie()
		.map((c) => c.split(";")[0])
		.join("; ");
}

describe("Two-factor authentication and auth audit", () => {
	const ownedUserIds: string[] = [];

	afterAll(async () => {
		if (ownedUserIds.length > 0) {
			await db.delete(user).where(inArray(user.id, ownedUserIds));
		}
	});

	async function post(path: string, body: unknown, cookie?: string) {
		return app.request(
			new Request(`${AUTH_URL}${path}`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: ENV.CORS_ORIGIN,
					...(cookie ? { Cookie: cookie } : {}),
				},
				body: JSON.stringify(body),
			}),
		);
	}

	/** Turns 2FA on. Returns the secret and the replacement session cookie. */
	async function enableTwoFactor(
		u: UserHandle,
	): Promise<{ secret: string; cookie: string }> {
		const enable = await post(
			"/two-factor/enable",
			{ password: TEST_PASSWORD },
			u.cookie,
		);
		expect(enable.status).toBe(200);
		const setup = (await enable.json()) as {
			totpURI: string;
			backupCodes: string[];
		};
		expect(setup.backupCodes.length).toBe(10);
		const secret = new URL(setup.totpURI).searchParams.get("secret") ?? "";
		const verify = await post(
			"/two-factor/verify-totp",
			{ code: totpCode(secret) },
			u.cookie,
		);
		expect(verify.status).toBe(200);
		// Turning 2FA on replaces the session; the old cookie is signed out.
		return { secret, cookie: cookiesFrom(verify) };
	}

	test("logins and failed logins are written to the audit log", async () => {
		const u = await signUpUser("Audit Login", "audit-login");
		ownedUserIds.push(u.id);
		const failed = await post("/sign-in/email", {
			email: u.email,
			password: "wrong-password-1",
		});
		expect(failed.status).toBe(401);

		const rows = await db
			.select({ action: auditLogs.action, metadata: auditLogs.metadata })
			.from(auditLogs)
			.where(eq(auditLogs.targetId, u.id));
		expect(rows.map((r) => r.action)).toContain("auth.login");

		const [failedRow] = await db
			.select({ metadata: auditLogs.metadata })
			.from(auditLogs)
			.where(
				and(
					eq(auditLogs.action, "auth.login_failed"),
					eq(auditLogs.createdAt, auditLogs.createdAt),
				),
			)
			.orderBy(desc(auditLogs.createdAt))
			.limit(1);
		expect(failedRow?.metadata).toEqual({ email: u.email });
	});

	test("password log-in needs the authenticator code once two-factor is on", async () => {
		const u = await signUpUser("Two Factor", "two-factor");
		ownedUserIds.push(u.id);
		const { secret, cookie } = await enableTwoFactor(u);

		const overview = await makeClient(cookie).account.overview();
		expect(overview.twoFactorEnabled).toBe(true);

		const signIn = await post("/sign-in/email", {
			email: u.email,
			password: TEST_PASSWORD,
		});
		expect(signIn.status).toBe(200);
		expect(
			((await signIn.json()) as { twoFactorRedirect?: boolean })
				.twoFactorRedirect,
		).toBe(true);
		const pending = cookiesFrom(signIn);
		expect(pending).not.toMatch(/session_token=[^;]/);

		const wrong = await post(
			"/two-factor/verify-totp",
			{ code: "000000" },
			pending,
		);
		expect(wrong.status).toBe(401);

		// Codes from the step used to enable 2FA can't be replayed in the same window,
		// so use the next one (accepted within the drift window).
		const ok = await post(
			"/two-factor/verify-totp",
			{ code: totpCode(secret, Date.now() + 30_000) },
			pending,
		);
		expect(ok.status).toBe(200);
		expect(cookiesFrom(ok)).toMatch(/session_token=[^;]/);

		const actions = (
			await db
				.select({ action: auditLogs.action })
				.from(auditLogs)
				.where(eq(auditLogs.targetId, u.id))
		).map((r) => r.action);
		expect(actions).toContain("auth.two_factor_enabled");

		const session = cookiesFrom(ok);
		const disable = await post(
			"/two-factor/disable",
			{ password: TEST_PASSWORD },
			session,
		);
		expect(disable.status).toBe(200);
		const signOut = await post(
			"/sign-out",
			{},
			cookiesFrom(disable) || session,
		);
		expect(signOut.status).toBe(200);

		const after = (
			await db
				.select({ action: auditLogs.action })
				.from(auditLogs)
				.where(eq(auditLogs.targetId, u.id))
		).map((r) => r.action);
		expect(after.filter((a) => a === "auth.two_factor_disabled")).toHaveLength(
			1,
		);
		expect(after).toContain("auth.logout");
		// sign-up login + 2FA login; enabling and disabling 2FA aren't log-ins.
		expect(after.filter((a) => a === "auth.login")).toHaveLength(2);
	});

	test("email-code log-in is refused for accounts with two-factor", async () => {
		const u = await signUpUser("Two Factor Otp", "two-factor-otp");
		ownedUserIds.push(u.id);
		await enableTwoFactor(u);

		const send = await post("/email-otp/send-verification-otp", {
			email: u.email,
			type: "sign-in",
		});
		expect(send.status).toBe(200);
		// Swap in a code we know; the real one is only stored hashed.
		const known = "424242";
		const hashed = Buffer.from(
			await crypto.subtle.digest("SHA-256", new TextEncoder().encode(known)),
		).toString("base64url");
		await db
			.update(verification)
			.set({ value: `${hashed}:0` })
			.where(eq(verification.identifier, `sign-in-otp-${u.email}`));

		const res = await post("/sign-in/email-otp", {
			email: u.email,
			otp: known,
		});
		expect(res.status).toBe(403);
		expect(((await res.json()) as { code: string }).code).toBe(
			"TWO_FACTOR_REQUIRED",
		);
		expect(cookiesFrom(res)).not.toMatch(/session_token=[^;]/);
	});
});

describe("Emails for addresses without an account", () => {
	type Sent = { to: string; subject: string };

	async function sendAndCapture(path: string, body: Record<string, unknown>) {
		const sent: Sent[] = [];
		const auth = createAuth(ENV, db, {
			sendEmail: async (message) => {
				sent.push({ to: message.to, subject: message.subject });
			},
		});
		const res = await auth.handler(
			new Request(`${AUTH_URL}${path}`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: ENV.CORS_ORIGIN,
				},
				body: JSON.stringify(body),
			}),
		);
		// The emails are sent in the background; give them a moment.
		await new Promise((resolve) => setTimeout(resolve, 150));
		return { status: res.status, sent };
	}

	test("a login code request for an unknown email gets a 'no account' email", async () => {
		const email = `nobody-${RUN_ID}@${TEST_DOMAIN}`;
		const { status, sent } = await sendAndCapture(
			"/email-otp/send-verification-otp",
			{
				email,
				type: "sign-in",
			},
		);
		expect(status).toBe(200);
		expect(sent).toEqual([
			{ to: email, subject: "No PaisaSpend account for this email" },
		]);
	});

	test("a password reset for an unknown email gets a 'no account' email", async () => {
		const email = `nobody-reset-${RUN_ID}@${TEST_DOMAIN}`;
		const { status, sent } = await sendAndCapture("/request-password-reset", {
			email,
			redirectTo: `${ENV.CORS_ORIGIN}/reset-password`,
		});
		expect(status).toBe(200);
		expect(sent).toEqual([
			{ to: email, subject: "No PaisaSpend account for this email" },
		]);
	});

	test("a registered email gets its login code and nothing else", async () => {
		const u = await signUpUser("Code Login", "code-login");
		const { status, sent } = await sendAndCapture(
			"/email-otp/send-verification-otp",
			{
				email: u.email,
				type: "sign-in",
			},
		);
		expect(status).toBe(200);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.subject).toMatch(/is your PaisaSpend login code$/);
	});
});
