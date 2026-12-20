import type { MetadataRoute } from "next";

import { getMetadataBaseUrl } from "@/lib/seo";
import { getSeoCopyForPath, listServiceVideos } from "@/lib/seo-services";
import { PRICES_CHECKED } from "@/lib/tools/calculate";
import { toolPath, TOOLS } from "@/lib/tools/content";
import { fetchPublishedBlogSlugs } from "@/services/blog/publicBlog";
import {
	fetchAllPublicSubCategories,
	fetchPublicCategories,
	fetchPublicListingDates,
	type PublicListingDates,
} from "@/services/catalog/publicCatalog";

// Re-generate hourly so new blog posts and categories show up without a deploy.
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/** Newest of the given dates, or undefined (lastmod is omitted, never faked). */
function newest(...dates: (Date | string | null | undefined)[]): Date | undefined {
	let best: Date | undefined;
	for (const value of dates) {
		if (!value) continue;
		const date = value instanceof Date ? value : new Date(value);
		if (Number.isNaN(date.getTime())) continue;
		if (!best || date > best) best = date;
	}
	return best;
}

function entry(
	url: string,
	lastModified: Date | undefined,
	changeFrequency: Entry["changeFrequency"],
	priority: number,
): Entry {
	return {
		url,
		...(lastModified ? { lastModified } : {}),
		changeFrequency,
		priority,
	};
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const base = getMetadataBaseUrl().origin;

	const [categories, listingDates, posts] = await Promise.all([
		fetchPublicCategories().catch((error) => {
			console.error("sitemap categories", error);
			return [];
		}),
		fetchPublicListingDates().catch(
			(error): PublicListingDates => {
				console.error("sitemap listing dates", error);
				return { latest: null, byCategoryId: new Map(), bySubCategoryId: new Map() };
			},
		),
		fetchPublishedBlogSlugs().catch((error) => {
			console.error("sitemap blog", error);
			return [];
		}),
	]);
	const subcategories = await fetchAllPublicSubCategories(categories).catch((error) => {
		console.error("sitemap subcategories", error);
		return [];
	});

	const latestListing = listingDates.latest ?? undefined;
	const latestPost = newest(...posts.map((post) => post.updatedAt));
	const videos = listServiceVideos();

	// Pages without a data source for their last change get no lastmod.
	const staticRoutes: MetadataRoute.Sitemap = [
		// Home shows the newest listings and links to the latest content.
		entry(`${base}/home`, latestListing, "weekly", 1),
		entry(`${base}/services`, latestListing, "weekly", 0.9),
		entry(`${base}/locations/addis-ababa`, latestListing, "weekly", 0.8),
		entry(`${base}/about`, undefined, "monthly", 0.8),
		entry(`${base}/compare/etalem-alternative`, undefined, "monthly", 0.6),
		entry(`${base}/blog`, latestPost, "weekly", 0.75),
		entry(`${base}/become-a-provider`, undefined, "monthly", 0.6),
		entry(`${base}/contact`, undefined, "monthly", 0.6),
		entry(`${base}/trust`, undefined, "monthly", 0.6),
		entry(`${base}/research/home-service-prices-addis-ababa`, latestListing, "weekly", 0.7),
		entry(`${base}/legal/privacy`, undefined, "yearly", 0.3),
		entry(`${base}/legal/terms`, undefined, "yearly", 0.3),
	];

	// Each language version lists both, as hreflang requires.
	const toolRoutes: MetadataRoute.Sitemap = [undefined, ...TOOLS.map((tool) => tool.slug)].flatMap(
		(slug) => {
			const languages = {
				en: `${base}${toolPath("en", slug)}`,
				am: `${base}${toolPath("am", slug)}`,
			};
			return [languages.en, languages.am].map((url) => ({
				...entry(url, new Date(PRICES_CHECKED), "monthly", 0.7),
				alternates: { languages },
			}));
		},
	);

	const categoryRoutes = categories.map((category) =>
		entry(
			`${base}/services/${category.slug}`,
			listingDates.byCategoryId.get(category.id),
			"weekly",
			0.7,
		),
	);

	// Same rule as the page's robots meta: empty, template-only pages are noindex.
	const indexableSubcategories = subcategories.filter(
		(sub) =>
			Boolean(sub.listingSource) ||
			listingDates.bySubCategoryId.has(sub.id) ||
			Boolean(getSeoCopyForPath(`${sub.categorySlug}/${sub.slug}`)),
	);
	const subcategoryRoutes = indexableSubcategories.map((sub) =>
		entry(
			`${base}/services/${sub.categorySlug}/${sub.slug}`,
			// Virtual pages show a filtered subset of another subcategory, so the
			// source's newest listing is not necessarily on the page.
			sub.listingSource ? undefined : listingDates.bySubCategoryId.get(sub.id),
			"weekly",
			0.65,
		),
	);

	// Videos are listed on their watch pages, where they are the main content.
	const videoRoutes: MetadataRoute.Sitemap = videos.map((video) => ({
		url: `${base}/videos/${video.slug}`,
		lastModified: new Date(video.uploadDate),
		changeFrequency: "monthly" as const,
		priority: 0.6,
		videos: [
			{
				title: video.title,
				description: video.description,
				thumbnail_loc: `${base}${video.poster}`,
				content_loc: `${base}${video.src}`,
				duration: video.durationSeconds,
				publication_date: video.uploadDate,
				family_friendly: "yes" as const,
			},
		],
	}));

	const blogRoutes = posts.map((post) =>
		entry(`${base}/blog/${post.slug}`, newest(post.updatedAt), "monthly", 0.6),
	);

	// Dedupe by URL (virtual subcategories or aliases must not repeat a page).
	const seen = new Set<string>();
	return [
		...staticRoutes,
		...toolRoutes,
		...categoryRoutes,
		...subcategoryRoutes,
		...videoRoutes,
		...blogRoutes,
	].filter((item) => {
		if (seen.has(item.url)) return false;
		seen.add(item.url);
		return true;
	});
}
