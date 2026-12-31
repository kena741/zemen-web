import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { breadcrumbJsonLd, faqJsonLd, JsonLd, webApplicationJsonLd } from "@/components/marketing/seo-json-ld";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { ToolCalculator } from "@/components/marketing/tools/calculator";
import { ToolChecklist } from "@/components/marketing/tools/checklist";
import { SHORT_CODE } from "@/lib/marketing";
import { PRICES_CHECKED } from "@/lib/tools/calculate";
import { getTool, TOOL_SOURCES, toolPath, TOOLS } from "@/lib/tools/content";
import type { ToolDefinition, ToolField, ToolLocale } from "@/lib/tools/types";

export const HUB_COPY: Record<ToolLocale, { title: string; h1: string; description: string; intro: string; name: string }> = {
	en: {
		name: "Tools",
		title: "Free Home Service Calculators & Checklists, Ethiopia",
		h1: "Free calculators and checklists for your home",
		description: "Free tools for households in Addis Ababa: housemaid salary, cleaning, sofa and carpet cost calculators, plus hiring and moving checklists.",
		intro: "Plan a budget before you book, or prepare for an interview or a move. Every price shows where it comes from and when it was checked.",
	},
	am: {
		name: "ማስያዎች",
		title: "ነጻ የቤት አገልግሎት ማስያዎችና ዝርዝሮች",
		h1: "ለቤትዎ የሚሆኑ ነጻ ማስያዎችና ማረጋገጫ ዝርዝሮች",
		description: "ለአዲስ አበባ ቤተሰቦች ነጻ መሳሪያዎች፦ የቤት ሰራተኛ ደሞዝ፣ የጽዳት፣ የሶፋና የምንጣፍ ዋጋ ማስያ እንዲሁም የቅጥርና የቤት መቀየሪያ ዝርዝሮች።",
		intro: "ከማዘዝዎ በፊት በጀት ያቅዱ፣ ወይም ለቃለ መጠይቅና ቤት ለመቀየር ይዘጋጁ። እያንዳንዱ ዋጋ ከየት እንደመጣና መቼ እንደተረጋገጠ ይታያል።",
	},
};

const UI = {
	en: {
		home: "Home", method: "How this works", sources: "Price sources", checked: "Prices checked 20 December 2026.",
		faq: "Common questions", related: "Related tools", book: "Compare providers and book", call: `Call ${SHORT_CODE}`,
		ctaTitle: "Ready to book?", cta: "See current listings and prices on Zemen Service, or call and our team will help you.", other: "አማርኛ",
	},
	am: {
		home: "መነሻ", method: "እንዴት እንደሚሰላ", sources: "የዋጋ ምንጮች", checked: "ዋጋዎቹ የተረጋገጡት በዲሴምበር 20 ቀን 2026 ነው።",
		faq: "ተደጋጋሚ ጥያቄዎች", related: "ተዛማጅ መሳሪያዎች", book: "አቅራቢዎችን አወዳድረው ይዘዙ", call: `በ${SHORT_CODE} ይደውሉ`,
		ctaTitle: "ለማዘዝ ዝግጁ ነዎት?", cta: "ወቅታዊ ማስታወቂያዎችንና ዋጋዎችን በዘመን ሰርቪስ ይመልከቱ፣ ወይም ይደውሉ፤ ቡድናችን ያግዝዎታል።", other: "English",
	},
} as const;

const linkClass = "font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

function LanguageLink({ locale, slug }: { locale: ToolLocale; slug?: string }) {
	const other: ToolLocale = locale === "en" ? "am" : "en";
	return (
		<Link href={toolPath(other, slug)} hrefLang={other} lang={other} className={linkClass}>
			{UI[locale].other}
		</Link>
	);
}

export function ToolsHubView({ locale }: { locale: ToolLocale }) {
	const copy = HUB_COPY[locale];
	const groups = [TOOLS.filter((tool) => tool.calculator), TOOLS.filter((tool) => !tool.calculator)];
	return (
		<MarketingShell active="services">
			<JsonLd data={breadcrumbJsonLd([{ name: UI[locale].home, path: "/home" }, { name: copy.name, path: toolPath(locale) }])} />
			<main lang={locale} className="bg-white">
				<div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<MarketingBreadcrumbs items={[{ label: UI[locale].home, href: "/home" }, { label: copy.name }]} />
						<LanguageLink locale={locale} />
					</div>
					<h1 className="mt-5 max-w-3xl text-balance text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight text-[#0f1a0c]">{copy.h1}</h1>
					<p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#3d5240]">{copy.intro}</p>
					{groups.map((group, index) => (
						<ul key={index} className="mt-10 grid gap-x-10 border-t border-black/10 md:grid-cols-2">
							{group.map((tool) => (
								<li key={tool.slug} className="border-b border-black/10">
									<Link href={toolPath(locale, tool.slug)} className="group flex h-full items-start justify-between gap-4 py-5">
										<span>
											<span className="block text-lg font-semibold text-[#0f1a0c] group-hover:text-primary group-hover:underline">{tool[locale].name}</span>
											<span className="mt-1 block text-[15px] leading-relaxed text-[#3d5240]">{tool[locale].description}</span>
										</span>
										<ArrowRightIcon className="mt-1.5 size-5 shrink-0 text-primary" aria-hidden />
									</Link>
								</li>
							))}
						</ul>
					))}
				</div>
			</main>
		</MarketingShell>
	);
}

