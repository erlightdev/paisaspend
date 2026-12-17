import { describe, expect, it } from "bun:test";

import {
	buildDefaultOrgName,
	getSlugChangeAvailability,
	SLUG_CHANGE_COOLDOWN_DAYS,
	SLUG_CHANGE_COOLDOWN_MS,
	slugifyOrgName,
	splitFullName,
} from "../org-policy";

describe("org-policy", () => {
	it("builds default org name from first name", () => {
		expect(buildDefaultOrgName("  Alex ", " Doe  ")).toBe("Alex Workspace");
		expect(buildDefaultOrgName("Maya", "")).toBe("Maya Workspace");
		expect(buildDefaultOrgName("", "")).toBe("Personal Workspace");
	});

	it("slugifies org names into valid lowercase hyphenated slugs", () => {
		expect(slugifyOrgName("Alex Workspace")).toBe("alex-workspace");
		expect(slugifyOrgName("Alex Doe's Workspace")).toBe("alex-does-workspace");
		expect(slugifyOrgName("  PaisaSpend   HQ!! ")).toBe("paisaspend-hq");
		expect(slugifyOrgName("---")).toBe("workspace");
		expect(slugifyOrgName("a".repeat(80)).length).toBeLessThanOrEqual(48);
	});

	it("splits full names cleanly for onboarding pre-fill", () => {
		expect(splitFullName("Alex Doe")).toEqual({
			firstName: "Alex",
			lastName: "Doe",
		});
		expect(splitFullName("Alex Van Der Berg")).toEqual({
			firstName: "Alex",
			lastName: "Van Der Berg",
		});
		expect(splitFullName("Single")).toEqual({
			firstName: "Single",
			lastName: "",
		});
		expect(splitFullName("   ")).toEqual({ firstName: "", lastName: "" });
	});

	it("enforces the 14-day cooldown window for organization slug changes", () => {
		const createdAt = new Date("2026-01-01T00:00:00.000Z");

		// 3 days after creation -> locked for 11 days
		const after3Days = new Date("2026-01-04T00:00:00.000Z");
		const lockedResult = getSlugChangeAvailability({
			createdAt,
			slugUpdatedAt: null,
			now: after3Days,
		});
		expect(lockedResult.canChangeSlug).toBe(false);
		expect(lockedResult.remainingDays).toBe(SLUG_CHANGE_COOLDOWN_DAYS - 3);
		expect(lockedResult.nextAllowedAt.toISOString()).toBe(
			"2026-01-15T00:00:00.000Z",
		);

		// Exactly 14 days later -> unlocked
		const at14Days = new Date(createdAt.getTime() + SLUG_CHANGE_COOLDOWN_MS);
		const unlockedResult = getSlugChangeAvailability({
			createdAt,
			slugUpdatedAt: null,
			now: at14Days,
		});
		expect(unlockedResult.canChangeSlug).toBe(true);
		expect(unlockedResult.remainingDays).toBe(0);
		expect(unlockedResult.remainingMs).toBe(0);

		// Uses slugUpdatedAt when present instead of older createdAt
		const slugUpdatedAt = new Date("2026-02-01T12:00:00.000Z");
		const checkAfterUpdate = new Date("2026-02-10T12:00:00.000Z");
		const lockedAfterUpdate = getSlugChangeAvailability({
			createdAt,
			slugUpdatedAt,
			now: checkAfterUpdate,
		});
		expect(lockedAfterUpdate.canChangeSlug).toBe(false);
		expect(lockedAfterUpdate.remainingDays).toBe(5);
	});
});
