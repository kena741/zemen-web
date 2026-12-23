import type { Metadata } from "next";
import Link from "next/link";

import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { breadcrumbJsonLd, JsonLd } from "@/components/marketing/seo-json-ld";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { getMetadataBaseUrl } from "@/lib/seo";
import { buildPageMetadata } from "@/lib/seo-services";
import { fetchPriceIndex, type NamedPriceGroup } from "@/lib/tools/live-prices";
import { MIN_PROVIDERS } from "@/lib/tools/price-index";

const PATH = "/research/home-service-prices-addis-ababa";
const TITLE = "Home Service Prices in Addis Ababa: Live Price Index";
const DESCRIPTION = "Median asking prices for electricians, CCTV installers, handymen, nannies and other home services in Addis Ababa, from live Zemen Service listings.";

export const metadata: Metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export const revalidate = 86400;

const linkClass = "font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

function etb(value: number): string {
	return Math.round(value).toLocaleString("en");
}

function label(group: NamedPriceGroup): string {
	return `${group.name.charAt(0).toUpperCase()}${group.name.slice(1)}${group.interval === "MONTH" ? ", per month" : group.interval ? `, per ${group.interval.toLowerCase()}` : ""}`;
}

export default async function PriceIndexPage() {
	// A failed read throws, so a revalidation keeps the last good page instead
	// of replacing it with an empty table.
	const groups = await fetchPriceIndex();
	const now = new Date();
	const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Addis_Ababa" }).format(now);
	const isoDate = now.toISOString().slice(0, 10);
	const listings = groups.reduce((sum, group) => sum + group.listings, 0);
	const base = getMetadataBaseUrl().origin;

	return (
		<MarketingShell active="services">
			<JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/home" }, { name: "Price index", path: PATH }])} />
			<JsonLd
				data={{
					"@context": "https://schema.org",
					"@type": "Dataset",
					name: TITLE,
					description: `${DESCRIPTION} Groups with fewer than ${MIN_PROVIDERS} providers are not shown.`,
					url: `${base}${PATH}`,
					dateModified: isoDate,
					isAccessibleForFree: true,
					creator: { "@id": `${base}/#organization` },
					spatialCoverage: "Addis Ababa, Ethiopia",
					variableMeasured: "Asking price in ETB",
				}}
			/>
			<main className="bg-white">
				<div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16">
					<MarketingBreadcrumbs items={[{ label: "Home", href: "/home" }, { label: "Price index" }]} />
					<h1 className="mt-5 max-w-3xl text-balance text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight">What home services cost in Addis Ababa</h1>
					<p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#3d5240]">Asking prices from {listings} live listings on Zemen Service, calculated on <time dateTime={isoDate}>{date}</time>. Half of the listings for each service fall inside the typical range.</p>

					{groups.length ? (
						<div className="mt-10 overflow-x-auto">
							<table className="w-full min-w-[40rem] border-collapse text-left">
								<caption className="sr-only">Asking prices in ETB by service</caption>
								<thead>
									<tr className="border-b-2 border-[#0f1a0c] text-[15px]">
										<th scope="col" className="py-3 pr-4">Service</th>
										<th scope="col" className="px-4 py-3 text-right">Median (ETB)</th>
										<th scope="col" className="px-4 py-3 text-right">Typical range (ETB)</th>
										<th scope="col" className="px-4 py-3 text-right">Listings</th>
										<th scope="col" className="py-3 pl-4 text-right">Providers</th>
									</tr>
								</thead>
								<tbody>
									{groups.map((group) => (
										<tr key={`${group.subCategoryId}-${group.interval}`} className="border-b border-black/10 tabular-nums">
											<th scope="row" className="py-4 pr-4 font-semibold"><Link href={group.href} className={linkClass}>{label(group)}</Link></th>
											<td className="px-4 py-4 text-right text-lg font-bold">{etb(group.median)}</td>
											<td className="whitespace-nowrap px-4 py-4 text-right">{etb(group.lowerQuartile)} – {etb(group.upperQuartile)}</td>
											<td className="px-4 py-4 text-right">{group.listings}</td>
											<td className="py-4 pl-4 text-right">{group.providers}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : (
						<p className="mt-10 text-lg">No service currently has enough providers to show a price.</p>
					)}

					<div className="mt-14 grid gap-12 lg:grid-cols-2">
						<section>
							<h2 className="text-2xl font-bold tracking-tight">Method</h2>
							<ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-[#3d5240]">
								<li>We use every approved, active listing on Zemen Service, excluding archived and test listings.</li>
								<li>A service appears only when at least {MIN_PROVIDERS} different providers list it. Smaller groups are left out to protect providers and avoid misleading figures.</li>
								<li>The median is the middle price. The typical range runs from the 25th to the 75th percentile.</li>
								<li>Monthly and one-off prices are never mixed.</li>
								<li>The page is recalculated about once a day.</li>
							</ul>
						</section>
						<section>
							<h2 className="text-2xl font-bold tracking-tight">Limits</h2>
							<ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-[#3d5240]">
								<li>These are asking prices on one platform, not amounts paid and not a survey of the whole city.</li>
								<li>Jobs inside one service differ. A price may cover a visit, one item or a small installation.</li>
								<li>Most samples are small, so a few new listings can move a median.</li>
								<li>Housemaid and cleaning prices are missing while too few providers list them. Use the <Link href="/tools/housemaid-salary-calculator" className={linkClass}>salary</Link> and <Link href="/tools/home-cleaning-cost-calculator" className={linkClass}>cleaning</Link> calculators instead.</li>
							</ul>
						</section>
					</div>
					<section className="mt-12 border-t border-black/10 pt-8">
						<h2 className="text-2xl font-bold tracking-tight">Using this data</h2>
						<p className="mt-3 max-w-2xl leading-relaxed text-[#3d5240]">You may quote these figures with the date shown above and a link to this page. For questions about the data, <Link href="/contact" className={linkClass}>contact us</Link>.</p>
					</section>
				</div>
			</main>
		</MarketingShell>
	);
}
