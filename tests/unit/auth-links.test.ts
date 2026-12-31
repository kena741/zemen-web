import { describe, expect, it } from "vitest";

import { authHref, modeForNextPath, safeNextPath } from "@/lib/auth-links";

describe("auth links", () => {
	it("keeps in-app return paths and rejects anything that leaves the site", () => {
		expect(safeNextPath("/service/book/1?a=b")).toBe("/service/book/1?a=b");
		for (const bad of [null, "", "/", "//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com"]) {
			expect(safeNextPath(bad)).toBeNull();
		}
	});

	it("infers the account type from the return path", () => {
		expect(modeForNextPath("/service/book/1")).toBe("service");
		expect(modeForNextPath("/provider/bookings")).toBe("provider");
		expect(modeForNextPath("/services/cleaning")).toBeNull();
	});

	it("carries mode and return path between sign in and sign up", () => {
		expect(authHref("/signup", { mode: "service", next: "/service/book/1" })).toBe(
			"/signup?mode=service&next=%2Fservice%2Fbook%2F1",
		);
		expect(authHref("/login", { next: "//evil.com" })).toBe("/login");
	});
});
