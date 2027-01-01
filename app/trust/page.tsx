import type { Metadata } from "next";
import Link from "next/link";

import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { breadcrumbJsonLd, JsonLd } from "@/components/marketing/seo-json-ld";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { SHORT_CODE } from "@/lib/marketing";
import { buildPageMetadata } from "@/lib/seo-services";

export const metadata: Metadata = buildPageMetadata({
	title: "Provider Verification & Customer Protection",
	description: "How Zemen Service checks providers with Fayda National ID and document review, how payment works, and what to do if a job goes wrong.",
	path: "/trust",
});

const linkClass = "font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

/** Each statement mirrors published copy or the booking flow (see booking-confidence.tsx). */
const SECTIONS: { title: string; items: string[] }[] = [
	{
		title: "Before a provider can take jobs",
		items: [
			"The provider submits a Fayda National ID.",
			"They submit the documents required for each service they offer.",
			"The Zemen Service team reviews both, along with training or work history.",
			"Childcare providers also complete a medical checkup.",
			"Each service listing is reviewed before it is published.",
		],
	},
	{
		title: "When you book and pay",
		items: [
			"The listing price is shown before you book.",
			"On the website, you pay a platform service fee of 10% of the listed price, with Telebirr or your Zemen Service wallet.",
			"You then contact the provider and pay them the rest directly.",
			"The service fee is not refunded, and a paid booking cannot be cancelled.",
		],
	},
	{
		title: "If something goes wrong",
		items: [
			`Call ${SHORT_CODE} or message us on WhatsApp as soon as you can.`,
			"Explain what was agreed and what happened, and send photos if they help.",
			"Our support team follows up with you and the provider.",
			"Keep a record of what you agreed with the provider and what you paid them.",
		],
	},
];

export default function TrustPage() {
	return (
		<MarketingShell mobileCta={{ label: "Browse services", href: "/services" }}>
			<JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/home" }, { name: "Verification and protection", path: "/trust" }])} />
			<main className="bg-white">
				<div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16">
					<MarketingBreadcrumbs items={[{ label: "Home", href: "/home" }, { label: "Verification and protection" }]} />
					<h1 className="mt-5 max-w-3xl text-balance text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight">How we check providers and protect your booking</h1>
					<p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#3d5240]">You are letting someone into your home. Here is what we check, how payment works and what you should still check yourself.</p>
					<div className="mt-10 divide-y divide-black/10 border-y border-black/10">
						{SECTIONS.map((section) => (
							<section key={section.title} className="grid gap-4 py-8 md:grid-cols-[1fr_2fr]">
								<h2 className="text-2xl font-bold tracking-tight">{section.title}</h2>
								<ul className="list-disc space-y-2 pl-5 text-[17px] leading-relaxed text-[#3d5240]">
									{section.items.map((item) => <li key={item}>{item}</li>)}
								</ul>
							</section>
						))}
						<section className="grid gap-4 py-8 md:grid-cols-[1fr_2fr]">
							<h2 className="text-2xl font-bold tracking-tight">What verification does not cover</h2>
							<div className="max-w-2xl space-y-4 text-[17px] leading-relaxed text-[#3d5240]">
								<p>Providers are independent professionals, not Zemen Service employees. Our checks reduce risk but cannot guarantee how any person will act or how a job will turn out.</p>
								<p>Meet the provider, confirm the tasks and be present for a first visit. For regular help at home, use our <Link href="/tools/domestic-worker-interview-checklist" className={linkClass}>interview checklist</Link>.</p>
								<p>The full conditions are in our <Link href="/legal/terms" className={linkClass}>terms of service</Link>. Questions? <Link href="/contact" className={linkClass}>Contact us</Link>.</p>
							</div>
						</section>
					</div>
				</div>
			</main>
		</MarketingShell>
	);
}
