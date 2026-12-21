import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { getIndexNowMode, INDEXNOW_MAX_URLS_PER_REQUEST, submitToIndexNow } from "@/lib/indexnow";
import {
	isDatabaseWebhookPayload,
	urlsForDatabaseChange,
	type CatalogLookups,
} from "@/lib/indexnow-changes";
import { slugifyCategoryName } from "@/lib/seo-services";
import { getPublicSupabase } from "@/lib/supabase/public";
import { fetchPublicSubCategories } from "@/services/catalog/publicCatalog";

/**
 * POST /api/indexnow: submit changed public URLs to IndexNow.
 *
 * Auth: `Authorization: Bearer <INDEXNOW_WEBHOOK_SECRET>` (or the
 * `x-indexnow-secret` header). Bodies:
 * - a Supabase database webhook payload for blog_post, category,
 *   sub_category or service (INSERT/UPDATE/DELETE), or
 * - `{ "urls": ["/blog/my-post", "https://zemenservice.com/about"] }`.
 * Add `"dryRun": true` to see what would be sent. See README.
 */

function secretMatches(provided: string, expected: string): boolean {
	const a = createHash("sha256").update(provided).digest();
	const b = createHash("sha256").update(expected).digest();
	return timingSafeEqual(a, b);
}

function providedSecret(request: Request): string {
	const auth = request.headers.get("authorization") ?? "";
	const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1];
	return (bearer ?? request.headers.get("x-indexnow-secret") ?? "").trim();
}

const lookups: CatalogLookups = {
	async activeCategorySlug(categoryId) {
		if (!categoryId) return null;
		const { data } = await getPublicSupabase()
			.from("category")
			.select("categoryName, active")
			.eq("id", categoryId)
			.maybeSingle();
		const row = data as { categoryName?: string; active?: boolean } | null;
		if (!row || row.active === false || !row.categoryName) return null;
		return slugifyCategoryName(row.categoryName);
	},
	async subCategorySlugs(categoryId, categorySlug) {
		const subs = await fetchPublicSubCategories(categoryId, categorySlug);
		return subs.map((sub) => sub.slug);
	},
	async subCategory(subCategoryId) {
		if (!subCategoryId) return null;
		const { data } = await getPublicSupabase()
			.from("sub_category")
			.select("subCategoryName, categoryId")
			.eq("id", subCategoryId)
			.maybeSingle();
		const row = data as { subCategoryName?: string; categoryId?: string } | null;
		if (!row?.subCategoryName || !row.categoryId) return null;
		return { slug: slugifyCategoryName(row.subCategoryName), categoryId: String(row.categoryId) };
	},
};

export async function POST(request: Request) {
	const expected = process.env.INDEXNOW_WEBHOOK_SECRET?.trim();
	if (!expected) {
		return NextResponse.json({ error: "IndexNow webhook is not configured" }, { status: 503 });
	}
	if (!secretMatches(providedSecret(request), expected)) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
	}
	const dryRun = Boolean((body as { dryRun?: unknown })?.dryRun === true);

	if (isDatabaseWebhookPayload(body)) {
		let change;
		try {
			change = await urlsForDatabaseChange(body, lookups);
		} catch (error) {
			console.error("[indexnow] could not resolve changed URLs", error);
			return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
		}
		if (!change.urls.length) {
			return NextResponse.json({ mode: getIndexNowMode({ dryRun }), submitted: [], reason: change.reason });
		}
		const result = await submitToIndexNow(change.urls, {
			dryRun,
			reason: `webhook ${change.reason}`,
		});
		return NextResponse.json({ ...result, reason: change.reason });
	}

	const urls = (body as { urls?: unknown })?.urls;
	if (
		!Array.isArray(urls) ||
		!urls.length ||
		urls.length > INDEXNOW_MAX_URLS_PER_REQUEST ||
		!urls.every((url) => typeof url === "string")
	) {
		return NextResponse.json(
			{ error: `Send a Supabase webhook payload or { "urls": [...] } (1-${INDEXNOW_MAX_URLS_PER_REQUEST} strings)` },
			{ status: 400 },
		);
	}
	const force = (body as { force?: unknown }).force === true;
	const result = await submitToIndexNow(urls as string[], { dryRun, force, reason: "manual" });
	return NextResponse.json(result);
}
