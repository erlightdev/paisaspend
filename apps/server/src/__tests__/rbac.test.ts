import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import crypto from "node:crypto";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { ensureRbacSeeded } from "@paisaspend/api/rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "@paisaspend/api/rbac/catalog";
import type { AppRouterClient } from "@paisaspend/api/routers/index";
import { invitation, organization, user } from "@paisaspend/db/schema/auth";
import { auditLogs, memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { and, desc, eq, inArray } from "drizzle-orm";

import { ENV } from "../env.server";
import app from "../index";
import { db } from "../services";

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

async function signUpUser(name: string, slug: string): Promise<UserHandle> {
	const email = `${slug}@${TEST_DOMAIN}`;
	const password = "TestPassword#1234";
	const res = await app.request(
		new Request(
			`${ENV.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/sign-up/email`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Origin: ENV.CORS_ORIGIN,
				},
				body: JSON.stringify({ name, email, password }),
			},
		),
	);

	if (!res.ok) {
		throw new Error(
			`Failed to sign up ${email}: ${res.status} ${await res.text()}`,
		);
	}

	const setCookies = res.headers.getSetCookie();
	const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
	const body = (await res.json()) as {
		user: { id: string; email: string; name: string };
	};
	createdUserIds.push(body.user.id);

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

		const orgAudit = await platformSupport.rpc.organization.listAuditLogs({
			organizationId: orgAId,
		});
		expect(
			orgAudit.some((l) => l.action === "platform.support_session.started"),
		).toBe(true);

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
