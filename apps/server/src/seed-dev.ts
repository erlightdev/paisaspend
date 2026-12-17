import crypto from "node:crypto";
import { recordAuditLog } from "@paisaspend/api/rbac/audit";
import {
	ensureRbacSeeded,
	syncMemberRoleSummary,
} from "@paisaspend/api/rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "@paisaspend/api/rbac/catalog";
import {
	invitation,
	member,
	organization,
	user,
} from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	projectMembers,
	projects,
} from "@paisaspend/db/schema/rbac";
import { and, eq, isNull } from "drizzle-orm";

import { ENV } from "./env.server";
import { auth, db } from "./services";

if (ENV.NODE_ENV === "production") {
	throw new Error("Refusing to seed demo credentials in production.");
}

const ADMIN_ACCOUNT = {
	firstName: "Aarav",
	lastName: "Admin",
	name: "Aarav Admin",
	email: "admin@paisaspend.com",
	password: "AdminPass123!",
};

const USER_ACCOUNT = {
	firstName: "Maya",
	lastName: "Member",
	name: "Maya Member",
	email: "user@paisaspend.com",
	password: "UserPass123!",
};

async function ensureUser(input: {
	firstName: string;
	lastName: string;
	name: string;
	email: string;
	password: string;
}) {
	const [existing] = await db
		.select({
			id: user.id,
			email: user.email,
			name: user.name,
			firstName: user.firstName,
			lastName: user.lastName,
			onboardingCompletedAt: user.onboardingCompletedAt,
		})
		.from(user)
		.where(eq(user.email, input.email))
		.limit(1);

	if (existing) {
		if (
			!existing.onboardingCompletedAt ||
			!existing.firstName ||
			!existing.lastName
		) {
			await db
				.update(user)
				.set({
					firstName: existing.firstName ?? input.firstName,
					lastName: existing.lastName ?? input.lastName,
					onboardingCompletedAt: existing.onboardingCompletedAt ?? new Date(),
				})
				.where(eq(user.id, existing.id));
		}
		return existing;
	}

	const res = await auth.api.signUpEmail({
		body: {
			name: input.name,
			email: input.email,
			password: input.password,
		},
	});

	await db
		.update(user)
		.set({
			firstName: input.firstName,
			lastName: input.lastName,
			onboardingCompletedAt: new Date(),
		})
		.where(eq(user.id, res.user.id));

	return {
		id: res.user.id,
		email: res.user.email,
		name: res.user.name,
	};
}

async function ensureOrganization(input: {
	name: string;
	slug: string;
	ownerUserId: string;
}) {
	const [existing] = await db
		.select()
		.from(organization)
		.where(eq(organization.slug, input.slug))
		.limit(1);

	if (existing) {
		if (!existing.createdByUserId || !existing.slugUpdatedAt) {
			await db
				.update(organization)
				.set({
					createdByUserId: existing.createdByUserId ?? input.ownerUserId,
					slugUpdatedAt: existing.slugUpdatedAt ?? existing.createdAt,
				})
				.where(eq(organization.id, existing.id));
		}
		return existing;
	}

	const now = new Date();
	const orgId = crypto.randomUUID();
	const [created] = await db.transaction(async (tx) => {
		const rows = await tx
			.insert(organization)
			.values({
				id: orgId,
				name: input.name,
				slug: input.slug,
				status: "active",
				createdByUserId: input.ownerUserId,
				slugUpdatedAt: now,
			})
			.returning();

		await tx.insert(member).values({
			id: crypto.randomUUID(),
			organizationId: orgId,
			userId: input.ownerUserId,
			role: "organization_owner",
			status: "active",
		});

		await tx.insert(memberRoleAssignments).values({
			id: crypto.randomUUID(),
			userId: input.ownerUserId,
			roleId: SYSTEM_ROLE_IDS.ORG_OWNER,
			scope: "organization",
			organizationId: orgId,
			projectId: null,
			assignedBy: input.ownerUserId,
		});

		await recordAuditLog(tx, {
			actorUserId: input.ownerUserId,
			scope: "organization",
			organizationId: orgId,
			action: "organization.created",
			targetType: "organization",
			targetId: orgId,
			metadata: { name: input.name, slug: input.slug, seeded: true },
		});

		return rows;
	});

	if (!created) {
		throw new Error(`Failed to create organization ${input.slug}`);
	}
	return created;
}

async function ensureProject(input: {
	organizationId: string;
	name: string;
	slug: string;
	description: string;
	ownerUserId: string;
}) {
	const [existing] = await db
		.select()
		.from(projects)
		.where(
			and(
				eq(projects.organizationId, input.organizationId),
				eq(projects.slug, input.slug),
			),
		)
		.limit(1);

	if (existing) return existing;

	const projectId = crypto.randomUUID();
	const [created] = await db.transaction(async (tx) => {
		const rows = await tx
			.insert(projects)
			.values({
				id: projectId,
				organizationId: input.organizationId,
				name: input.name,
				slug: input.slug,
				description: input.description,
				status: "active",
				createdBy: input.ownerUserId,
			})
			.returning();

		await tx.insert(projectMembers).values({
			id: crypto.randomUUID(),
			organizationId: input.organizationId,
			projectId,
			userId: input.ownerUserId,
			status: "active",
		});

		await tx.insert(memberRoleAssignments).values({
			id: crypto.randomUUID(),
			userId: input.ownerUserId,
			roleId: SYSTEM_ROLE_IDS.PROJECT_OWNER,
			scope: "project",
			organizationId: input.organizationId,
			projectId,
			assignedBy: input.ownerUserId,
		});

		await recordAuditLog(tx, {
			actorUserId: input.ownerUserId,
			scope: "project",
			organizationId: input.organizationId,
			projectId,
			action: "project.created",
			targetType: "project",
			targetId: projectId,
			metadata: { name: input.name, slug: input.slug, seeded: true },
		});

		return rows;
	});

	if (!created) {
		throw new Error(`Failed to create project ${input.slug}`);
	}
	return created;
}

