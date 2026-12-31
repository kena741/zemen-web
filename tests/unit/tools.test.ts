import { describe, expect, it } from "vitest";

import { calculate } from "@/lib/tools/calculate";
import { getTool, TOOLS, toolsForService } from "@/lib/tools/content";
import { buildPriceIndex, quantile } from "@/lib/tools/price-index";
import { isTestListing, publicDescription } from "@/services/catalog/publicCatalog";

const line = (lines: ReturnType<typeof calculate>, key: string) => lines.find((item) => item.key === key)!;

describe("calculators", () => {
	it("gives the same monthly pay for equal monthly, daily and hourly rates", () => {
		const schedule = { days: 6, hours: 8 };
		expect(line(calculate("salary", { basis: "month", rate: 12000, ...schedule }), "perDay").low).toBeCloseTo(461.54, 2);
		expect(line(calculate("salary", { basis: "day", rate: 12000 / 26, ...schedule }), "monthlyPay").low).toBeCloseTo(12000);
		expect(line(calculate("salary", { basis: "hour", rate: 12000 / 208, ...schedule }), "monthlyPay").low).toBeCloseTo(12000);
	});
	it("adds extras monthly and the bonus on pay only", () => {
		const lines = calculate("salary", { basis: "month", rate: 10000, days: 6, hours: 8, transport: 1000, meals: 500, bonus: 1 });
		expect(line(lines, "monthlyTotal").low).toBe(11500);
		expect(line(lines, "yearlyTotal").low).toBe(11500 * 12 + 10000);
	});
	it("prefers the visitor's quote over published prices", () => {
		expect(line(calculate("cleaning", { type: "deep", quote: 0, visits: 2 }), "monthlyTotal").low).toBe(12000);
		expect(line(calculate("cleaning", { type: "deep", quote: 4000, visits: 2 }), "monthlyTotal").low).toBe(8000);
		expect(line(calculate("sofa", { pieces: 2, quote: 0, extra: 500 }), "jobTotal")).toMatchObject({ low: 7500, high: 9500 });
		expect(line(calculate("sofa", { pieces: 2, quote: 3000 }), "jobTotal")).not.toHaveProperty("high");
	});
	it("prices carpets by area and applies a minimum charge", () => {
		expect(line(calculate("carpet", { length: 3, width: 4, count: 1 }), "jobTotal")).toMatchObject({ low: 1800, high: 2400 });
		expect(line(calculate("carpet", { length: 1, width: 1, count: 1, minimum: 500 }), "jobTotal")).toMatchObject({ low: 500, high: 500 });
		expect(line(calculate("carpet", { length: 0, width: 4, count: 1, minimum: 500 }), "jobTotal").low).toBe(0);
	});
	it("survives empty and negative input", () => {
		for (const tool of TOOLS) {
			if (!tool.calculator) continue;
			for (const result of calculate(tool.calculator, { rate: -5, visitCost: "" })) {
				expect(Number.isFinite(result.low)).toBe(true);
				expect(result.low).toBeGreaterThanOrEqual(0);
			}
		}
	});
});

describe("tool content", () => {
	it("keeps the English and Amharic versions in step", () => {
		for (const tool of TOOLS) {
			expect(tool.am.fields?.map((field) => [field.id, field.value])).toEqual(tool.en.fields?.map((field) => [field.id, field.value]));
			expect(tool.am.checklist?.map((section) => section.items.length)).toEqual(tool.en.checklist?.map((section) => section.items.length));
			expect(Boolean(tool.calculator)).toBe(Boolean(tool.en.fields));
		}
	});
	it("only links to tools that exist", () => {
		for (const tool of TOOLS) for (const slug of tool.related) expect(getTool(slug), slug).not.toBeNull();
		expect(toolsForService("/services/domestic-help/housemaid")).toHaveLength(3);
	});
	it("fits search snippets", () => {
		for (const tool of TOOLS) {
			expect(tool.en.title.length, tool.slug).toBeLessThanOrEqual(60);
			expect(tool.en.description.length, tool.slug).toBeLessThanOrEqual(165);
		}
	});
});

describe("price index", () => {
	const rows = (count: number, providers: number, interval: string | null = null) =>
		Array.from({ length: count }, (_, i) => ({ subCategoryId: "a", providerId: `p${i % providers}`, price: (i + 1) * 100, interval }));

	it("suppresses groups with fewer than five providers, however many listings", () => {
		expect(buildPriceIndex(rows(40, 4))).toEqual([]);
		expect(buildPriceIndex(rows(5, 5))[0]).toMatchObject({ listings: 5, providers: 5, median: 300, lowerQuartile: 200, upperQuartile: 400 });
	});
	it("never mixes monthly and one-off prices", () => {
		expect(buildPriceIndex([...rows(4, 4), ...rows(4, 4, "MONTH")])).toEqual([]);
	});
	it("interpolates quantiles", () => {
		expect(quantile([100, 200], 0.5)).toBe(150);
	});
});

describe("public listings", () => {
	it("hides test rows but keeps real services that mention testing", () => {
		for (const name of ["Maid - test", "Chef - test", "Cleaning service -test", "CCTV installation- test", "Testing Catering service"]) {
			expect(isTestListing(name), name).toBe(true);
		}
		for (const name of ["Electrical testing", "Latest decor", "Socket test and repair", null]) {
			expect(isTestListing(name), String(name)).toBe(false);
		}
	});
	it("drops the internal admin note only", () => {
		expect(publicDescription("[Admin unpaid] added by admin without provider paying — I am a nanny — with care")).toBe("I am a nanny — with care");
		expect(publicDescription("I am a nanny — with care")).toBe("I am a nanny — with care");
	});
});
