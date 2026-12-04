/**
 * Maps a Supabase database webhook payload (blog_post, category, sub_category,
 * service) to the public pages whose content it changed. Rows that are not
 * public before or after the change, and updates that only touch fields the
 * pages do not show (view counts, likes, reviews...), produce no URLs.
 */
import { createHash } from "node:crypto";

import type { IndexNowUrlInput } from "@/lib/indexnow";
import { slugifyCategoryName } from "@/lib/seo-services";

type Row = Record<string, unknown>;

export type DatabaseWebhookPayload = {
	type: "INSERT" | "UPDATE" | "DELETE";
	table: string;
	schema: string;
	record: Row | null;
	old_record: Row | null;
};

export type CatalogLookups = {
	/** Slug of an active category, or null if it is missing or inactive. */
	activeCategorySlug(categoryId: string): Promise<string | null>;
	/** Public subcategory slugs of a category (for category renames). */
	subCategorySlugs(categoryId: string, categorySlug: string): Promise<string[]>;
	/** A subcategory's slug and its category id. */
	subCategory(subCategoryId: string): Promise<{ slug: string; categoryId: string } | null>;
};

export type ChangeUrls = { urls: IndexNowUrlInput[]; reason: string };

export const INDEXNOW_TABLES = ["blog_post", "category", "sub_category", "service"] as const;

export function isDatabaseWebhookPayload(value: unknown): value is DatabaseWebhookPayload {
	if (!value || typeof value !== "object") return false;
	const v = value as Record<string, unknown>;
	return (
		(v.type === "INSERT" || v.type === "UPDATE" || v.type === "DELETE") &&
		typeof v.table === "string" &&
		typeof v.schema === "string"
	);
}

function str(row: Row | null, key: string): string {
	const value = row?.[key];
	return value == null ? "" : String(value);
}

function changed(before: Row | null, after: Row | null, fields: string[]): boolean {
	if (!before || !after) return true;
	return fields.some((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]));
}

/**
 * Tags every URL with a fingerprint of this change, so a repeat delivery of the
 * same webhook is skipped while a different change to the same page is not.
 */
function tagged(payload: DatabaseWebhookPayload, fields: string[], urls: IndexNowUrlInput[]): IndexNowUrlInput[] {
	const pick = (row: Row | null) => (row ? fields.map((field) => row[field] ?? null) : null);
	const version = createHash("sha256")
		.update(
			JSON.stringify([payload.table, payload.type, pick(payload.old_record), pick(payload.record)]),
		)
		.digest("hex")
		.slice(0, 16);
	return urls.map((input) =>
		typeof input === "string" ? { url: input, version } : { ...input, version },
	);
}

/** Pages that list categories. */
const CATEGORY_LIST_PAGES = ["/services", "/home", "/locations/addis-ababa"];

const BLOG_FIELDS = [
	"title",
	"slug",
	"excerpt",
	"content_html",
	"cover_image",
	"author_name",
	"status",
	"published_at",
];
const BLOG_CARD_FIELDS = ["title", "slug", "excerpt", "cover_image", "status", "published_at"];

function blogChanges(payload: DatabaseWebhookPayload): ChangeUrls {
	const before = payload.old_record;
	const after = payload.type === "DELETE" ? null : payload.record;
	const wasPublic = str(before, "status") === "published";
	const isPublic = str(after, "status") === "published";
	if (!wasPublic && !isPublic) return { urls: [], reason: "draft post" };
	if (payload.type === "UPDATE" && !changed(before, after, BLOG_FIELDS)) {
		return { urls: [], reason: "no visible change" };
	}

	const urls: IndexNowUrlInput[] = [];
	const newSlug = str(after, "slug");
	const oldSlug = str(before, "slug");
	if (isPublic && newSlug) {
		urls.push({
			url: `/blog/${newSlug}`,
			lastModified: str(after, "updated_at") || str(after, "published_at") || null,
		});
	}
	// Unpublished, deleted or moved: the old URL now 404s, which engines should learn.
	if (wasPublic && oldSlug && (!isPublic || oldSlug !== newSlug)) {
		urls.push(`/blog/${oldSlug}`);
	}
	if (wasPublic !== isPublic || changed(before, after, BLOG_CARD_FIELDS)) {
		urls.push("/blog");
	}
	return { urls: tagged(payload, BLOG_FIELDS, urls), reason: `blog_post ${payload.type}` };
}