export function ToolView({ tool, locale, fieldValues = {} }: {
	tool: ToolDefinition;
	locale: ToolLocale;
	/** Starting values worked out on the server, such as live listing medians. */
	fieldValues?: Record<string, number>;
}) {
	const copy = tool[locale];
	const ui = UI[locale];
	const path = toolPath(locale, tool.slug);
	const faq = faqJsonLd(copy.faqs);
	const fields = copy.fields?.map((field): ToolField =>
		field.type === "number" && fieldValues[field.id] != null ? { ...field, value: fieldValues[field.id] } : field,
	);

	return (
		<MarketingShell active="services" mobileCta={{ label: locale === "am" ? "ይዘዙ" : "Book now", href: tool.serviceHref }}>
			<JsonLd
				data={breadcrumbJsonLd([
					{ name: ui.home, path: "/home" },
					{ name: HUB_COPY[locale].name, path: toolPath(locale) },
					{ name: copy.name, path },
				])}
			/>
			<JsonLd data={webApplicationJsonLd({ name: copy.name, description: copy.description, path, language: locale })} />
			{faq ? <JsonLd data={faq} /> : null}

			<main lang={locale} className="bg-white">
				<div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-14">
					<div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
						<MarketingBreadcrumbs
							items={[
								{ label: ui.home, href: "/home" },
								{ label: HUB_COPY[locale].name, href: toolPath(locale) },
								{ label: copy.name },
							]}
						/>
						<LanguageLink locale={locale} slug={tool.slug} />
					</div>
					<h1 className="mt-5 max-w-3xl text-balance text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight text-[#0f1a0c]">{copy.h1}</h1>
					<p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#3d5240]">{copy.intro}</p>

					<div className="mt-10">
						{tool.calculator && fields ? (
							<ToolCalculator id={tool.calculator} slug={tool.slug} locale={locale} fields={fields} />
						) : null}
						{copy.checklist ? <ToolChecklist slug={tool.slug} locale={locale} sections={copy.checklist} /> : null}
					</div>

					<div className="mt-14 grid gap-12 border-t border-black/10 pt-10 lg:grid-cols-2 print:hidden">
						<section>
							<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">{ui.method}</h2>
							<ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-[#3d5240]">
								{copy.method.map((item) => <li key={item}>{item}</li>)}
							</ul>
							{tool.sources.length ? (
								<>
									<h3 className="mt-8 text-lg font-bold text-[#0f1a0c]">{ui.sources}</h3>
									<p className="mt-2 text-[15px] text-[#3d5240]"><time dateTime={PRICES_CHECKED}>{ui.checked}</time></p>
									<ul className="mt-3 space-y-2 text-[15px] leading-relaxed">
										{tool.sources.map((id) => {
											const source = TOOL_SOURCES[id];
											return (
												<li key={id}>
													{source.href.startsWith("/") ? (
														<Link href={source.href} className={linkClass}>{source[locale]}</Link>
													) : (
														<a href={source.href} target="_blank" rel="noopener nofollow" className={linkClass}>{source[locale]}</a>
													)}
												</li>
											);
										})}
									</ul>
								</>
							) : null}
						</section>
						<section>
							<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">{ui.faq}</h2>
							<div className="mt-2 divide-y divide-black/10">
								{copy.faqs.map((item) => (
									<div key={item.question} className="py-4">
										<h3 className="text-lg font-semibold text-[#0f1a0c]">{item.question}</h3>
										<p className="mt-1.5 leading-relaxed text-[#3d5240]">{item.answer}</p>
									</div>
								))}
							</div>
						</section>
					</div>
				</div>

				<section className="bg-[#eef5ea] print:hidden">
					<div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2">
						<div>
							<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">{ui.ctaTitle}</h2>
							<p className="mt-3 max-w-md leading-relaxed text-[#3d5240]">{ui.cta}</p>
							<div className="mt-6 flex flex-wrap gap-3">
								<Link href={tool.serviceHref} className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#1f5a0b]">{ui.book}</Link>
								<a href={`tel:${SHORT_CODE}`} className="inline-flex h-12 items-center rounded-full border border-primary/30 bg-white px-6 font-semibold text-primary">{ui.call}</a>
							</div>
						</div>
						<div>
							<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">{ui.related}</h2>
							<ul className="mt-3 space-y-1">
								{tool.related.map((slug) => {
									const item = getTool(slug);
									return item ? (
										<li key={slug}>
											<Link href={toolPath(locale, slug)} className={`${linkClass} inline-flex min-h-11 items-center`}>{item[locale].name}</Link>
										</li>
									) : null;
								})}
							</ul>
						</div>
					</div>
				</section>
			</main>
		</MarketingShell>
	);
}
