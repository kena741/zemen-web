import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/blog/publicBlog", () => ({
	fetchPublishedBlogSlugs: async () => [{ slug: "post", updatedAt: "2026-12-01" }],
}));
vi.mock("@/services/catalog/publicCatalog", () => ({
	fetchPublicCategories: async () => [{ id: "c", slug: "domestic-help" }],
	fetchPublicListingDates: async () => ({ latest: null, byCategoryId: new Map(), bySubCategoryId: new Map() }),
	fetchAllPublicSubCategories: async () => [],
}));

import sitemap from "@/app/sitemap";
import { isPublicSeoPath } from "@/lib/public-routes";

describe("public routes", () => {
	it("server-renders every page in the sitemap", async () => {
		const paths = (await sitemap()).map((item) => new URL(item.url).pathname);
		expect(paths).toContain("/compare/etalem-alternative");
		expect(paths).toContain("/am/tools/housemaid-salary-calculator");
		expect(paths.filter((path) => !isPublicSeoPath(path))).toEqual([]);
	});
	it("keeps app routes behind the gate", () => {
		for (const path of ["/", "/service", "/service/bookings", "/provider", "/amount", null]) {
			expect(isPublicSeoPath(path)).toBe(false);
		}
	});
});
