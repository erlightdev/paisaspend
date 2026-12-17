import { ORPCError } from "@orpc/server";
import type { Database } from "@paisaspend/db";
import { invitation, member, organization } from "@paisaspend/db/schema/auth";
import { and, count, eq, gt, ne, sql } from "drizzle-orm";

type DbOrTx = Pick<Database, "select">;

export type SeatUsage = {
	/** Seats the organization may fill. */
	limit: number;
	/** Members, active or suspended. */
	members: number;
	/** Unexpired pending invitations; each holds a seat until answered. */
	pending: number;
	used: number;
	available: number;
};

/**
 * Counts seats for an organization. A pending invitation to `exceptEmail`
 * is left out, for when a new invitation is about to replace it.
 */
export async function getSeatUsage(
	db: DbOrTx,
	organizationId: string,
	options: { exceptEmail?: string } = {},
): Promise<SeatUsage> {
	const [org] = await db
		.select({ seatLimit: organization.seatLimit })
		.from(organization)
		.where(eq(organization.id, organizationId))
		.limit(1);

	const [memberCount] = await db
		.select({ value: count() })
		.from(member)
		.where(eq(member.organizationId, organizationId));

	const pendingFilters = [
		eq(invitation.organizationId, organizationId),
		eq(invitation.status, "pending"),
		gt(invitation.expiresAt, new Date()),
	];
	if (options.exceptEmail) {
		pendingFilters.push(
			ne(sql`lower(${invitation.email})`, options.exceptEmail.toLowerCase()),
		);
	}
	const [pendingCount] = await db
		.select({ value: count() })
		.from(invitation)
		.where(and(...pendingFilters));

	const limit = org?.seatLimit ?? 0;
	const members = memberCount?.value ?? 0;
	const pending = pendingCount?.value ?? 0;
	const used = members + pending;
	return {
		limit,
		members,
		pending,
		used,
		available: Math.max(0, limit - used),
	};
}

export async function assertSeatAvailable(
	db: DbOrTx,
	organizationId: string,
	options: { exceptEmail?: string } = {},
): Promise<SeatUsage> {
	const usage = await getSeatUsage(db, organizationId, options);
	if (usage.available <= 0) {
		throw new ORPCError("BAD_REQUEST", {
			message: `All ${usage.limit} seats are in use. Remove a member or revoke an invitation first.`,
		});
	}
	return usage;
}
