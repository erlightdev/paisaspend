import crypto from "node:crypto";
import type { Database } from "@paisaspend/db";
import { member, user } from "@paisaspend/db/schema/auth";
import {
	memberRoleAssignments,
	permissions,
	rolePermissions,
	roles,
} from "@paisaspend/db/schema/rbac";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { recordAuditLog } from "./audit";
import { PERMISSION_CATALOG, SYSTEM_ROLE_IDS, SYSTEM_ROLES } from "./catalog";

const seededDatabases = new WeakMap<object, Promise<void>>();

export function ensureRbacSeeded(db: Database): Promise<void> {
	const existing = seededDatabases.get(db);
	if (existing) {
		return existing;
	}

	const promise = seedRbac(db).catch((err) => {
		seededDatabases.delete(db);
		throw err;
	});
	seededDatabases.set(db, promise);
	return promise;
}

export async function seedRbac(db: Database): Promise<void> {
	await db.transaction(async (tx) => {
		for (const perm of PERMISSION_CATALOG) {
			await tx
				.insert(permissions)
				.values({
					id: perm.id,
					scope: perm.scope,
					key: perm.key,
					module: perm.module,
					action: perm.action,
					description: perm.description,
				})
				.onConflictDoUpdate({
					target: permissions.id,
					set: {
						module: perm.module,
						action: perm.action,
						description: perm.description,
					},
				});
		}

		for (const roleDef of SYSTEM_ROLES) {
			await tx
				.insert(roles)
				.values({
					id: roleDef.id,
					scope: roleDef.scope,
					organizationId: null,
					projectId: null,
					name: roleDef.name,
					slug: roleDef.slug,
					description: roleDef.description,
					isSystem: true,
				})
				.onConflictDoUpdate({
					target: roles.id,
					set: {
						name: roleDef.name,
						description: roleDef.description,
						isSystem: true,
					},
				});

			const desiredPermissionIds = roleDef.permissionKeys.map(
				(key) => `${roleDef.scope}:${key}`,
			);

			const existingLinks = await tx
				.select({
					id: rolePermissions.id,
					permissionId: rolePermissions.permissionId,
				})
				.from(rolePermissions)
				.where(eq(rolePermissions.roleId, roleDef.id));

			const existingSet = new Set(existingLinks.map((l) => l.permissionId));
			const desiredSet = new Set(desiredPermissionIds);

			const staleIds = existingLinks
				.filter((l) => !desiredSet.has(l.permissionId))
				.map((l) => l.id);
			if (staleIds.length > 0) {
				await tx
					.delete(rolePermissions)
					.where(inArray(rolePermissions.id, staleIds));
			}

			for (const permissionId of desiredPermissionIds) {
				if (!existingSet.has(permissionId)) {
					await tx
						.insert(rolePermissions)
						.values({
							id: `${roleDef.id}::${permissionId}`,
							roleId: roleDef.id,
							permissionId,
						})
						.onConflictDoNothing();
				}
			}
		}
	});
}

export async function syncPlatformOwnerIfConfigured(
	db: Database,
	actor: { id: string; email: string; role?: string | null },
	platformOwnerEmail?: string | null,
): Promise<void> {
	if (!platformOwnerEmail) return;
	const targetEmail = platformOwnerEmail.trim().toLowerCase();
	if (!targetEmail || actor.email.trim().toLowerCase() !== targetEmail) {
		return;
	}

	const existing = await db
		.select({ id: memberRoleAssignments.id })
		.from(memberRoleAssignments)
		.where(
			and(
				eq(memberRoleAssignments.userId, actor.id),
				eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.PLATFORM_OWNER),
				eq(memberRoleAssignments.scope, "platform"),
				isNull(memberRoleAssignments.organizationId),
				isNull(memberRoleAssignments.projectId),
			),
		)
		.limit(1);

	if (existing.length > 0) return;

	await db.transaction(async (tx) => {
		await tx
			.insert(memberRoleAssignments)
			.values({
				id: crypto.randomUUID(),
				userId: actor.id,
				roleId: SYSTEM_ROLE_IDS.PLATFORM_OWNER,
				scope: "platform",
				organizationId: null,
				projectId: null,
				assignedBy: actor.id,
			})
			.onConflictDoNothing();

		await tx
			.update(user)
			.set({ role: "platform_owner" })
			.where(eq(user.id, actor.id));

		await recordAuditLog(tx, {
			actorUserId: actor.id,
			scope: "platform",
			action: "platform.owner.bootstrapped",
			targetType: "user",
			targetId: actor.id,
			metadata: { email: actor.email },
		});
	});
}

type DbLike = Pick<Database, "select" | "update">;

export async function syncMemberRoleSummary(
	db: DbLike,
	userId: string,
	organizationId: string,
): Promise<string> {
	const rows = await db
		.select({ slug: roles.slug })
		.from(memberRoleAssignments)
		.innerJoin(roles, eq(memberRoleAssignments.roleId, roles.id))
		.where(
			and(
				eq(memberRoleAssignments.userId, userId),
				eq(memberRoleAssignments.scope, "organization"),
				eq(memberRoleAssignments.organizationId, organizationId),
				isNull(memberRoleAssignments.projectId),
			),
		);

	const summary =
		rows.length > 0 ? rows.map((r) => r.slug).join(",") : "organization_member";

	await db
		.update(member)
		.set({ role: summary })
		.where(
			and(eq(member.userId, userId), eq(member.organizationId, organizationId)),
		);

	return summary;
}