async function categoryChanges(
	payload: DatabaseWebhookPayload,
	lookups: CatalogLookups,
): Promise<ChangeUrls> {
	const before = payload.old_record;
	const after = payload.type === "DELETE" ? null : payload.record;
	const wasPublic = Boolean(before) && before?.active !== false;
	const isPublic = Boolean(after) && after?.active !== false;
	if (!wasPublic && !isPublic) return { urls: [], reason: "inactive category" };
	if (
		payload.type === "UPDATE" &&
		!changed(before, after, ["categoryName", "active", "image", "description"])
	) {
		return { urls: [], reason: "no visible change" };
	}

	const id = str(after, "id") || str(before, "id");
	const newSlug = isPublic ? slugifyCategoryName(str(after, "categoryName")) : "";
	const oldSlug = wasPublic ? slugifyCategoryName(str(before, "categoryName")) : "";
	const urls: IndexNowUrlInput[] = [...CATEGORY_LIST_PAGES];
	if (newSlug) urls.push(`/services/${newSlug}`);

	// A rename, activation or removal moves every subcategory URL under it too.
	if (oldSlug !== newSlug && id) {
		if (oldSlug) urls.push(`/services/${oldSlug}`);
		const anySlug = newSlug || oldSlug;
		const subs = await lookups.subCategorySlugs(id, anySlug);
		for (const sub of subs) {
			if (newSlug) urls.push(`/services/${newSlug}/${sub}`);
			if (oldSlug) urls.push(`/services/${oldSlug}/${sub}`);
		}
	}
	return {
		urls: tagged(payload, ["id", "categoryName", "active", "image", "description"], urls),
		reason: `category ${payload.type}`,
	};
}

async function subCategoryChanges(
	payload: DatabaseWebhookPayload,
	lookups: CatalogLookups,
): Promise<ChangeUrls> {
	const before = payload.old_record;
	const after = payload.type === "DELETE" ? null : payload.record;
	if (payload.type === "UPDATE" && !changed(before, after, ["subCategoryName", "categoryId"])) {
		return { urls: [], reason: "no visible change" };
	}

	const urls: IndexNowUrlInput[] = [];
	for (const row of [after, before]) {
		if (!row) continue;
		const categorySlug = await lookups.activeCategorySlug(str(row, "categoryId"));
		if (!categorySlug) continue;
		urls.push(`/services/${categorySlug}`);
		const subSlug = slugifyCategoryName(str(row, "subCategoryName"));
		if (subSlug) urls.push(`/services/${categorySlug}/${subSlug}`);
	}
	if (!urls.length) return { urls, reason: "category not public" };
	return {
		urls: tagged(payload, ["id", "subCategoryName", "categoryId"], urls),
		reason: `sub_category ${payload.type}`,
	};
}

/** Listing fields shown on category and subcategory pages. */
const LISTING_FIELDS = [
	"serviceName",
	"description",
	"price",
	"discount",
	"serviceImage",
	"status",
	"approved",
	"isArchived",
	"categoryId",
	"subCategoryId",
	"pricing_type",
	"billing_interval",
	"billing_interval_count",
];

function listingVisible(row: Row | null): boolean {
	return Boolean(row) && row?.status === true && row?.approved === true && row?.isArchived !== true;
}

async function listingChanges(
	payload: DatabaseWebhookPayload,
	lookups: CatalogLookups,
): Promise<ChangeUrls> {
	const before = payload.old_record;
	const after = payload.type === "DELETE" ? null : payload.record;
	if (!listingVisible(before) && !listingVisible(after)) {
		return { urls: [], reason: "listing not public" };
	}
	if (payload.type === "UPDATE" && !changed(before, after, LISTING_FIELDS)) {
		return { urls: [], reason: "no visible change" };
	}

	const urls: IndexNowUrlInput[] = [];
	for (const row of [after, before]) {
		if (!listingVisible(row)) continue;
		const categorySlug = await lookups.activeCategorySlug(str(row, "categoryId"));
		if (!categorySlug) continue;
		urls.push(`/services/${categorySlug}`);
		const sub = await lookups.subCategory(str(row, "subCategoryId"));
		if (sub && sub.categoryId === str(row, "categoryId")) {
			urls.push(`/services/${categorySlug}/${sub.slug}`);
		}
	}
	return { urls: tagged(payload, ["id", ...LISTING_FIELDS], urls), reason: `service ${payload.type}` };
}

export async function urlsForDatabaseChange(
	payload: DatabaseWebhookPayload,
	lookups: CatalogLookups,
): Promise<ChangeUrls> {
	if (payload.schema !== "public") return { urls: [], reason: "not the public schema" };
	switch (payload.table) {
		case "blog_post":
			return blogChanges(payload);
		case "category":
			return categoryChanges(payload, lookups);
		case "sub_category":
			return subCategoryChanges(payload, lookups);
		case "service":
			return listingChanges(payload, lookups);
		default:
			return { urls: [], reason: `table ${payload.table} is not tracked` };
	}
}
