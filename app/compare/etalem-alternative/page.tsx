import type { Metadata } from "next";
import Link from "next/link";

import { MarketingShell } from "@/components/marketing/site-chrome";
import { buildPageMetadata } from "@/lib/seo-services";

export const metadata: Metadata = buildPageMetadata({
	title: "Etalem Alternative in Addis Ababa: Compare Maid Services",
	description: "Comparing Etalem and Zemen Service? Learn how their domestic help booking models differ and explore housemaids, cleaning, cooking and childcare in Addis Ababa.",
	path: "/compare/etalem-alternative",
});

export default function EtalemAlternativePage() {
	return (
		<MarketingShell active="services">
			<main className="bg-[#f7faf5] text-[#0f1a0c]">
				<div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
					<p className="text-sm font-semibold uppercase tracking-wide text-primary">Compare home services in Addis Ababa</p>
					<h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Looking for an Etalem alternative?</h1>
					<p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#3d5240]">Zemen Service is an independent home services platform where you can explore provider listings for housemaids, cleaning, cooking and childcare in Addis Ababa. If you are considering Etalem, compare how each service works before deciding what fits your household.</p>
					<p className="mt-4 text-sm text-[#52634c]">Zemen Service is not affiliated with Etalem or GoodayOn. Comparison checked 18 December 2026; offers and terms may change.</p>
					<div className="mt-8 flex flex-wrap gap-3">
						<Link href="/services/domestic-help/housemaid" className="rounded-full bg-primary px-6 py-3 font-semibold text-white">Explore housemaids</Link>
						<a href="tel:8323" className="rounded-full border border-primary/30 px-6 py-3 font-semibold text-primary">Call 8323</a>
					</div>
					<section className="mt-14 grid gap-5 md:grid-cols-2" aria-label="How the services work">
						<article className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
							<h2 className="text-2xl font-bold">Zemen Service</h2>
							<p className="mt-3 leading-relaxed text-[#3d5240]">Browse domestic help listings, compare available providers and listing prices, and book through the website or app. Zemen also offers assistance by phone. Availability, tasks and rates depend on the listing.</p>
							<p className="mt-4 text-sm text-[#3d5240]">Providers submit identity and service documents for review, and listings are reviewed before publication. Ask Zemen about the support and terms that apply to your booking.</p>
						</article>
						<article className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
							<h2 className="text-2xl font-bold">Etalem by GoodayOn</h2>
							<p className="mt-3 leading-relaxed text-[#3d5240]">Etalem describes its offering as a managed service for cleaning, cooking and childcare. Its published service guide says its team handles matching, scheduling and payments and provides replacement support.</p>
							<p className="mt-4 text-sm text-[#3d5240]">Check current availability, pricing, guarantees and terms directly with Etalem before booking.</p>
							<a href="https://gooday.io/etalem/service-guide" target="_blank" rel="noopener noreferrer" className="mt-4 inline-block font-semibold text-primary underline underline-offset-4">Read Etalem’s official service guide</a>
						</article>
					</section>
					<section className="mt-14">
						<h2 className="text-2xl font-bold">Questions to ask before booking</h2>
						<ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-[#3d5240]">
							<li>Can I choose a provider, and what checks have been completed?</li>
							<li>What tasks, hours, supplies and fees are included in the price?</li>
							<li>Who handles scheduling, changes, cancellations and replacements?</li>
							<li>What support or guarantee applies if there is a problem?</li>
						</ul>
					</section>
					<section className="mt-14 border-t border-primary/10 pt-10">
						<h2 className="text-2xl font-bold">Explore Zemen home services</h2>
						<div className="mt-5 flex flex-wrap gap-3">
							{[["Housemaids", "/services/domestic-help/housemaid"], ["Cleaning", "/services/domestic-help/cleaning-service"], ["Cooking", "/services/domestic-help/cooking-service"], ["Babysitting", "/services/domestic-help/babysitting"]].map(([label, href]) => <Link key={href} href={href} className="rounded-full bg-white px-4 py-2 font-medium text-primary ring-1 ring-primary/15 hover:underline">{label}</Link>)}
						</div>
					</section>
				</div>
			</main>
		</MarketingShell>
	);
}
