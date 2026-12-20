import type { Metadata } from "next";
import Link from "next/link";

import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { OfficeMap } from "@/components/marketing/office-map";
import { breadcrumbJsonLd, JsonLd, localBusinessJsonLd } from "@/components/marketing/seo-json-ld";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { OFFICE, OPERATOR_NAME, SHORT_CODE, TELEGRAM_URL, WHATSAPP_DISPLAY, WHATSAPP_PHONE, WHATSAPP_URL } from "@/lib/marketing";
import { buildPageMetadata } from "@/lib/seo-services";

export const metadata: Metadata = buildPageMetadata({
	title: "Contact Zemen Service: Call 8323 in Addis Ababa",
	description: `Contact Zemen Service in Addis Ababa. Call short code ${SHORT_CODE}, call or WhatsApp ${WHATSAPP_DISPLAY}, or visit our office at ${OFFICE.building}.`,
	path: "/contact",
});

const linkClass = "font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

export default function ContactPage() {
	return (
		<MarketingShell>
			<JsonLd data={localBusinessJsonLd()} />
			<JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/home" }, { name: "Contact", path: "/contact" }])} />
			<main className="bg-white">
				<div className="mx-auto grid max-w-[1200px] gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2">
					<div>
						<MarketingBreadcrumbs items={[{ label: "Home", href: "/home" }, { label: "Contact" }]} />
						<h1 className="mt-5 text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight">Contact Zemen Service</h1>
						<p className="mt-4 max-w-xl text-lg leading-relaxed text-[#3d5240]">Call for help choosing a service, making a booking or solving a problem with one. We answer in Amharic and English.</p>
						<dl className="mt-8 divide-y divide-black/10 border-y border-black/10 text-lg">
							<div className="py-4"><dt className="text-[15px] text-[#52634c]">Short code, from an Ethiopian phone</dt><dd><a href={`tel:${SHORT_CODE}`} className={linkClass}>{SHORT_CODE}</a></dd></div>
							<div className="py-4"><dt className="text-[15px] text-[#52634c]">Phone, also from abroad</dt><dd><a href={`tel:+${WHATSAPP_PHONE}`} className={linkClass}>{WHATSAPP_DISPLAY}</a></dd></div>
							<div className="py-4"><dt className="text-[15px] text-[#52634c]">Messages</dt><dd className="flex flex-wrap gap-x-5"><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>WhatsApp</a><a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>Telegram</a></dd></div>
							<div className="py-4"><dt className="text-[15px] text-[#52634c]">Office</dt><dd><a href={OFFICE.mapsUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>{OFFICE.building}, {OFFICE.city}</a></dd></div>
							<div className="py-4"><dt className="text-[15px] text-[#52634c]">Company</dt><dd>{OPERATOR_NAME}</dd></div>
						</dl>
						<h2 className="mt-10 text-2xl font-bold tracking-tight">Before you call about a booking</h2>
						<ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-[#3d5240]">
							<li>Have the service, date and your area of Addis Ababa ready.</li>
							<li>For a problem with a job, take photos and note what was agreed.</li>
							<li>We will never need your Telebirr PIN or password. Do not share them with anyone.</li>
						</ul>
						<p className="mt-6 leading-relaxed text-[#3d5240]">See also <Link href="/trust" className={linkClass}>how we check providers and protect payments</Link>, or <Link href="/become-a-provider" className={linkClass}>join as a provider</Link>.</p>
					</div>
					<OfficeMap className="h-80 w-full rounded-2xl lg:h-full lg:max-h-[36rem]" />
				</div>
			</main>
		</MarketingShell>
	);
}
