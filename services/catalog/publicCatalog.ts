import { isBackendMode } from "@/lib/env";
import { getPublicSupabase } from "@/lib/supabase/public";
import { slugifyCategoryName } from "@/lib/seo-services";
import {
	mapServiceRow,
	type ProviderService,
	type ServiceCategory,
	type ServiceSubCategory,
} from "@/services/services/types";
import * as backend from "./backend";

export type PublicCategory = ServiceCategory & { slug: string };

export type PublicSubCategory = ServiceSubCategory & {
	slug: string;
	categorySlug: string;
	/** Set on virtual subcategories: listings come from another subcategory. */
	listingSource?: { subCategoryId: string; keywords: string[] };
};

/**
 * SEO landing pages for services that providers list inside a broader
 * subcategory (e.g. sofa cleaning under Cleaning Service). They render like
 * real subcategories but show only the source listings that mention a keyword.
 */
const VIRTUAL_SUBCATEGORIES: {
	categorySlug: string;
	slug: string;
	subCategoryName: string;
	sourceSlug: string;
	keywords: string[];
}[] = [
	{
		categorySlug: "domestic-help",
		slug: "sofa-and-carpet-cleaning",
		subCategoryName: "Sofa & Carpet Cleaning",
		sourceSlug: "cleaning-service",
		keywords: ["sofa", "couch", "carpet", "rug", "upholster", "majlis", "ሶፋ", "ምንጣፍ", "መጅሊስ"],
	},
];

/**
 * Internal test listings ("Maid - test", "Testing Catering service") that were
 * approved in the live catalog. The patterns only match names that end in
 * "- test" or start with "Testing", so real services such as "Electrical
 * testing" stay visible.
 */
export function isTestListing(serviceName: string | null | undefined): boolean {
	const name = (serviceName ?? "").trim();
	return /[-–]\s*test$/i.test(name) || /^test(ing)?\b/i.test(name);
}

/** Removes the back-office note that admins' listings carry in the description. */
export function publicDescription(description: string | null): string | null {
	if (!description) return description;
	return description.replace(/^\s*\[Admin[^\]]*\][^—\n]*—\s*/i, "");
}

/** Listings as visitors should see them, capped after test rows are removed. */
function toPublicListings(rows: unknown[] | null, limit: number): ProviderService[] {
	return (rows ?? [])
		.map((row) => mapServiceRow(row as Record<string, unknown>))
		.filter((listing) => !listing.archived && !isTestListing(listing.serviceName))
		.map((listing) => ({ ...listing, description: publicDescription(listing.description) }))
		.slice(0, limit);
}

/** Extra rows to read so a page stays full after hidden listings are dropped. */
const HIDDEN_LISTING_MARGIN = 20;

export async function fetchPublicCategories(): Promise<PublicCategory[]> {
	if (isBackendMode()) return backend.fetchPublicCategories();

	const { data, error } = await getPublicSupabase()
		.from("category")
		.select("*")
		.eq("active", true)
		.order("categoryName", { ascending: true });

	if (error) {
		console.error("fetchPublicCategories", error);
		return [];
	}

	return (data ?? []).map((row) => {
		const r = row as Record<string, unknown>;
		const categoryName = String(r.categoryName ?? "Category");
		return {
			id: String(r.id ?? ""),
			categoryName,
			image: r.image != null ? String(r.image) : null,
			active: r.active !== false,
			slug: slugifyCategoryName(categoryName),
		};
	});
}

/** Short marketing URLs → match DB category slug/name tokens. */
const CATEGORY_SLUG_ALIASES: Record<string, string[]> = {
	cleaning: ["cleaning", "maid", "domestic"],
	cooking: ["cooking", "chef", "cater", "cook"],
	plumbing: ["plumb"],
	electrical: ["electric"],
	moving: ["moving", "mover", "relocation"],
	painting: ["paint"],
	babysitting: ["babysit", "nanny", "child"],
};

export async function fetchPublicCategoryBySlug(
	slug: string,
): Promise<PublicCategory | null> {
	if (isBackendMode()) {
		const exact = await backend.fetchPublicCategoryBySlug(slug);
		if (exact) return exact;
	}
	const categories = await fetchPublicCategories();
	const exact = categories.find((c) => c.slug === slug);
	if (exact) return exact;

	const needle = slug.toLowerCase().trim();
	const aliases = CATEGORY_SLUG_ALIASES[needle] ?? [needle];
	return (
		categories.find((c) => {
			const s = c.slug.toLowerCase();
			const n = c.categoryName.toLowerCase();
			return aliases.some((a) => s.includes(a) || n.includes(a));
		}) ?? null
	);
}

