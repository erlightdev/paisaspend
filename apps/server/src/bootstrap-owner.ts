import crypto from "node:crypto";
import { recordAuditLog } from "@paisaspend/api/rbac/audit";
import { ensureRbacSeeded } from "@paisaspend/api/rbac/bootstrap";
import { SYSTEM_ROLE_IDS } from "@paisaspend/api/rbac/catalog";
import { user } from "@paisaspend/db/schema/auth";
import { memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { eq } from "drizzle-orm";

import { db } from "./services";

const emailArg = process.argv[2]?.trim().toLowerCase();
if (!emailArg) {
	console.error("Usage: bun run rbac:bootstrap <user-email>");
	process.exit(1);
}

await ensureRbacSeeded(db);

const [target] = await db
	.select({ id: user.id, email: user.email, name: user.name })
	.from(user)
	.where(eq(user.email, emailArg))
	.limit(1);

if (!target) {
	console.error(
		`No user found with email "${emailArg}". Sign up first, then re-run.`,
	);
	process.exit(1);
}

await db.transaction(async (tx) => {
	await tx
		.insert(memberRoleAssignments)
		.values({
			id: crypto.randomUUID(),
			userId: target.id,
			roleId: SYSTEM_ROLE_IDS.PLATFORM_OWNER,
			scope: "platform",
			organizationId: null,
			projectId: null,
			assignedBy: target.id,
		})
		.onConflictDoNothing();

	await tx
		.update(user)
		.set({ role: "platform_owner" })
		.where(eq(user.id, target.id));

	await recordAuditLog(tx, {
		actorUserId: target.id,
		scope: "platform",
		action: "platform.owner.bootstrapped_cli",
		targetType: "user",
		targetId: target.id,
		metadata: { email: target.email },
	});
});

console.log(`Granted platform_owner to ${target.name} <${target.email}>.`);
process.exit(0);
