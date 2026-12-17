import { ORPCError } from "@orpc/server";
import type { Database } from "@paisaspend/db";
import {
	type MemberStatus,
	member,
	type OrganizationStatus,
	organization,
	user,
} from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	type ProjectMemberStatus,
	type ProjectStatus,
	permissions,
	projectMembers,
	projects,
	rolePermissions,
	roles,
	supportSessions,
} from "@paisaspend/db/schema/rbac";
import { and, eq, gt, isNull } from "drizzle-orm";

import {
	isCatalogPermissionKey,
	ORG_TO_PROJECT_INHERITED_PERMISSIONS,
	SUPPORT_SESSION_ORG_PERMISSIONS,
	SUPPORT_SESSION_PROJECT_PERMISSIONS,
	SYSTEM_ROLE_IDS,
} from "./catalog";

export type PlatformAuthorization = {
	roleIds: string[];
	roleSlugs: string[];
	permissions: Set<string>;
	isPlatformOwner: boolean;
};

export type OrganizationAuthorization = {
	organization: {
		id: string;
		name: string;
		slug: string;
		logo: string | null;
		status: OrganizationStatus;
	};
	isMember: boolean;
	memberId: string | null;
	memberStatus: MemberStatus | null;
	roleIds: string[];
	roleSlugs: string[];
	permissions: Set<string>;
	isOrganizationOwner: boolean;
	supportSessionId: string | null;
};

export type ProjectAuthorization = {
	project: {
		id: string;
		organizationId: string;
		name: string;
		slug: string;
		description: string | null;
		status: ProjectStatus;
	};
	orgAuth: OrganizationAuthorization;
	isProjectMember: boolean;
	projectMemberStatus: ProjectMemberStatus | null;
	roleIds: string[];
	roleSlugs: string[];
	permissions: Set<string>;
	supportSessionId: string | null;
};

export function isUserBanned(u: {
	banned?: boolean | null;
	banExpires?: Date | string | null;
}): boolean {
	if (!u.banned) return false;
	if (!u.banExpires) return true;
	const expires =
		u.banExpires instanceof Date ? u.banExpires : new Date(u.banExpires);
	return expires.getTime() > Date.now();
}

async function assertUserActive(db: Database, userId: string) {
	const [record] = await db
		.select({
			id: user.id,
			banned: user.banned,
			banExpires: user.banExpires,
		})
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);

	if (!record || isUserBanned(record)) {
		throw new ORPCError("FORBIDDEN", {
			message: "Your account is disabled or banned.",
		});
	}
}

export async function getPlatformAuthorization(
	db: Database,
	userId: string,
): Promise<PlatformAuthorization> {
	const [u] = await db
		.select({ banned: user.banned, banExpires: user.banExpires })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);

	if (!u || isUserBanned(u)) {
		return {
			roleIds: [],
			roleSlugs: [],
			permissions: new Set(),
			isPlatformOwner: false,
		};
	}

	const roleRows = await db
		.select({
			roleId: roles.id,
			slug: roles.slug,
		})
		.from(memberRoleAssignments)
		.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
		.where(
			and(
				eq(memberRoleAssignments.userId, userId),
				eq(memberRoleAssignments.scope, "platform"),
				eq(roles.scope, "platform"),
				isNull(memberRoleAssignments.organizationId),
				isNull(memberRoleAssignments.projectId),
			),
		);

	if (roleRows.length === 0) {
		return {
			roleIds: [],
			roleSlugs: [],
			permissions: new Set(),
			isPlatformOwner: false,
		};
	}

	const permRows = await db
		.select({ key: permissions.key })
		.from(memberRoleAssignments)
		.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
		.innerJoin(rolePermissions, eq(roles.id, rolePermissions.roleId))
		.innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
		.where(
			and(
				eq(memberRoleAssignments.userId, userId),
				eq(memberRoleAssignments.scope, "platform"),
				eq(roles.scope, "platform"),
				eq(permissions.scope, "platform"),
				isNull(memberRoleAssignments.organizationId),
				isNull(memberRoleAssignments.projectId),
			),
		);

	const roleIds = [...new Set(roleRows.map((r) => r.roleId))];
	const roleSlugs = [...new Set(roleRows.map((r) => r.slug))];

	return {
		roleIds,
		roleSlugs,
		permissions: new Set(
			permRows
				.map((p) => p.key)
				.filter((key) => isCatalogPermissionKey("platform", key)),
		),
		isPlatformOwner: roleIds.includes(SYSTEM_ROLE_IDS.PLATFORM_OWNER),
	};
}