export async function fetchPublicSubCategories(
	categoryId: string,
	categorySlug: string,
): Promise<PublicSubCategory[]> {
	if (!categoryId) return [];

	if (isBackendMode()) {
		const subs = await backend.fetchPublicSubCategories(categoryId);
		return subs.map((s) => ({ ...s, categorySlug }));
	}

	const { data, error } = await getPublicSupabase()
		.from("sub_category")
		.select("*")
		.eq("categoryId", categoryId)
		.order("subCategoryName", { ascending: true });

	if (error) {
		console.error("fetchPublicSubCategories", error);
		return [];
	}

	const subcategories: PublicSubCategory[] = (data ?? []).map((row) => {
		const r = row as Record<string, unknown>;
		const subCategoryName = String(r.subCategoryName ?? "Subcategory");
		return {
			id: String(r.id ?? ""),
			categoryId: String(r.categoryId ?? categoryId),
			subCategoryName,
			slug: slugifyCategoryName(subCategoryName),
			categorySlug,
		};
	});

	const virtual = VIRTUAL_SUBCATEGORIES.flatMap((item) => {
		if (item.categorySlug !== categorySlug) return [];
		const source = subcategories.find((sub) => sub.slug === item.sourceSlug);
		if (!source) return [];
		return [
			{
				id: `virtual:${item.slug}`,
				categoryId: source.categoryId,
				subCategoryName: item.subCategoryName,
				slug: item.slug,
				categorySlug,
				listingSource: { subCategoryId: source.id, keywords: item.keywords },
			},
		];
	});

	return [...subcategories, ...virtual].sort((a, b) =>
		a.subCategoryName.localeCompare(b.subCategoryName),
	);
}

export async function fetchPublicSubCategoryBySlugs(
	categorySlug: string,
	subSlug: string,
): Promise<{ category: PublicCategory; subcategory: PublicSubCategory } | null> {
	const category = await fetchPublicCategoryBySlug(categorySlug);
	if (!category) return null;

	const subcategories = await fetchPublicSubCategories(
		category.id,
		category.slug,
	);
	const subcategory = subcategories.find((item) => item.slug === subSlug);
	if (!subcategory) return null;

	return { category, subcategory };
}

/** Every subcategory (real and virtual) under the active categories. */
export async function fetchAllPublicSubCategories(
	categories?: PublicCategory[],
): Promise<PublicSubCategory[]> {
	const list = categories ?? (await fetchPublicCategories());
	const nested = await Promise.all(
		list.map((category) => fetchPublicSubCategories(category.id, category.slug)),
	);
	return nested.flat();
}

export async function fetchAllPublicSubCategoryParams(): Promise<
	{ slug: string; subSlug: string }[]
> {
	const subs = await fetchAllPublicSubCategories();
	return subs.map((sub) => ({ slug: sub.categorySlug, subSlug: sub.slug }));
}

export type PublicListingDates = {
	/** Newest visible listing overall. */
	latest: Date | null;
	byCategoryId: Map<string, Date>;
	bySubCategoryId: Map<string, Date>;
};

/**
 * When the newest visible listing in each category/subcategory was created.
 * Category and subcategory rows have no timestamps, and their pages are built
 * around these listings, so this is the most honest "last modified" we have.
 */
export async function fetchPublicListingDates(): Promise<PublicListingDates> {
	const result: PublicListingDates = {
		latest: null,
		byCategoryId: new Map(),
		bySubCategoryId: new Map(),
	};
	const pageSize = 1000;
	for (let from = 0; from < 20_000; from += pageSize) {
		const { data, error } = await getPublicSupabase()
			.from("service")
			.select("categoryId, subCategoryId, createdAt, serviceName")
			.eq("status", true)
			.eq("approved", true)
			.order("createdAt", { ascending: false })
			.range(from, from + pageSize - 1);
		if (error) {
			console.error("fetchPublicListingDates", error);
			break;
		}
		for (const row of (data ?? []) as Record<string, unknown>[]) {
			if (isTestListing(row.serviceName == null ? null : String(row.serviceName))) continue;
			const created = row.createdAt ? new Date(String(row.createdAt)) : null;
			if (!created || Number.isNaN(created.getTime())) continue;
			// Rows arrive newest first, so the first date seen per key is the max.
			if (!result.latest) result.latest = created;
			const categoryId = row.categoryId ? String(row.categoryId) : "";
			const subCategoryId = row.subCategoryId ? String(row.subCategoryId) : "";
			if (categoryId && !result.byCategoryId.has(categoryId)) {
				result.byCategoryId.set(categoryId, created);
			}
			if (subCategoryId && !result.bySubCategoryId.has(subCategoryId)) {
				result.bySubCategoryId.set(subCategoryId, created);
			}
		}
		if (!data || data.length < pageSize) break;
	}
	return result;
}

