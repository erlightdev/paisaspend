import { describe, expect, test } from "bun:test";
import { describeDevice } from "./device";

describe("session device labels", () => {
	test("identifies browsers on iOS without mistaking them for Safari", () => {
		const ios =
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15";
		expect(describeDevice(`${ios} CriOS/120.0 Mobile Safari/604.1`)).toBe(
			"Chrome on iOS",
		);
		expect(describeDevice(`${ios} FxiOS/120.0 Mobile Safari/604.1`)).toBe(
			"Firefox on iOS",
		);
		expect(describeDevice(`${ios} EdgiOS/120.0 Mobile Safari/604.1`)).toBe(
			"Edge on iOS",
		);
		expect(describeDevice(`${ios} Version/17.0 Mobile Safari/604.1`)).toBe(
			"Safari on iOS",
		);
	});

	test("handles missing and native app user agents", () => {
		expect(describeDevice(null)).toBe("Unknown device");
		expect(describeDevice("okhttp/4.0")).toBe("PaisaSpend app");
	});
});
