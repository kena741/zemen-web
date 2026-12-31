import { describe, expect, it } from "vitest";
import { blogPostingJsonLd, breadcrumbJsonLd, serializeJsonLd } from "@/components/marketing/seo-json-ld";

const post = {
	slug: "sample",
	excerpt: null,
	coverImage: null,
	authorName: null,
	publishedAt: null,
	updatedAt: "2026-12-18T00:00:00Z",
};

describe("structured data", () => {
	it("uses the article language for English and Amharic titles", () => {
		expect(blogPostingJsonLd({ ...post, title: "Hiring a housemaid" }).inLanguage).toBe("en");
		expect(blogPostingJsonLd({ ...post, title: "የቤት ሰራተኛ" }).inLanguage).toBe("am");
	});
	it("escapes script-breaking text and builds distinct breadcrumb URLs", () => {
		expect(serializeJsonLd({ title: "</script>" })).not.toContain("</script>");
		const crumbs = breadcrumbJsonLd([{ name: "Home", path: "/home" }, { name: "Addis Ababa", path: "/locations/addis-ababa" }]);
		const items = crumbs.itemListElement as { item: string }[];
		expect(items[0].item).not.toBe(items[1].item);
	});
});
