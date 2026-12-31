import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { ServiceSubCategoryView } from "@/components/marketing/service-seo-pages";
import {
	buildPageMetadata,
	getSeoCopyForPath,
	getSubCategorySeoCopy,
} from "@/lib/seo-services";
import {
	fetchAllPublicSubCategoryParams,
	fetchPublicServicesForSubCategory,
	fetchPublicSubCategories,
	fetchPublicSubCategoryBySlugs,
} from "@/services/catalog/publicCatalog";

export const revalidate = 3600;

export async function generateStaticParams() {
	try {
		return await fetchAllPublicSubCategoryParams();
	} catch {
		return [];
	}
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string; subSlug: string }>;
}): Promise<Metadata> {
	const { slug, subSlug } = await params;
	const match = await fetchPublicSubCategoryBySlugs(slug, subSlug);
	if (!match) {
		return {
			title: "Service not found",
			robots: { index: false, follow: false },
		};
	}
	const { category, subcategory } = match;
	const copy = getSubCategorySeoCopy(
		subcategory.subCategoryName,
		subcategory.slug,
		category.categoryName,
		category.slug,
	);
	const path = `/services/${category.slug}/${subcategory.slug}`;
	const metadata = buildPageMetadata({
		title: copy.title,
		description: copy.description,
		path,
		keywords: copy.keywords,
	});
	// No listings and only template copy: a thin page. Keep it out of the index
	// (links still followed) until a provider lists here; the sitemap agrees.
	if (!getSeoCopyForPath(path.replace("/services/", ""))) {
		const listings = await fetchPublicServicesForSubCategory(subcategory, 1);
		if (!listings.length) {
			return { ...metadata, robots: { index: false, follow: true } };
		}
	}
	return metadata;
}

export default async function ServiceSubCategoryPage({
	params,
}: {
	params: Promise<{ slug: string; subSlug: string }>;
}) {
	const { slug, subSlug } = await params;
	const match = await fetchPublicSubCategoryBySlugs(slug, subSlug);
	if (!match) notFound();

	const { category, subcategory } = match;
	if (category.slug !== slug) {
		permanentRedirect(`/services/${category.slug}/${subcategory.slug}`);
	}
	const [services, siblings] = await Promise.all([
		fetchPublicServicesForSubCategory(subcategory, 12),
		fetchPublicSubCategories(category.id, category.slug),
	]);
	const copy = getSubCategorySeoCopy(
		subcategory.subCategoryName,
		subcategory.slug,
		category.categoryName,
		category.slug,
	);
	const relatedSubs = siblings
		.filter((item) => item.id !== subcategory.id)
		.slice(0, 8);

	return (
		<ServiceSubCategoryView
			category={category}
			subcategory={subcategory}
			copy={copy}
			services={services}
			relatedSubs={relatedSubs}
		/>
	);
}
