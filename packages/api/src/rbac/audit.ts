import crypto from "node:crypto";
import type { Database } from "@paisaspend/db";
import { auditLogs, type RbacScope } from "@paisaspend/db/schema/rbac";

export type AuditDb = Pick<Database, "insert">;

export type AuditLogInput = {
	actorUserId?: string | null;
	scope: RbacScope;
	organizationId?: string | null;
	projectId?: string | null;
	supportSessionId?: string | null;
	action: string;
	targetType: string;
	targetId?: string | null;
	metadata?: Record<string, unknown>;
	ipAddress?: string | null;
	userAgent?: string | null;
};

export async function recordAuditLog(db: AuditDb, entry: AuditLogInput) {
	await db.insert(auditLogs).values({
		id: crypto.randomUUID(),
		actorUserId: entry.actorUserId ?? null,
		scope: entry.scope,
		organizationId: entry.organizationId ?? null,
		projectId: entry.projectId ?? null,
		supportSessionId: entry.supportSessionId ?? null,
		action: entry.action,
		targetType: entry.targetType,
		targetId: entry.targetId ?? null,
		metadata: entry.metadata ?? null,
		ipAddress: entry.ipAddress ?? null,
		userAgent: entry.userAgent ?? null,
	});
}