export async function requirePlatformPermission(
	db: Database,
	userId: string,
	permissionKey: string,
): Promise<PlatformAuthorization> {
	await assertUserActive(db, userId);
	const auth = await getPlatformAuthorization(db, userId);
	if (!auth.permissions.has(permissionKey)) {
		throw new ORPCError("FORBIDDEN", {
			message: `Missing platform permission: ${permissionKey}`,
		});
	}
	return auth;
}

export async function getOrganizationAuthorization(
	db: Database,
	userId: string,
	organizationId: string,
): Promise<OrganizationAuthorization | null> {
	const [u] = await db
		.select({ banned: user.banned, banExpires: user.banExpires })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);

	if (!u || isUserBanned(u)) {
		return null;
	}

	const [org] = await db
		.select({
			id: organization.id,
			name: organization.name,
			slug: organization.slug,
			logo: organization.logo,
			status: organization.status,
		})
		.from(organization)
		.where(eq(organization.id, organizationId))
		.limit(1);

	if (!org) {
		return null;
	}

	const [orgMember] = await db
		.select({
			id: member.id,
			status: member.status,
		})
		.from(member)
		.where(
			and(eq(member.organizationId, organizationId), eq(member.userId, userId)),
		)
		.limit(1);

	if (orgMember) {
		if (orgMember.status === "suspended") {
			return {
				organization: org,
				isMember: true,
				memberId: orgMember.id,
				memberStatus: "suspended",
				roleIds: [],
				roleSlugs: [],
				permissions: new Set(),
				isOrganizationOwner: false,
				supportSessionId: null,
			};
		}

		const roleRows = await db
			.select({
				roleId: roles.id,
				slug: roles.slug,
			})
			.from(memberRoleAssignments)
			.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
			.where(
				and(
					eq(memberRoleAssignments.userId, userId),
					eq(memberRoleAssignments.scope, "organization"),
					eq(memberRoleAssignments.organizationId, organizationId),
					isNull(memberRoleAssignments.projectId),
					eq(roles.scope, "organization"),
				),
			);

		const permRows = await db
			.select({ key: permissions.key })
			.from(memberRoleAssignments)
			.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
			.innerJoin(rolePermissions, eq(roles.id, rolePermissions.roleId))
			.innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
			.where(
				and(
					eq(memberRoleAssignments.userId, userId),
					eq(memberRoleAssignments.scope, "organization"),
					eq(memberRoleAssignments.organizationId, organizationId),
					isNull(memberRoleAssignments.projectId),
					eq(roles.scope, "organization"),
					eq(permissions.scope, "organization"),
				),
			);

		const roleIds = [...new Set(roleRows.map((r) => r.roleId))];
		const roleSlugs = [...new Set(roleRows.map((r) => r.slug))];

		return {
			organization: org,
			isMember: true,
			memberId: orgMember.id,
			memberStatus: orgMember.status,
			roleIds,
			roleSlugs,
			permissions: new Set(
				permRows
					.map((p) => p.key)
					.filter((key) => isCatalogPermissionKey("organization", key)),
			),
			isOrganizationOwner: roleIds.includes(SYSTEM_ROLE_IDS.ORG_OWNER),
			supportSessionId: null,
		};
	}

	// Not a member: only explicit, unexpired audited support sessions grant read-only access
	const platformAuth = await getPlatformAuthorization(db, userId);
	if (!platformAuth.permissions.has("platform.support.access")) {
		return null;
	}

	const [activeSupport] = await db
		.select({ id: supportSessions.id })
		.from(supportSessions)
		.where(
			and(
				eq(supportSessions.platformUserId, userId),
				eq(supportSessions.organizationId, organizationId),
				eq(supportSessions.status, "active"),
				gt(supportSessions.expiresAt, new Date()),
			),
		)
		.limit(1);

	if (!activeSupport) {
		return null;
	}

	return {
		organization: org,
		isMember: false,
		memberId: null,
		memberStatus: null,
		roleIds: [],
		roleSlugs: ["platform_support_session"],
		permissions: new Set(SUPPORT_SESSION_ORG_PERMISSIONS),
		isOrganizationOwner: false,
		supportSessionId: activeSupport.id,
	};
}

