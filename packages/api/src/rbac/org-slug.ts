import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import type { Database } from "@paisaspend/db";
import { member, organization, session } from "@paisaspend/db/schema/auth";
import { memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { eq, like, or } from "drizzle-orm";

import { recordAuditLog } from "./audit";
import { SYSTEM_ROLE_IDS } from "./catalog";
import {
	MAX_ORG_SLUG_LENGTH,
	MIN_ORG_SLUG_LENGTH,
	ORG_SLUG_REGEX,
	slugifyOrgName,
} from "./org-policy";

export type SlugAvailabilityResult = {
	available: boolean;
	normalizedSlug: string;
	reason: "invalid" | "taken" | null;
	suggestedSlug: string;
};

/**
 * Checks whether an organization slug is valid and unused, and computes an
 * available fallback suggestion when the requested slug is already taken.
 */
export async function checkOrganizationSlugAvailability(
	db: Pick<Database, "select">,
	rawSlug: string,
	excludeOrganizationId?: string,
): Promise<SlugAvailabilityResult> {
	const trimmed = rawSlug.trim().toLowerCase();
	const isFormatValid =
		trimmed.length >= MIN_ORG_SLUG_LENGTH &&
		trimmed.length <= MAX_ORG_SLUG_LENGTH &&
		ORG_SLUG_REGEX.test(trimmed);

	const baseSlug = isFormatValid ? trimmed : slugifyOrgName(trimmed);

	const matches = await db
		.select({ id: organization.id, slug: organization.slug })
		.from(organization)
		.where(
			or(
				eq(organization.slug, baseSlug),
				like(organization.slug, `${baseSlug}-%`),
			),
		);

	const takenSlugs = new Set(
		matches
			.filter((row) => row.id !== excludeOrganizationId)
			.map((row) => row.slug),
	);

	const findNextAvailable = (seed: string) => {
		if (!takenSlugs.has(seed)) return seed;
		for (let suffix = 2; suffix < 1000; suffix++) {
			const suffixStr = `-${suffix}`;
			const truncatedBase = seed.slice(
				0,
				Math.max(1, MAX_ORG_SLUG_LENGTH - suffixStr.length),
			);
			const candidate = `${truncatedBase.replace(/-+$/g, "")}${suffixStr}`;
			if (!takenSlugs.has(candidate)) {
				return candidate;
			}
		}
		return `${seed.slice(0, 38)}-${crypto.randomUUID().slice(0, 8)}`;
	};

	const suggestedSlug = findNextAvailable(baseSlug);

	if (!isFormatValid) {
		return {
			available: false,
			normalizedSlug: trimmed,
			reason: "invalid",
			suggestedSlug,
		};
	}

	if (takenSlugs.has(trimmed)) {
		return {
			available: false,
			normalizedSlug: trimmed,
			reason: "taken",
			suggestedSlug,
		};
	}

	return {
		available: true,
		normalizedSlug: trimmed,
		reason: null,
		suggestedSlug: trimmed,
	};
}

export async function createOwnedOrganizationInTx(
	tx: Parameters<Parameters<Database["transaction"]>[0]>[0],
	params: {
		userId: string;
		sessionId?: string | null;
		name: string;
		slug: string;
		logo?: string | null;
		now?: Date;
		metadata?: Record<string, unknown>;
		requestMeta?: {
			ipAddress?: string | null;
			userAgent?: string | null;
		};
	},
) {
	const [existingSlug] = await tx
		.select({ id: organization.id })
		.from(organization)
		.where(eq(organization.slug, params.slug))
		.limit(1);

	if (existingSlug) {
		throw new ORPCError("BAD_REQUEST", {
			message: "An organization with this slug already exists.",
		});
	}

	const now = params.now ?? new Date();
	const orgId = crypto.randomUUID();

	const [org] = await tx
		.insert(organization)
		.values({
			id: orgId,
			name: params.name,
			slug: params.slug,
			logo: params.logo || null,
			status: "active",
			createdByUserId: params.userId,
			slugUpdatedAt: now,
		})
		.returning();

	if (!org) {
		throw new ORPCError("INTERNAL_SERVER_ERROR", {
			message: "Failed to create organization.",
		});
	}

	await tx.insert(member).values({
		id: crypto.randomUUID(),
		organizationId: orgId,
		userId: params.userId,
		role: "organization_owner",
		status: "active",
	});

	await tx.insert(memberRoleAssignments).values({
		id: crypto.randomUUID(),
		userId: params.userId,
		roleId: SYSTEM_ROLE_IDS.ORG_OWNER,
		scope: "organization",
		organizationId: orgId,
		projectId: null,
		assignedBy: params.userId,
	});

	if (params.sessionId) {
		await tx
			.update(session)
			.set({ activeOrganizationId: orgId })
			.where(eq(session.id, params.sessionId));
	}

	await recordAuditLog(tx, {
		actorUserId: params.userId,
		scope: "organization",
		organizationId: orgId,
		action: "organization.created",
		targetType: "organization",
		targetId: orgId,
		metadata: {
			name: params.name,
			slug: params.slug,
			...params.metadata,
		},
		ipAddress: params.requestMeta?.ipAddress,
		userAgent: params.requestMeta?.userAgent,
	});

	return org;
}
