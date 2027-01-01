"use client";

import Link from "next/link";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { setAnalyticsConsent } from "@/lib/analytics";
import { useLocale } from "@/lib/i18n";
import type { PolicySlug } from "@/services/config/policyApi";

const LINKS: { slug: PolicySlug; href: string }[] = [
	{ slug: "privacy", href: "/legal/privacy" },
	{ slug: "terms", href: "/legal/terms" },
	{ slug: "about", href: "/about" },
];

function slugLabel(slug: PolicySlug, t: ReturnType<typeof useLocale>["t"]) {
	if (slug === "privacy") return t("legalPrivacy");
	if (slug === "terms") return t("legalTerms");
	return t("legalAbout");
}

/** Analytics disclosure shown under the stored privacy policy text. */
function AnalyticsNotice() {
	return (
		<section id="analytics" className="prose prose-sm mt-8 max-w-none dark:prose-invert">
			<h2>Website analytics and cookies</h2>
			<p>
				On our public website pages (such as the home, services, blog and about pages) we use{" "}
				<strong>Google Analytics</strong> to count visits and see which pages and links are used,
				and, only if you accept our analytics banner, <strong>Microsoft Clarity</strong>. Clarity
				records how visitors use these pages (clicks, scrolling, mouse movement and page views) as
				heatmaps and session recordings, so we can find and fix problems on the site.
			</p>
			<p>
				Clarity does not run on sign-in and sign-up pages, payment pages, or inside your account
				in the web app. Text you type into forms is hidden from recordings, and we never send your
				name, phone number, password, verification codes or payment details to Clarity.
			</p>
			<p>
				Clarity and Google Analytics set first-party cookies (for example <code>_clck</code>,{" "}
				<code>_clsk</code> and <code>_ga</code>) and may use third-party cookies set by Microsoft
				or Google to recognise a returning browser. Microsoft processes Clarity data under the{" "}
				<a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noreferrer">
					Microsoft Privacy Statement
				</a>
				; learn more in the{" "}
				<a href="https://learn.microsoft.com/clarity/setup-and-installation/clarity-cookies" target="_blank" rel="noreferrer">
					Clarity cookie guide
				</a>
				.
			</p>
			<p>
				You can change your Clarity choice at any time:{" "}
				<button
					type="button"
					onClick={() => setAnalyticsConsent(null)}
					className="font-medium text-primary underline underline-offset-2"
				>
					change analytics choice
				</button>
				.
			</p>
		</section>
	);
}

/** Booking and refund policy shown under Terms. */
function RefundPolicyNotice() {
	return (
		<section id="refunds" className="prose prose-sm mt-8 max-w-none dark:prose-invert">
			<h2>Cancellation and refunds</h2>
			<p>
				<strong>Platform service fee.</strong> When you book a service on the Zemen web
				app, you pay a platform service fee of 10% of the listed price. This fee is not
				refundable.
			</p>
			<p>
				<strong>After you pay.</strong> Contact the provider to agree on the work and
				start the service. You cannot cancel a paid booking, and the platform service fee
				is not refunded.
			</p>
			<p>
				<strong>Before you pay.</strong> You can cancel a booking that is pending or
				accepted before you pay, with no charge.
			</p>
			<p>
				<strong>Provider rejection.</strong> If a provider rejects a booking before work
				starts, the amount you paid is refunded to your Zemen wallet. You can then withdraw
				the balance to your Telebirr account.
			</p>
			<p>
				<strong>Processing time.</strong> A wallet refund is added at once. A withdrawal to
				Telebirr is processed after review, normally within 1-3 working days. You get a
				transaction record in your wallet history.
			</p>
		</section>
	);
}

/** Legal page body; the policy HTML is fetched on the server so crawlers see it. */
export function LegalView({
	slug,
	title,
	html,
	error,
}: {
	slug: PolicySlug;
	title: string;
	html: string;
	error: string | null;
}) {
	const { t } = useLocale();

	return (
		<div className="mx-auto max-w-3xl px-4 py-8">
			<ProfileBackLink href="/login" label={t("commonBack")} />
			<h1 className="admin-page-title mt-4">{title || t("legalTitle")}</h1>
			<div className="mt-4 flex flex-wrap gap-3 text-sm">
				{LINKS.map((link) => (
					<Link
						key={link.slug}
						href={link.href}
						className={link.slug === slug ? "font-semibold text-primary" : "text-muted-foreground"}
					>
						{slugLabel(link.slug, t)}
					</Link>
				))}
			</div>
			{error || !html ? (
				<p className="mt-6 text-sm text-muted-foreground">{error || t("legalNotAvailable")}</p>
			) : (
				<article
					className="prose prose-sm mt-6 max-w-none dark:prose-invert"
					dangerouslySetInnerHTML={{ __html: html }}
				/>
			)}
			{slug === "privacy" ? <AnalyticsNotice /> : null}
			{slug === "terms" && !/cancellation\s+and\s+refunds/i.test(html) ? (
				<RefundPolicyNotice />
			) : null}
		</div>
	);
}