export async function requireOrganizationPermission(
	db: Database,
	userId: string,
	organizationId: string,
	permissionKey: string,
	options: { allowMutatingOnArchived?: boolean; readOnly?: boolean } = {},
): Promise<OrganizationAuthorization> {
	await assertUserActive(db, userId);
	const auth = await getOrganizationAuthorization(db, userId, organizationId);

	if (!auth) {
		throw new ORPCError("FORBIDDEN", {
			message: "You do not have access to this organization.",
		});
	}

	if (auth.memberStatus === "suspended") {
		throw new ORPCError("FORBIDDEN", {
			message: "Your membership in this organization is suspended.",
		});
	}

	if (!options.readOnly && auth.supportSessionId && !auth.isMember) {
		throw new ORPCError("FORBIDDEN", {
			message: "Support sessions are read-only.",
		});
	}

	if (
		!options.readOnly &&
		!options.allowMutatingOnArchived &&
		auth.organization.status !== "active"
	) {
		throw new ORPCError("FORBIDDEN", {
			message: `Organization is ${auth.organization.status} and cannot be modified.`,
		});
	}

	if (!auth.permissions.has(permissionKey)) {
		throw new ORPCError("FORBIDDEN", {
			message: `Missing organization permission: ${permissionKey}`,
		});
	}

	return auth;
}

export async function getProjectAuthorization(
	db: Database,
	userId: string,
	organizationId: string,
	projectId: string,
): Promise<ProjectAuthorization | null> {
	const [project] = await db
		.select({
			id: projects.id,
			organizationId: projects.organizationId,
			name: projects.name,
			slug: projects.slug,
			description: projects.description,
			status: projects.status,
		})
		.from(projects)
		.where(
			and(
				eq(projects.id, projectId),
				eq(projects.organizationId, organizationId),
			),
		)
		.limit(1);

	if (!project) {
		return null;
	}

	const orgAuth = await getOrganizationAuthorization(
		db,
		userId,
		organizationId,
	);
	if (!orgAuth || orgAuth.memberStatus === "suspended") {
		return null;
	}

	if (orgAuth.supportSessionId && !orgAuth.isMember) {
		return {
			project,
			orgAuth,
			isProjectMember: false,
			projectMemberStatus: null,
			roleIds: [],
			roleSlugs: ["platform_support_session"],
			permissions: new Set(SUPPORT_SESSION_PROJECT_PERMISSIONS),
			supportSessionId: orgAuth.supportSessionId,
		};
	}

	const effectivePermissions = new Set<string>();

	// Explicit org-to-project inheritance for org-wide project permissions
	for (const orgPerm of orgAuth.permissions) {
		const inherited = ORG_TO_PROJECT_INHERITED_PERMISSIONS[orgPerm];
		if (inherited) {
			for (const p of inherited) {
				effectivePermissions.add(p);
			}
		}
	}

	const [projMember] = await db
		.select({
			id: projectMembers.id,
			status: projectMembers.status,
		})
		.from(projectMembers)
		.where(
			and(
				eq(projectMembers.projectId, projectId),
				eq(projectMembers.organizationId, organizationId),
				eq(projectMembers.userId, userId),
			),
		)
		.limit(1);

	const roleIds: string[] = [];
	const roleSlugs: string[] = [];

	if (projMember && projMember.status === "active") {
		const roleRows = await db
			.select({
				roleId: roles.id,
				slug: roles.slug,
			})
			.from(memberRoleAssignments)
			.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
			.where(
				and(
					eq(memberRoleAssignments.userId, userId),
					eq(memberRoleAssignments.scope, "project"),
					eq(memberRoleAssignments.organizationId, organizationId),
					eq(memberRoleAssignments.projectId, projectId),
					eq(roles.scope, "project"),
				),
			);

		const permRows = await db
			.select({ key: permissions.key })
			.from(memberRoleAssignments)
			.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
			.innerJoin(rolePermissions, eq(roles.id, rolePermissions.roleId))
			.innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
			.where(
				and(
					eq(memberRoleAssignments.userId, userId),
					eq(memberRoleAssignments.scope, "project"),
					eq(memberRoleAssignments.organizationId, organizationId),
					eq(memberRoleAssignments.projectId, projectId),
					eq(roles.scope, "project"),
					eq(permissions.scope, "project"),
				),
			);

		for (const r of roleRows) {
			if (!roleIds.includes(r.roleId)) roleIds.push(r.roleId);
			if (!roleSlugs.includes(r.slug)) roleSlugs.push(r.slug);
		}
		for (const p of permRows) {
			effectivePermissions.add(p.key);
		}
	}

	if (!projMember && effectivePermissions.size === 0) {
		return null;
	}

	return {
		project,
		orgAuth,
		isProjectMember: Boolean(projMember),
		projectMemberStatus: projMember?.status ?? null,
		roleIds,
		roleSlugs,
		permissions: effectivePermissions,
		supportSessionId: null,
	};
}