export async function fetchPublicServicesByCategory(
	categoryId: string,
	limit = 12,
): Promise<ProviderService[]> {
	if (isBackendMode()) {
		return backend.fetchPublicServices({ categoryId, limit });
	}

	const { data, error } = await getPublicSupabase()
		.from("service")
		.select("*")
		.eq("status", true)
		.eq("approved", true)
		.eq("categoryId", categoryId)
		.order("createdAt", { ascending: false })
		.limit(limit + HIDDEN_LISTING_MARGIN);

	if (error) {
		console.error("fetchPublicServicesByCategory", error);
		return [];
	}

	return toPublicListings(data, limit);
}

/** Listings for a subcategory page, filtering the source for virtual ones. */
export async function fetchPublicServicesForSubCategory(
	subcategory: PublicSubCategory,
	limit = 12,
): Promise<ProviderService[]> {
	const source = subcategory.listingSource;
	if (!source) return fetchPublicServicesBySubCategory(subcategory.id, limit);

	const listings = await fetchPublicServicesBySubCategory(source.subCategoryId, 200);
	const terms = source.keywords.map((term) => term.toLowerCase());
	return listings
		.filter((listing) => {
			const text = `${listing.serviceName ?? ""} ${listing.description ?? ""}`.toLowerCase();
			return terms.some((term) => text.includes(term));
		})
		.slice(0, limit);
}

export async function fetchPublicServicesBySubCategory(
	subCategoryId: string,
	limit = 12,
): Promise<ProviderService[]> {
	if (!subCategoryId) return [];

	if (isBackendMode()) {
		return backend.fetchPublicServices({ subCategoryId, limit });
	}

	const { data, error } = await getPublicSupabase()
		.from("service")
		.select("*")
		.eq("status", true)
		.eq("approved", true)
		.eq("subCategoryId", subCategoryId)
		.order("createdAt", { ascending: false })
		.limit(limit + HIDDEN_LISTING_MARGIN);

	if (error) {
		console.error("fetchPublicServicesBySubCategory", error);
		return [];
	}

	return toPublicListings(data, limit);
}

export async function fetchPublicFeaturedServices(
	limit = 8,
): Promise<ProviderService[]> {
	if (isBackendMode()) {
		const { services } = await backend.fetchCatalogServices({
			featuredOnly: true,
			limit,
		});
		return services;
	}

	const { data, error } = await getPublicSupabase()
		.from("service")
		.select("*")
		.eq("status", true)
		.eq("approved", true)
		.order("createdAt", { ascending: false })
		.limit(limit + HIDDEN_LISTING_MARGIN);

	if (error) {
		console.error("fetchPublicFeaturedServices", error);
		return [];
	}

	return toPublicListings(data, limit);
}

export type PublicPriceRow = {
	subCategoryId: string;
	providerId: string;
	price: number;
	/** "MONTH" for monthly listings, null for one-off jobs. */
	interval: string | null;
};

/** Every visible listing price, for the price index. No names or contact data. */
export async function fetchPublicPriceRows(): Promise<PublicPriceRow[]> {
	const rows: PublicPriceRow[] = [];
	const pageSize = 1000;
	for (let from = 0; from < 20_000; from += pageSize) {
		const { data, error } = await getPublicSupabase()
			.from("service")
			.select("subCategoryId, provider_id, serviceName, price, isArchived, pricing_type, billing_interval")
			.eq("status", true)
			.eq("approved", true)
			.order("id", { ascending: true })
			.range(from, from + pageSize - 1);
		if (error) throw new Error(`fetchPublicPriceRows: ${error.message}`);
		for (const row of (data ?? []) as Record<string, unknown>[]) {
			const price = Number(String(row.price ?? "").replace(/[^0-9.]/g, ""));
			if (row.isArchived === true || isTestListing(String(row.serviceName ?? ""))) continue;
			if (!row.subCategoryId || !row.provider_id || !Number.isFinite(price) || price <= 0) continue;
			rows.push({
				subCategoryId: String(row.subCategoryId),
				providerId: String(row.provider_id),
				price,
				interval:
					String(row.pricing_type ?? "").toUpperCase() === "RECURRING"
						? String(row.billing_interval ?? "").toUpperCase() || null
						: null,
			});
		}
		if (!data || data.length < pageSize) break;
	}
	return rows;
}
