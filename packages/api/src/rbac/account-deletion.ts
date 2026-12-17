import type { Database } from "@paisaspend/db";
import { member, organization } from "@paisaspend/db/schema/auth";
import { memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { and, eq, inArray, ne } from "drizzle-orm";

import { SYSTEM_ROLE_IDS } from "./catalog";

export type AccountDeletionBlockers = {
	/** Organizations this user is the only active owner of. */
	soleOwnedOrganizations: Array<{ id: string; name: string }>;
	/** Deleting would leave the platform without an owner. */
	isLastPlatformOwner: boolean;
};

/**
 * What must happen before a user can be deleted, whoever deletes them: an
 * organization can't be left without an owner, and the platform can't be
 * left without a Platform Owner.
 */
export async function getAccountDeletionBlockers(
	db: Database,
	userId: string,
): Promise<AccountDeletionBlockers> {
	const owned = await db
		.selectDistinct({
			id: organization.id,
			name: organization.name,
		})
		.from(memberRoleAssignments)
		.innerJoin(
			organization,
			eq(memberRoleAssignments.organizationId, organization.id),
		)
		.where(
			and(
				eq(memberRoleAssignments.userId, userId),
				eq(memberRoleAssignments.scope, "organization"),
				eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
			),
		);

	let soleOwnedOrganizations = owned;
	if (owned.length > 0) {
		const otherOwners = await db
			.selectDistinct({ organizationId: memberRoleAssignments.organizationId })
			.from(memberRoleAssignments)
			.innerJoin(
				member,
				and(
					eq(member.organizationId, memberRoleAssignments.organizationId),
					eq(member.userId, memberRoleAssignments.userId),
				),
			)
			.where(
				and(
					inArray(
						memberRoleAssignments.organizationId,
						owned.map((o) => o.id),
					),
					eq(memberRoleAssignments.scope, "organization"),
					eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.ORG_OWNER),
					eq(member.status, "active"),
					ne(memberRoleAssignments.userId, userId),
				),
			);
		const covered = new Set(otherOwners.map((o) => o.organizationId));
		soleOwnedOrganizations = owned.filter((o) => !covered.has(o.id));
	}

	const platformOwners = await db
		.selectDistinct({ userId: memberRoleAssignments.userId })
		.from(memberRoleAssignments)
		.where(
			and(
				eq(memberRoleAssignments.scope, "platform"),
				eq(memberRoleAssignments.roleId, SYSTEM_ROLE_IDS.PLATFORM_OWNER),
			),
		);
	const isLastPlatformOwner =
		platformOwners.length === 1 && platformOwners[0]?.userId === userId;

	return { soleOwnedOrganizations, isLastPlatformOwner };
}

/** One sentence explaining the first blocker, or null when deletion may go ahead. */
export function describeDeletionBlocker(
	blockers: AccountDeletionBlockers,
): string | null {
	if (blockers.isLastPlatformOwner) {
		return "You are the only Platform Owner. Make someone else a Platform Owner first.";
	}
	const [first, ...rest] = blockers.soleOwnedOrganizations;
	if (first) {
		const more = rest.length > 0 ? ` and ${rest.length} more` : "";
		return `Transfer ownership of “${first.name}”${more} or delete it first.`;
	}
	return null;
}
