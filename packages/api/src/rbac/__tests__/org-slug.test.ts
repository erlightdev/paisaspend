import { describe, expect, it } from "bun:test";

import { isReservedOrgSlug } from "../org-policy";
import {
	checkOrganizationSlugAvailability,
	isUniqueViolation,
	ORGANIZATION_SLUG_UNIQUE_CONSTRAINT,
} from "../org-slug";

/** Minimal stand-in for Drizzle's select chain that returns fixed rows. */
function fakeDb(rows: Array<{ id: string; slug: string }>) {
	const chain = {
		from: () => chain,
		where: async () => rows,
	};
	return { select: () => chain } as unknown as Parameters<
		typeof checkOrganizationSlugAvailability
	>[0];
}

describe("org slug availability", () => {
	it("reports a free slug as available", async () => {
		const result = await checkOrganizationSlugAvailability(
			fakeDb([]),
			"alex-workspace",
		);
		expect(result).toEqual({
			available: true,
			normalizedSlug: "alex-workspace",
			reason: null,
			suggestedSlug: "alex-workspace",
		});
	});

	it("reports a taken slug and suggests the next free suffix", async () => {
		const result = await checkOrganizationSlugAvailability(
			fakeDb([
				{ id: "a", slug: "alex-workspace" },
				{ id: "b", slug: "alex-workspace-2" },
			]),
			"alex-workspace",
		);
		expect(result.available).toBe(false);
		expect(result.reason).toBe("taken");
		expect(result.suggestedSlug).toBe("alex-workspace-3");
	});

	it("ignores the organization being edited", async () => {
		const result = await checkOrganizationSlugAvailability(
			fakeDb([{ id: "mine", slug: "alex-workspace" }]),
			"alex-workspace",
			"mine",
		);
		expect(result.available).toBe(true);
	});

	it("rejects reserved slugs and suggests a usable one", async () => {
		expect(isReservedOrgSlug(" Admin ")).toBe(true);
		const result = await checkOrganizationSlugAvailability(fakeDb([]), "admin");
		expect(result.available).toBe(false);
		expect(result.reason).toBe("reserved");
		expect(result.suggestedSlug).toBe("admin-2");
	});
});

describe("isUniqueViolation", () => {
	it("finds a wrapped Postgres unique violation on the slug constraint", () => {
		const wrapped = {
			message: "Failed query",
			cause: { code: "23505", constraint: ORGANIZATION_SLUG_UNIQUE_CONSTRAINT },
		};
		expect(
			isUniqueViolation(wrapped, ORGANIZATION_SLUG_UNIQUE_CONSTRAINT),
		).toBe(true);
		expect(isUniqueViolation(wrapped, "other_key")).toBe(false);
		expect(isUniqueViolation(new Error("boom"))).toBe(false);
	});
});
