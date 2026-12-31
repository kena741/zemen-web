import { buildPriceIndex, type PriceGroup } from "@/lib/tools/price-index";
import {
	fetchAllPublicSubCategories,
	fetchPublicPriceRows,
} from "@/services/catalog/publicCatalog";

export type NamedPriceGroup = PriceGroup & { name: string; href: string };

/** Price groups from live listings, with each service's name and page. */
export async function fetchPriceIndex(): Promise<NamedPriceGroup[]> {
	const [rows, subcategories] = await Promise.all([
		fetchPublicPriceRows(),
		fetchAllPublicSubCategories(),
	]);
	const byId = new Map(subcategories.map((sub) => [sub.id, sub]));
	return buildPriceIndex(rows).flatMap((group) => {
		const sub = byId.get(group.subCategoryId);
		return sub
			? [{ ...group, name: sub.subCategoryName, href: `/services/${sub.categorySlug}/${sub.slug}` }]
			: [];
	});
}

/** Median job prices that pre-fill the maintenance estimator. */
export async function fetchMaintenanceDefaults(): Promise<Record<string, number>> {
	const fields: Record<string, string> = {
		electrician: "electricianCost",
		"general-handyman": "handymanCost",
	};
	const groups = await fetchPriceIndex().catch((error) => {
		console.error("fetchMaintenanceDefaults", error);
		return [];
	});
	return Object.fromEntries(
		groups.flatMap((group) => {
			const field = fields[group.href.split("/").at(-1) ?? ""];
			return field && !group.interval ? [[field, Math.round(group.median)]] : [];
		}),
	);
}