export async function requireProjectPermission(
	db: Database,
	userId: string,
	organizationId: string,
	projectId: string,
	permissionKey: string,
	options: { readOnly?: boolean } = {},
): Promise<ProjectAuthorization> {
	await assertUserActive(db, userId);
	const auth = await getProjectAuthorization(
		db,
		userId,
		organizationId,
		projectId,
	);

	if (!auth) {
		// Do not leak whether projectId exists in another organization
		throw new ORPCError("NOT_FOUND", {
			message: "Project not found or access denied.",
		});
	}

	if (auth.projectMemberStatus === "suspended" && auth.permissions.size === 0) {
		throw new ORPCError("FORBIDDEN", {
			message: "Your project membership is suspended.",
		});
	}

	if (!options.readOnly && auth.supportSessionId && !auth.orgAuth.isMember) {
		throw new ORPCError("FORBIDDEN", {
			message: "Support sessions are read-only.",
		});
	}

	if (!options.readOnly && auth.orgAuth.organization.status !== "active") {
		throw new ORPCError("FORBIDDEN", {
			message: `Organization is ${auth.orgAuth.organization.status}.`,
		});
	}

	if (!auth.permissions.has(permissionKey)) {
		throw new ORPCError("FORBIDDEN", {
			message: `Missing project permission: ${permissionKey}`,
		});
	}

	return auth;
}

export function assertCanGrantPermissions(
	actorPermissions: ReadonlySet<string>,
	requestedKeys: readonly string[],
	isTopOwner: boolean,
) {
	if (isTopOwner) return;
	const missing = requestedKeys.filter((k) => !actorPermissions.has(k));
	if (missing.length > 0) {
		throw new ORPCError("FORBIDDEN", {
			message: `Privilege escalation blocked: cannot grant permissions you do not hold (${missing.join(", ")}).`,
		});
	}
}

export async function assertNotLastOrganizationOwner(
	db: Pick<Database, "select">,
	organizationId: string,
	targetUserId: string,
) {
	const owners = await db
		.select({ userId: memberRoleAssignments.userId })
		.from(memberRoleAssignments)
		.innerJoin(
			member,
			and(
				eq(member.userId, memberRoleAssignments.userId),
				eq(member.organizationId, memberRoleAssignments.organizationId),
			),
		)
		.where(
			and(
				eq(memberRoleAssignments.organizationId, organizationId),
				eq(memberRoleAssignments.scope, "organization"),
				eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
				isNull(memberRoleAssignments.projectId),
				eq(member.status, "active"),
			),
		);

	const uniqueOwners = new Set(owners.map((o) => o.userId));
	if (uniqueOwners.has(targetUserId) && uniqueOwners.size <= 1) {
		throw new ORPCError("BAD_REQUEST", {
			message:
				"Cannot remove, suspend, or demote the last active organization owner. Transfer ownership first.",
		});
	}
}