await ensureRbacSeeded(db);

const adminUser = await ensureUser(ADMIN_ACCOUNT);
const standardUser = await ensureUser(USER_ACCOUNT);

// Grant Platform Owner role to admin account
await db
	.insert(memberRoleAssignments)
	.values({
		id: crypto.randomUUID(),
		userId: adminUser.id,
		roleId: SYSTEM_ROLE_IDS.PLATFORM_OWNER,
		scope: "platform",
		organizationId: null,
		projectId: null,
		assignedBy: adminUser.id,
	})
	.onConflictDoNothing();

await db
	.update(user)
	.set({ role: "platform_owner", emailVerified: true })
	.where(eq(user.id, adminUser.id));

await db
	.update(user)
	.set({ role: "user", emailVerified: true })
	.where(eq(user.id, standardUser.id));

const hqOrg = await ensureOrganization({
	name: "PaisaSpend HQ",
	slug: "paisaspend-hq",
	ownerUserId: adminUser.id,
});

const savingsOrg = await ensureOrganization({
	name: "Personal Savings Lab",
	slug: "personal-savings-lab",
	ownerUserId: adminUser.id,
});

// Add standard user to PaisaSpend HQ as organization_member
const [existingMember] = await db
	.select({ id: member.id })
	.from(member)
	.where(
		and(
			eq(member.organizationId, hqOrg.id),
			eq(member.userId, standardUser.id),
		),
	)
	.limit(1);

if (!existingMember) {
	await db.transaction(async (tx) => {
		await tx.insert(member).values({
			id: crypto.randomUUID(),
			organizationId: hqOrg.id,
			userId: standardUser.id,
			role: "organization_member",
			status: "active",
		});

		await tx.insert(memberRoleAssignments).values({
			id: crypto.randomUUID(),
			userId: standardUser.id,
			roleId: SYSTEM_ROLE_IDS.ORG_MEMBER,
			scope: "organization",
			organizationId: hqOrg.id,
			projectId: null,
			assignedBy: adminUser.id,
		});

		await syncMemberRoleSummary(tx, standardUser.id, hqOrg.id);
	});
}

const coreProject = await ensureProject({
	organizationId: hqOrg.id,
	name: "Core Budget Platform",
	slug: "core-budget-platform",
	description: "Shared monthly spending categories and piggy goals.",
	ownerUserId: adminUser.id,
});

await ensureProject({
	organizationId: hqOrg.id,
	name: "Executive Treasury",
	slug: "executive-treasury",
	description: "Admin-only treasury and billing controls.",
	ownerUserId: adminUser.id,
});

// Assign standard user to Core Budget Platform only (demonstrates project isolation)
const [existingProjMember] = await db
	.select({ id: projectMembers.id })
	.from(projectMembers)
	.where(
		and(
			eq(projectMembers.projectId, coreProject.id),
			eq(projectMembers.userId, standardUser.id),
		),
	)
	.limit(1);

if (!existingProjMember) {
	await db.transaction(async (tx) => {
		await tx.insert(projectMembers).values({
			id: crypto.randomUUID(),
			organizationId: hqOrg.id,
			projectId: coreProject.id,
			userId: standardUser.id,
			status: "active",
		});

		await tx.insert(memberRoleAssignments).values({
			id: crypto.randomUUID(),
			userId: standardUser.id,
			roleId: SYSTEM_ROLE_IDS.PROJECT_MEMBER,
			scope: "project",
			organizationId: hqOrg.id,
			projectId: coreProject.id,
			assignedBy: adminUser.id,
		});
	});
}

// Create a pending invitation for standard user on Personal Savings Lab
const [existingInvite] = await db
	.select({ id: invitation.id })
	.from(invitation)
	.where(
		and(
			eq(invitation.organizationId, savingsOrg.id),
			eq(invitation.email, standardUser.email),
			eq(invitation.status, "pending"),
		),
	)
	.limit(1);

const [existingSavingsMember] = await db
	.select({ id: member.id })
	.from(member)
	.where(
		and(
			eq(member.organizationId, savingsOrg.id),
			eq(member.userId, standardUser.id),
		),
	)
	.limit(1);

if (!existingInvite && !existingSavingsMember) {
	await db.insert(invitation).values({
		id: crypto.randomUUID(),
		organizationId: savingsOrg.id,
		email: standardUser.email,
		role: "organization_member",
		status: "pending",
		expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
		inviterId: adminUser.id,
	});
}

const existingPlatformOwnerRole = await db
	.select({ id: memberRoleAssignments.id })
	.from(memberRoleAssignments)
	.where(
		and(
			eq(memberRoleAssignments.userId, adminUser.id),
			eq(memberRoleAssignments.scope, "platform"),
			eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.PLATFORM_OWNER),
			isNull(memberRoleAssignments.organizationId),
		),
	)
	.limit(1);

console.log("Seeded demo accounts:", {
	admin: ADMIN_ACCOUNT.email,
	platformOwnerAssigned: existingPlatformOwnerRole.length > 0,
	user: USER_ACCOUNT.email,
	organizations: [hqOrg.name, savingsOrg.name],
});

process.exit(0);
