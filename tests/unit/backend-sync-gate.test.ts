import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(process.cwd(), "services");

const mustHaveBackendBranch = [
	"customer/reviewsApi.ts",
	"customer/offersApi.ts",
	"customer/customerServicesApi.ts",
	"customer/recurringBookingsApi.ts",
	"provider/documentsApi.ts",
	"provider/profileApi.ts",
	"bank/bankApi.ts",
	"config/contactApi.ts",
	"config/policyApi.ts",
	"config/recurringSettingsApi.ts",
];

const mustCallApiFetch = mustHaveBackendBranch.filter(
	(rel) => rel !== "customer/recurringBookingsApi.ts",
);

describe("backend sync gate", () => {
	it("customer/provider modules branch on isBackendMode", () => {
		for (const rel of mustHaveBackendBranch) {
			const src = readFileSync(join(root, rel), "utf8");
			expect(src, rel).toMatch(/isBackendMode\s*\(/);
		}
		for (const rel of mustCallApiFetch) {
			const src = readFileSync(join(root, rel), "utf8");
			expect(src, rel).toMatch(/apiFetch/);
		}
	});

	it("bank methods use providers/me/payment-methods", () => {
		const src = readFileSync(join(root, "bank/bankApi.ts"), "utf8");
		expect(src).toMatch(/\/providers\/me\/payment-methods/);
		expect(src).not.toMatch(/apiFetch\([^)]*\/wallet\/payment-methods/);
	});

	it("provider profile update uses PUT", () => {
		const src = readFileSync(join(root, "provider/profileApi.ts"), "utf8");
		expect(src).toMatch(/method:\s*"PUT"/);
		expect(src).not.toMatch(/method:\s*"PATCH"/);
	});
});
