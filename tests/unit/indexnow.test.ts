import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	getIndexNowMode,
	normalizeIndexNowUrl,
	resetIndexNowMemory,
	submitToIndexNow,
} from "@/lib/indexnow";
import {
	urlsForDatabaseChange,
	type CatalogLookups,
	type ChangeUrls,
} from "@/lib/indexnow-changes";

const paths = (change: ChangeUrls) =>
	change.urls.map((input) => (typeof input === "string" ? input : input.url));

const KEY = "0123456789abcdef0123456789abcdef";

function mockFetch(status = 200) {
	return vi.fn<typeof fetch>(async () => new Response("", { status }));
}

function body(fetchMock: ReturnType<typeof mockFetch>, call = 0) {
	return JSON.parse(String(fetchMock.mock.calls[call][1]?.body));
}

beforeEach(() => {
	resetIndexNowMemory();
	vi.stubEnv("INDEXNOW_KEY", KEY);
	vi.stubEnv("NODE_ENV", "production");
	vi.stubEnv("INDEXNOW_DRY_RUN", "");
	vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
	vi.spyOn(console, "info").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
	vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe("normalizeIndexNowUrl", () => {
	it("keeps public pages on the canonical origin", () => {
		expect(normalizeIndexNowUrl("/blog/post")).toEqual({ url: "https://zemenservice.com/blog/post" });
		expect(normalizeIndexNowUrl("https://www.zemenservice.com/services/maintenance/")).toEqual({
			url: "https://zemenservice.com/services/maintenance",
		});
	});

	it("rejects private, foreign and non-canonical URLs", () => {
		for (const url of [
			"/provider/home",
			"/service/booking",
			"/pay/telebirr",
			"/login",
			"/api/indexnow",
			"/",
			"/home?ref=x",
			"https://example.com/home",
		]) {
			expect(normalizeIndexNowUrl(url)).toHaveProperty("error");
		}
	});
});

describe("getIndexNowMode", () => {
	it("is off without a valid key and never live outside production", () => {
		vi.stubEnv("INDEXNOW_KEY", "short");
		expect(getIndexNowMode()).toBe("disabled");
		vi.stubEnv("INDEXNOW_KEY", KEY);
		vi.stubEnv("NODE_ENV", "development");
		expect(getIndexNowMode()).toBe("dry-run");
		vi.stubEnv("NODE_ENV", "production");
		vi.stubEnv("INDEXNOW_DRY_RUN", "1");
		expect(getIndexNowMode()).toBe("dry-run");
		vi.stubEnv("INDEXNOW_DRY_RUN", "");
		expect(getIndexNowMode()).toBe("live");
	});
});

describe("submitToIndexNow", () => {
	it("posts deduped public URLs with host, key and keyLocation", async () => {
		const fetchMock = mockFetch(200);
		const result = await submitToIndexNow(
			["/blog/a", "https://zemenservice.com/blog/a", "/provider/x", "/about"],
			{ fetchImpl: fetchMock as unknown as typeof fetch },
		);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0][0]).toBe("https://api.indexnow.org/indexnow");
		expect(body(fetchMock)).toEqual({
			host: "zemenservice.com",
			key: KEY,
			keyLocation: `https://zemenservice.com/${KEY}.txt`,
			urlList: ["https://zemenservice.com/blog/a", "https://zemenservice.com/about"],
		});
		expect(result.ok).toBe(true);
		expect(result.skipped.map((s) => s.reason)).toEqual(["duplicate", "not a public page"]);
	});

	it("skips URLs already submitted with the same last-modified date", async () => {
		const fetchMock = mockFetch(202);
		const page = { url: "/blog/a", lastModified: "2026-12-01T10:00:00Z" };
		await submitToIndexNow([page], { fetchImpl: fetchMock as unknown as typeof fetch });
		const again = await submitToIndexNow([page], { fetchImpl: fetchMock as unknown as typeof fetch });
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(again.skipped[0].reason).toMatch(/unchanged/);
		await submitToIndexNow([{ ...page, lastModified: "2026-12-02T10:00:00Z" }], {
			fetchImpl: fetchMock as unknown as typeof fetch,
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("splits more than 10,000 URLs into batches", async () => {
		const fetchMock = mockFetch(200);
		const urls = Array.from({ length: 10_001 }, (_, i) => `/blog/post-${i}`);
		const result = await submitToIndexNow(urls, { fetchImpl: fetchMock as unknown as typeof fetch });
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(body(fetchMock, 0).urlList).toHaveLength(10_000);
		expect(body(fetchMock, 1).urlList).toHaveLength(1);
		expect(result.submitted).toHaveLength(10_001);
	});

	it("reports API errors and network failures without throwing", async () => {
		const forbidden = await submitToIndexNow(["/about"], {
			fetchImpl: mockFetch(403) as unknown as typeof fetch,
		});
		expect(forbidden.ok).toBe(false);
		expect(forbidden.batches[0].message).toMatch(/key not valid/);

		const failing = vi.fn(async () => {
			throw new Error("network down");
		});
		const network = await submitToIndexNow(["/home"], { fetchImpl: failing as unknown as typeof fetch });
		expect(network.ok).toBe(false);
		expect(network.batches[0].message).toBe("network down");
	});

	it("does not call the API in dry-run or when disabled", async () => {
		const fetchMock = mockFetch(200);
		const dry = await submitToIndexNow(["/about"], {
			dryRun: true,
			fetchImpl: fetchMock as unknown as typeof fetch,
		});
		expect(dry.mode).toBe("dry-run");
		expect(dry.submitted).toEqual(["https://zemenservice.com/about"]);
		vi.stubEnv("INDEXNOW_KEY", "");
		const off = await submitToIndexNow(["/home"], { fetchImpl: fetchMock as unknown as typeof fetch });
		expect(off.mode).toBe("disabled");
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("urlsForDatabaseChange", () => {
	const lookups: CatalogLookups = {
		activeCategorySlug: async (id) => (id === "cat-1" ? "domestic-help" : null),
		subCategorySlugs: async () => ["housemaid", "babysitting"],
		subCategory: async (id) => (id === "sub-1" ? { slug: "housemaid", categoryId: "cat-1" } : null),
	};
	const post = {
		id: "p1",
		title: "Hiring a housemaid",
		slug: "hiring-a-housemaid",
		excerpt: "Tips",
		content_html: "<p>x</p>",
		status: "published",
		published_at: "2026-11-01T00:00:00Z",
		updated_at: "2026-11-02T00:00:00Z",
		view_count: 1,
	};

	it("ignores view-count-only updates and drafts", async () => {
		const views = await urlsForDatabaseChange(
			{ type: "UPDATE", table: "blog_post", schema: "public", old_record: post, record: { ...post, view_count: 2 } },
			lookups,
		);
		expect(paths(views)).toEqual([]);
		const draft = await urlsForDatabaseChange(
			{ type: "INSERT", table: "blog_post", schema: "public", old_record: null, record: { ...post, status: "draft" } },
			lookups,
		);
		expect(paths(draft)).toEqual([]);
	});

	it("submits a new post, the index, and the old URL on a slug change", async () => {
		const published = await urlsForDatabaseChange(
			{ type: "UPDATE", table: "blog_post", schema: "public", old_record: { ...post, status: "draft" }, record: post },
			lookups,
		);
		expect(paths(published)).toEqual(["/blog/hiring-a-housemaid", "/blog"]);
		expect(published.urls[0]).toMatchObject({ lastModified: "2026-11-02T00:00:00Z" });
		const moved = await urlsForDatabaseChange(
			{ type: "UPDATE", table: "blog_post", schema: "public", old_record: post, record: { ...post, slug: "new-slug" } },
			lookups,
		);
		expect(paths(moved)).toEqual(["/blog/new-slug", "/blog/hiring-a-housemaid", "/blog"]);
	});

	it("submits a deleted post even right after its last submission, but not a repeat delivery", async () => {
		const fetchMock = vi.fn<typeof fetch>(async () => new Response("", { status: 200 }));
		const send = async (change: ChangeUrls) =>
			submitToIndexNow(change.urls, { fetchImpl: fetchMock });
		const update = { type: "UPDATE" as const, table: "blog_post", schema: "public" };
		const edited = await urlsForDatabaseChange(
			{ ...update, old_record: post, record: { ...post, title: "New title" } },
			lookups,
		);
		await send(edited);
		const repeat = await send(edited);
		expect(repeat.submitted).toEqual([]);
		const deleted = await urlsForDatabaseChange(
			{ type: "DELETE", table: "blog_post", schema: "public", old_record: post, record: null },
			lookups,
		);
		const result = await send(deleted);
		expect(result.submitted).toEqual([
			"https://zemenservice.com/blog/hiring-a-housemaid",
			"https://zemenservice.com/blog",
		]);
	});

	it("maps listing and category changes to service pages", async () => {
		const listing = {
			id: "s1",
			serviceName: "Live-in housemaid",
			categoryId: "cat-1",
			subCategoryId: "sub-1",
			status: true,
			approved: true,
			reviewCount: 1,
		};
		const approved = await urlsForDatabaseChange(
			{ type: "UPDATE", table: "service", schema: "public", old_record: { ...listing, approved: false }, record: listing },
			lookups,
		);
		expect(paths(approved)).toEqual(["/services/domestic-help", "/services/domestic-help/housemaid"]);
		const reviewOnly = await urlsForDatabaseChange(
			{ type: "UPDATE", table: "service", schema: "public", old_record: listing, record: { ...listing, reviewCount: 2 } },
			lookups,
		);
		expect(paths(reviewOnly)).toEqual([]);

		const renamed = await urlsForDatabaseChange(
			{
				type: "UPDATE",
				table: "category",
				schema: "public",
				old_record: { id: "cat-1", categoryName: "Domestic Help", active: true },
				record: { id: "cat-1", categoryName: "Home Help", active: true },
			},
			lookups,
		);
		expect(paths(renamed)).toEqual(
			expect.arrayContaining([
				"/services/home-help",
				"/services/domestic-help",
				"/services/home-help/housemaid",
				"/services/domestic-help/housemaid",
				"/services",
			]),
		);
	});
});
