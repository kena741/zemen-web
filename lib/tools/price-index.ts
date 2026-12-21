/** Aggregates public listing prices. Small groups are suppressed, never shown. */

export const MIN_PROVIDERS = 5;

export type PriceRow = {
	subCategoryId: string;
	providerId: string;
	price: number;
	interval: string | null;
};

export type PriceGroup = {
	subCategoryId: string;
	interval: string | null;
	listings: number;
	providers: number;
	lowerQuartile: number;
	median: number;
	upperQuartile: number;
};

/** Linear-interpolated quantile of an ascending list. */
export function quantile(sorted: number[], q: number): number {
	if (!sorted.length) return Number.NaN;
	const position = (sorted.length - 1) * q;
	const low = Math.floor(position);
	const high = Math.ceil(position);
	return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/**
 * One group per service and billing interval. A group needs listings from at
 * least `MIN_PROVIDERS` different providers, so no row can describe one person.
 */
export function buildPriceIndex(rows: PriceRow[], minProviders = MIN_PROVIDERS): PriceGroup[] {
	const groups = new Map<string, PriceRow[]>();
	for (const row of rows) {
		const key = `${row.subCategoryId}|${row.interval ?? ""}`;
		const group = groups.get(key);
		if (group) group.push(row);
		else groups.set(key, [row]);
	}
	return [...groups.values()]
		.map((group) => {
			const prices = group.map((row) => row.price).sort((a, b) => a - b);
			return {
				subCategoryId: group[0].subCategoryId,
				interval: group[0].interval,
				listings: group.length,
				providers: new Set(group.map((row) => row.providerId)).size,
				lowerQuartile: quantile(prices, 0.25),
				median: quantile(prices, 0.5),
				upperQuartile: quantile(prices, 0.75),
			};
		})
		.filter((group) => group.providers >= minProviders)
		.sort((a, b) => b.listings - a.listings);
}
