import crypto from "node:crypto";
import { ORPCError } from "@orpc/server";
import type { Database } from "@paisaspend/db";
import { member, organization, session } from "@paisaspend/db/schema/auth";
import { memberRoleAssignments } from "@paisaspend/db/schema/rbac";
import { eq, like, or } from "drizzle-orm";

import { recordAuditLog } from "./audit";
import { SYSTEM_ROLE_IDS } from "./catalog";
import {
	isReservedOrgSlug,
	MAX_ORG_SLUG_LENGTH,
	MIN_ORG_SLUG_LENGTH,
	ORG_SLUG_REGEX,
	slugifyOrgName,
} from "./org-policy";

export type SlugAvailabilityResult = {
	available: boolean;
	normalizedSlug: string;
	reason: "invalid" | "reserved" | "taken" | null;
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
	const isUnavailable = (candidate: string) =>
		takenSlugs.has(candidate) || isReservedOrgSlug(candidate);

	const findNextAvailable = (seed: string) => {
		if (!isUnavailable(seed)) return seed;
		for (let suffix = 2; suffix < 1000; suffix++) {
			const suffixStr = `-${suffix}`;
			const truncatedBase = seed.slice(
				0,
				Math.max(1, MAX_ORG_SLUG_LENGTH - suffixStr.length),
			);
			const candidate = `${truncatedBase.replace(/-+$/g, "")}${suffixStr}`;
			if (!isUnavailable(candidate)) {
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

	if (isReservedOrgSlug(trimmed)) {
		return {
			available: false,
			normalizedSlug: trimmed,
			reason: "reserved",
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

export const SLUG_TAKEN_MESSAGE =
	"That workspace URL was just taken. Pick another one.";
export const SLUG_RESERVED_MESSAGE =
	"That workspace URL is reserved. Pick another one.";

/**
 * Throws a CONFLICT error when the slug is reserved or held by another
 * organization. The unique index is the final guard against races; this
 * check gives a readable error in the common case.
 */
export async function assertOrganizationSlugUsable(
	db: Pick<Database, "select">,
	slug: string,
	excludeOrganizationId?: string,
) {
	if (isReservedOrgSlug(slug)) {
		throw new ORPCError("CONFLICT", {
			message: SLUG_RESERVED_MESSAGE,
			data: { reason: "reserved" },
		});
	}
	const [existing] = await db
		.select({ id: organization.id })
		.from(organization)
		.where(eq(organization.slug, slug))
		.limit(1);
	if (existing && existing.id !== excludeOrganizationId) {
		throw new ORPCError("CONFLICT", {
			message: SLUG_TAKEN_MESSAGE,
			data: { reason: "taken" },
		});
	}
}

/** True when a Postgres error (possibly wrapped by Drizzle) is a unique violation. */
export function isUniqueViolation(
	error: unknown,
	constraint?: string,
): boolean {
	let current: unknown = error;
	for (let depth = 0; current && depth < 5; depth++) {
		const pgError = current as { code?: string; constraint?: string };
		if (pgError.code === "23505") {
			return constraint ? pgError.constraint === constraint : true;
		}
		current = (current as { cause?: unknown }).cause;
	}
	return false;
}

export const ORGANIZATION_SLUG_UNIQUE_CONSTRAINT = "organization_slug_key";

/** Maps a slug unique-index violation raised by a concurrent insert/update to CONFLICT. */
export function rethrowSlugConflict(error: unknown): never {
	if (isUniqueViolation(error, ORGANIZATION_SLUG_UNIQUE_CONSTRAINT)) {
		throw new ORPCError("CONFLICT", {
			message: SLUG_TAKEN_MESSAGE,
			data: { reason: "taken" },
		});
	}
	throw error;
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
	await assertOrganizationSlugUsable(tx, params.slug);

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
		.returning()
		.catch(rethrowSlugConflict);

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
