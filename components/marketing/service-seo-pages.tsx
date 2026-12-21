import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon } from "lucide-react";

import { BookingConfidence } from "@/components/marketing/booking-confidence";
import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { GuestListingCard } from "@/components/marketing/guest-listing-card";
import { MarketingShell } from "@/components/marketing/site-chrome";
import {
	breadcrumbJsonLd,
	faqJsonLd,
	JsonLd,
	serviceJsonLd,
} from "@/components/marketing/seo-json-ld";
import {
	categoryIcon,
	ServiceHero,
	type ServiceHeroMedia,
} from "@/components/marketing/service-hero";
import { buttonVariants } from "@/components/ui/button";
import { BRAND_NAME } from "@/lib/brand";
import { OFFICE, SHORT_CODE, WHATSAPP_URL } from "@/lib/marketing";
import { toolPath, toolsForService } from "@/lib/tools/content";
import { pricePackages, type CategorySeoCopy } from "@/lib/seo-services";
import { cn } from "@/lib/utils";
import type {
	PublicCategory,
	PublicSubCategory,
} from "@/services/catalog/publicCatalog";
import type { ProviderService } from "@/services/services/types";
import { formatAmount } from "@/services/bookings/types";

/** Phone bar on service pages jumps to the bookable listings. */
const LISTINGS_CTA = { label: "Book now", href: "#listings" };

function BookingCta({ className }: { className?: string }) {
	return (
		<div className={cn("flex flex-wrap gap-3", className)}>
			<Link
				href="#categories"
				className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full px-6")}
			>
				Book with {BRAND_NAME}
				<ArrowRightIcon className="ml-1.5 size-4" />
			</Link>
			<a
				href={`tel:${SHORT_CODE}`}
				className={cn(
					buttonVariants({ variant: "outline", size: "lg" }),
					"h-11 rounded-full border-primary/25 px-5",
				)}
			>
				Call {SHORT_CODE}
			</a>
			<a
				href={WHATSAPP_URL}
				target="_blank"
				rel="noopener noreferrer"
				className={cn(
					buttonVariants({ variant: "outline", size: "lg" }),
					"h-11 rounded-full border-[#25D366]/40 px-5 text-[#128C7E]",
				)}
			>
				WhatsApp
			</a>
		</div>
	);
}

const GENERIC_SLUG_WORDS = new Set(["service", "services", "and", "help"]);

/** Siblings sharing a slug word come first (e.g. sofa cleaning → deep cleaning). */
function rankRelated(current: string, siblings: PublicSubCategory[]): PublicSubCategory[] {
	const words = new Set(current.split("-").filter((word) => !GENERIC_SLUG_WORDS.has(word)));
	const score = (slug: string) => slug.split("-").filter((word) => words.has(word)).length;
	return [...siblings].sort((a, b) => score(b.slug) - score(a.slug));
}

function capitalize(label: string): string {
	return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "From ETB 1,500" for the cheapest priced listing, if any. */
function fromPrice(services: ProviderService[]): string | undefined {
	const prices = services
		.map((service) => Number(String(service.price ?? "").replace(/[^0-9.]/g, "")))
		.filter((price) => Number.isFinite(price) && price > 0);
	return prices.length ? `From ${formatAmount(Math.min(...prices))}` : undefined;
}

/** Hero photo: the page's own image if set, else a listing photo. */
function heroPhotoMedia(
	copy: CategorySeoCopy,
	services: ProviderService[],
	fallback: { src: string | null; alt: string; title: string },
): ServiceHeroMedia | null {
	if (copy.heroImage) {
		return {
			kind: "image",
			src: copy.heroImage.src,
			alt: copy.heroImage.alt,
			title: copy.heroImage.caption,
			detail: fromPrice(services),
		};
	}
	return listingPhotoMedia(services, fallback);
}

/** Photo card for the hero: the first listing with a photo, else the fallback image. */
function listingPhotoMedia(
	services: ProviderService[],
	fallback: { src: string | null; alt: string; title: string },
): ServiceHeroMedia | null {
	const listing = services.find((service) => service.serviceImage[0]);
	if (listing) {
		const title = listing.serviceName || fallback.title;
		return {
			kind: "image",
			src: listing.serviceImage[0],
			alt: `${title} in Addis Ababa`,
			title,
			detail: listing.price ? formatAmount(listing.price) : undefined,
		};
	}
	return fallback.src
		? { kind: "image", src: fallback.src, alt: fallback.alt, title: fallback.title }
		: null;
}

/** Calculators and checklists that help with the service on this page. */
function RelatedTools({ path }: { path: string }) {
	const tools = toolsForService(path);
	if (!tools.length) return null;
	return (
		<section className="border-t border-primary/8 bg-white py-12 sm:py-14">
			<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
				<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">Plan before you book</h2>
				<ul className="mt-4 divide-y divide-black/10 border-y border-black/10">
					{tools.map((tool) => (
						<li key={tool.slug}>
							<Link href={toolPath("en", tool.slug)} className="group flex items-start justify-between gap-4 py-4">
								<span>
									<span className="block font-semibold text-[#0f1a0c] group-hover:text-primary group-hover:underline">{tool.en.name}</span>
									<span className="mt-1 block text-[15px] leading-relaxed text-[#3d5240]">{tool.en.description}</span>
								</span>
								<ArrowRightIcon className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
							</Link>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}

export function ServicesHubView({
	categories,
}: {
	categories: PublicCategory[];
}) {
	const crumbs = [
		{ label: "Home", href: "/home" },
		{ label: "Services" },
	];

	return (
		<MarketingShell active="services">
			<JsonLd
				data={breadcrumbJsonLd([
					{ name: "Home", path: "/home" },
					{ name: "Services", path: "/services" },
				])}
			/>
			<section className="bg-[#eef5ea] py-12 sm:py-16">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<MarketingBreadcrumbs items={crumbs} />
					<h1 className="mt-4 max-w-3xl text-[clamp(1.85rem,4vw,2.75rem)] font-bold tracking-tight text-[#0f1a0c]">
						Premium Home Services in Addis Ababa
					</h1>
					<p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#3d5240]">
						Browse trusted service categories on {BRAND_NAME}. Book verified
						professionals for cleaning, cooking, babysitting, plumbing,
						electrical, AC repair, CCTV, movers, and more across Addis Ababa.
					</p>
					<BookingCta className="mt-7" />
				</div>
			</section>

			<section id="categories" className="scroll-mt-20 bg-white py-12 sm:py-14">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Service categories
					</h2>
					<p className="mt-2 max-w-2xl text-sm text-[#52634c]">
						These categories come from active listings on {BRAND_NAME}. Open a
						category to learn more and see public services when available.
					</p>
					{categories.length === 0 ? (
						<p className="mt-8 text-sm text-muted-foreground">
							Categories will appear here once they are published.
						</p>
					) : (
						<ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{categories.map((category) => (
								<li key={category.id}>
									<Link
										href={`/services/${category.slug}`}
										className="group flex h-full items-center gap-4 rounded-2xl bg-[#f7faf5] p-4 ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_12px_32px_rgba(23,67,9,0.1)]"
									>
										<div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-[#e8f5e3]">
											{category.image ? (
												<Image
													src={category.image}
													alt={`${category.categoryName} services`}
													fill
													sizes="56px"
													loading="lazy"
													quality={65}
													className="object-cover"
												/>
											) : (
												<span className="flex size-full items-center justify-center text-xs font-semibold text-primary">
													{category.categoryName.slice(0, 1)}
												</span>
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="font-semibold text-[#0f1a0c]">
												{category.categoryName}
											</p>
											<p className="mt-0.5 text-sm text-[#52634c]">
												View {category.categoryName.toLowerCase()} in Addis
												Ababa
											</p>
										</div>
										<ArrowRightIcon className="size-4 shrink-0 text-primary transition group-hover:translate-x-0.5" />
									</Link>
								</li>
							))}
						</ul>
					)}
					<p className="mt-8 text-sm text-[#52634c]">
						Also see{" "}
						<Link
							href="/locations/addis-ababa"
							className="font-semibold text-primary underline-offset-4 hover:underline"
						>
							home services in Addis Ababa
						</Link>{" "}
						and learn{" "}
						<Link
							href="/about"
							className="font-semibold text-primary underline-offset-4 hover:underline"
						>
							about {BRAND_NAME}
						</Link>
						.
					</p>
				</div>
			</section>
		</MarketingShell>
	);
}

export function ServiceCategoryView({
	category,
	copy,
	services,
	related,
	subcategories = [],
}: {
	category: PublicCategory;
	copy: CategorySeoCopy;
	services: ProviderService[];
	related: PublicCategory[];
	subcategories?: PublicSubCategory[];
}) {
	const path = `/services/${category.slug}`;
	const crumbs = [
		{ label: "Home", href: "/home" },
		{ label: "Services", href: "/services" },
		{ label: category.categoryName },
	];
	const faqSchema = faqJsonLd(copy.faqs);

	return (
		<MarketingShell active="services" mobileCta={LISTINGS_CTA}>
			<JsonLd
				data={breadcrumbJsonLd([
					{ name: "Home", path: "/home" },
					{ name: "Services", path: "/services" },
					{ name: category.categoryName, path },
				])}
			/>
			<JsonLd
				data={serviceJsonLd({
					name: copy.h1,
					description: copy.description,
					path,
				})}
			/>
			{faqSchema ? <JsonLd data={faqSchema} /> : null}

			<ServiceHero
				crumbs={crumbs}
				heading={copy.h1}
				intro={copy.intro}
				primaryCta="Find a provider"
				chips={subcategories.slice(0, 3).map((item) => ({
					label: capitalize(item.subCategoryName),
					icon: categoryIcon(category.slug),
					href: `/services/${category.slug}/${item.slug}`,
				}))}
				media={heroPhotoMedia(copy, services, {
					src: category.image,
					alt: `${category.categoryName} services in Addis Ababa`,
					title: category.categoryName,
				})}
			/>

			{subcategories.length > 0 ? (
				<section className="border-b border-primary/8 bg-white py-10 sm:py-12">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							{category.categoryName} specialties
						</h2>
						<p className="mt-2 max-w-2xl text-sm text-[#52634c]">
							Narrow your search with focused {category.categoryName.toLowerCase()}{" "}
							services in Addis Ababa.
						</p>
						<ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
							{subcategories.map((sub) => (
								<li key={sub.id}>
									<Link
										href={`/services/${category.slug}/${sub.slug}`}
										className="flex items-center justify-between rounded-2xl bg-[#f7faf5] px-4 py-3 text-sm font-semibold text-[#0f1a0c] ring-1 ring-black/5 transition hover:bg-white hover:shadow-[0_8px_24px_rgba(23,67,9,0.08)]"
									>
										{sub.subCategoryName}
										<ArrowRightIcon className="size-4 text-primary" />
									</Link>
								</li>
							))}
						</ul>
					</div>
				</section>
			) : null}

			<section className="bg-white py-12 sm:py-14">
				<div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-2">
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							Services offered
						</h2>
						<ul className="mt-5 space-y-3">
							{copy.offered.map((item) => (
								<li
									key={item}
									className="flex items-start gap-3 text-[15px] text-[#142610]"
								>
									<span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#e8f5e3]">
										<CheckIcon
											className="size-3.5 text-primary"
											strokeWidth={2.75}
										/>
									</span>
									{item}
								</li>
							))}
						</ul>
					</div>
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							How booking works
						</h2>
						<ol className="mt-5 space-y-4 text-[15px] text-[#3d5240]">
							<li>
								<span className="font-semibold text-[#0f1a0c]">1. Choose</span>{" "}
								a verified {category.categoryName.toLowerCase()} listing.
							</li>
							<li>
								<span className="font-semibold text-[#0f1a0c]">2. Book</span> on
								the website or app, or call {SHORT_CODE}.
							</li>
							<li>
								<span className="font-semibold text-[#0f1a0c]">3. Confirm</span>{" "}
								details with support when you need help.
							</li>
						</ol>
						<p className="mt-5 text-sm text-[#52634c]">
							Serving households in{" "}
							<Link
								href="/locations/addis-ababa"
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								Addis Ababa
							</Link>
							.
						</p>
					</div>
				</div>
			</section>

			{(copy.includes?.length ||
				copy.excludes?.length ||
				copy.pricingNote) && (
				<section className="border-t border-primary/8 bg-[#f7faf5] py-10 sm:py-12">
					<div className="mx-auto grid max-w-[1200px] gap-8 px-4 sm:px-6 lg:grid-cols-3">
						{copy.includes?.length ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									What’s included
								</h2>
								<ul className="mt-3 space-y-2 text-sm text-[#3d5240]">
									{copy.includes.map((item) => (
										<li key={item} className="flex gap-2">
											<span className="text-primary">✓</span>
											{item}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{copy.excludes?.length ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									What’s not included
								</h2>
								<ul className="mt-3 space-y-2 text-sm text-[#3d5240]">
									{copy.excludes.map((item) => (
										<li key={item} className="flex gap-2">
											<span className="text-[#8a6a4a]">✕</span>
											{item}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{copy.pricingNote ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									Pricing
								</h2>
								<p className="mt-3 text-sm leading-relaxed text-[#3d5240]">
									{copy.pricingNote}
								</p>
							</div>
						) : null}
					</div>
				</section>
			)}

			<section
				id="listings"
				className="scroll-mt-20 border-y border-primary/8 bg-[#f4f8f1] py-12 sm:py-14"
			>
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Public {category.categoryName.toLowerCase()} listings
					</h2>
					<p className="mt-2 max-w-2xl text-sm text-[#52634c]">
						Approved, active listings in this category, with prices shown before you book. Sign in to book.
					</p>
					{services.length === 0 ? (
						<p className="mt-6 text-sm text-muted-foreground">
							No public listings are available in this category right now.
							Check back soon or browse other{" "}
							<Link
								href="/services"
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								service categories
							</Link>
							.
						</p>
					) : (
						<ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{services.map((service) => (
								<li key={service.id}>
									<GuestListingCard
										service={service}
										fallbackName={`${category.categoryName} service`}
									/>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			<BookingConfidence />

			{copy.faqs.length > 0 ? (
				<section className="bg-white py-12 sm:py-14">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							Frequently asked questions
						</h2>
						<ul className="mt-6 space-y-4">
							{copy.faqs.map((faq) => (
								<li
									key={faq.question}
									className="rounded-2xl bg-[#f7faf5] p-5 ring-1 ring-black/5"
								>
									<h3 className="text-[15px] font-semibold text-[#0f1a0c]">
										{faq.question}
									</h3>
									<p className="mt-2 text-sm leading-relaxed text-[#3d5240]">
										{faq.answer}
									</p>
								</li>
							))}
						</ul>
					</div>
				</section>
			) : null}

			{related.length > 0 ? (
				<section className="border-t border-primary/8 bg-[#eef5ea] py-12 sm:py-14">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							Related services
						</h2>
						<ul className="mt-6 flex flex-wrap gap-2">
							{related.map((item) => (
								<li key={item.id}>
									<Link
										href={`/services/${item.slug}`}
										className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-medium text-primary ring-1 ring-primary/15 transition hover:bg-[#e8f5e3]"
									>
										{item.categoryName}
									</Link>
								</li>
							))}
						</ul>
					</div>
				</section>
			) : null}
		</MarketingShell>
	);
}

export function ServiceSubCategoryView({
	category,
	subcategory,
	copy,
	services,
	relatedSubs,
}: {
	category: PublicCategory;
	subcategory: PublicSubCategory;
	copy: CategorySeoCopy;
	services: ProviderService[];
	relatedSubs: PublicSubCategory[];
}) {
	const path = `/services/${category.slug}/${subcategory.slug}`;
	const crumbs = [
		{ label: "Home", href: "/home" },
		{ label: "Services", href: "/services" },
		{ label: category.categoryName, href: `/services/${category.slug}` },
		{ label: subcategory.subCategoryName },
	];
	const faqSchema = faqJsonLd(copy.faqs);
	const packages = copy.packages ? pricePackages(copy.packages, services) : [];

	return (
		<MarketingShell active="services" mobileCta={LISTINGS_CTA}>
			<JsonLd
				data={breadcrumbJsonLd([
					{ name: "Home", path: "/home" },
					{ name: "Services", path: "/services" },
					{ name: category.categoryName, path: `/services/${category.slug}` },
					{ name: subcategory.subCategoryName, path },
				])}
			/>
			<JsonLd
				data={serviceJsonLd({
					name: copy.h1,
					description: copy.description,
					path,
				})}
			/>
			{faqSchema ? <JsonLd data={faqSchema} /> : null}

			{copy.hero ? (
				<ServiceHero
					crumbs={crumbs}
					location={copy.hero.location}
					slogan={copy.hero.slogan}
					heading={copy.hero.heading}
					intro={copy.hero.intro}
					primaryCta={copy.hero.primaryCta}
					chips={copy.hero.chips}
					trust={copy.hero.trust}
					media={copy.video ? { kind: "video", video: copy.video } : null}
				/>
			) : (
				<ServiceHero
					crumbs={crumbs}
					heading={copy.h1}
					intro={copy.intro}
					primaryCta="Find a provider"
					chips={rankRelated(subcategory.slug, relatedSubs).slice(0, 3).map((item) => ({
						label: capitalize(item.subCategoryName),
						icon: categoryIcon(category.slug),
						href: `/services/${category.slug}/${item.slug}`,
					}))}
					media={
						copy.video
							? { kind: "video", video: copy.video }
							: heroPhotoMedia(copy, services, {
									src: category.image,
									alt: `${subcategory.subCategoryName} in Addis Ababa`,
									title: capitalize(subcategory.subCategoryName),
								})
					}
				/>
			)}

			<section className="bg-white py-12 sm:py-14">
				<div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-2">
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							What you can book
						</h2>
						<ul className="mt-5 space-y-3">
							{copy.offered.map((item) => (
								<li
									key={item}
									className="flex items-start gap-3 text-[15px] text-[#142610]"
								>
									<span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#e8f5e3]">
										<CheckIcon
											className="size-3.5 text-primary"
											strokeWidth={2.75}
										/>
									</span>
									{item}
								</li>
							))}
						</ul>
					</div>
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							How booking works
						</h2>
						<ol className="mt-5 space-y-4 text-[15px] text-[#3d5240]">
							<li>
								<span className="font-semibold text-[#0f1a0c]">1. Choose</span>{" "}
								a verified {subcategory.subCategoryName.toLowerCase()} listing.
							</li>
							<li>
								<span className="font-semibold text-[#0f1a0c]">2. Book</span> on
								the website or app, or call {SHORT_CODE}.
							</li>
							<li>
								<span className="font-semibold text-[#0f1a0c]">3. Confirm</span>{" "}
								details with support when you need help.
							</li>
						</ol>
						<p className="mt-5 text-sm text-[#52634c]">
							Part of{" "}
							<Link
								href={`/services/${category.slug}`}
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								{category.categoryName}
							</Link>{" "}
							in{" "}
							<Link
								href="/locations/addis-ababa"
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								Addis Ababa
							</Link>
							.
						</p>
					</div>
				</div>
			</section>

			{packages.length > 0 ? (
				<section className="border-t border-primary/8 bg-white py-12 sm:py-14">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							{subcategory.subCategoryName} prices in Addis Ababa
						</h2>
						<p className="mt-2 max-w-2xl text-sm text-[#52634c]">
							Starting prices from current verified listings on {BRAND_NAME}.
						</p>
						<ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
							{packages.map((pkg) => (
								<li
									key={pkg.name}
									className="flex flex-col rounded-2xl bg-[#f7faf5] p-5 ring-1 ring-black/5"
								>
									<h3 className="text-[15px] font-semibold text-[#0f1a0c]">
										{pkg.name}
									</h3>
									<p className="mt-2 text-xs font-medium uppercase tracking-[0.08em] text-[#52634c]">
										From
									</p>
									<p className="text-xl font-bold tabular-nums text-primary">
										{formatAmount(String(pkg.fromPrice))}
									</p>
									<p className="mt-2 flex-1 text-sm leading-relaxed text-[#3d5240]">
										{pkg.description}
									</p>
									<p className="mt-3 text-xs text-[#52634c]">
										{pkg.listingCount === 1
											? "1 listing"
											: `${pkg.listingCount} listings`}
									</p>
								</li>
							))}
						</ul>
					</div>
				</section>
			) : null}

			{copy.amharic ? (
				<section lang="am" className="border-t border-primary/8 bg-[#f7faf5] py-10 sm:py-12">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-xl font-bold tracking-tight text-[#0f1a0c]">
							{copy.amharic.heading}
						</h2>
						<p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[#3d5240]">
							{copy.amharic.body}
						</p>
					</div>
				</section>
			) : null}

			{(copy.includes?.length ||
				copy.excludes?.length ||
				copy.pricingNote) && (
				<section className="border-t border-primary/8 bg-[#f7faf5] py-10 sm:py-12">
					<div className="mx-auto grid max-w-[1200px] gap-8 px-4 sm:px-6 lg:grid-cols-3">
						{copy.includes?.length ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									What’s included
								</h2>
								<ul className="mt-3 space-y-2 text-sm text-[#3d5240]">
									{copy.includes.map((item) => (
										<li key={item} className="flex gap-2">
											<span className="text-primary">✓</span>
											{item}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{copy.excludes?.length ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									What’s not included
								</h2>
								<ul className="mt-3 space-y-2 text-sm text-[#3d5240]">
									{copy.excludes.map((item) => (
										<li key={item} className="flex gap-2">
											<span className="text-[#8a6a4a]">✕</span>
											{item}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{copy.pricingNote ? (
							<div>
								<h2 className="text-lg font-bold tracking-tight text-[#0f1a0c]">
									Pricing
								</h2>
								<p className="mt-3 text-sm leading-relaxed text-[#3d5240]">
									{copy.pricingNote}
								</p>
							</div>
						) : null}
					</div>
				</section>
			)}

			<section
				id="listings"
				className="scroll-mt-20 border-y border-primary/8 bg-[#f4f8f1] py-12 sm:py-14"
			>
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Public {subcategory.subCategoryName.toLowerCase()} listings
					</h2>
					<p className="mt-2 max-w-2xl text-sm text-[#52634c]">
						Approved, active listings in this specialty, with prices shown before you book. Sign in to book.
					</p>
					{services.length === 0 ? (
						<p className="mt-6 text-sm text-muted-foreground">
							No public listings are available in this specialty right now.
							Browse the parent{" "}
							<Link
								href={`/services/${category.slug}`}
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								{category.categoryName}
							</Link>{" "}
							category or other{" "}
							<Link
								href="/services"
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								services
							</Link>
							.
						</p>
					) : (
						<ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{services.map((service) => (
								<li key={service.id}>
									<GuestListingCard
										service={service}
										fallbackName={subcategory.subCategoryName}
									/>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			<RelatedTools path={path} />

			<BookingConfidence />

			{copy.faqs.length > 0 ? (
				<section className="bg-white py-12 sm:py-14">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							Frequently asked questions
						</h2>
						<ul className="mt-6 space-y-4">
							{copy.faqs.map((faq) => (
								<li
									key={faq.question}
									className="rounded-2xl bg-[#f7faf5] p-5 ring-1 ring-black/5"
								>
									<h3 className="text-[15px] font-semibold text-[#0f1a0c]">
										{faq.question}
									</h3>
									<p className="mt-2 text-sm leading-relaxed text-[#3d5240]">
										{faq.answer}
									</p>
								</li>
							))}
						</ul>
					</div>
				</section>
			) : null}

			{category.slug === "domestic-help" && ["housemaid", "cleaning-service", "cooking-service", "babysitting"].includes(subcategory.slug) ? (
				<section className="border-t border-primary/8 bg-white py-10">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-xl font-bold">Comparing home service options?</h2>
						<p className="mt-3 text-sm leading-relaxed text-[#3d5240]">See how Zemen Service and Etalem describe their different booking models.</p>
						<Link href="/compare/etalem-alternative" className="mt-3 inline-block font-semibold text-primary underline underline-offset-4">Compare Zemen Service and Etalem</Link>
					</div>
				</section>
			) : null}

			{relatedSubs.length > 0 ? (
				<section className="border-t border-primary/8 bg-[#eef5ea] py-12 sm:py-14">
					<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							More {category.categoryName.toLowerCase()} specialties
						</h2>
						<ul className="mt-6 flex flex-wrap gap-2">
							{relatedSubs.map((item) => (
								<li key={item.id}>
									<Link
										href={`/services/${category.slug}/${item.slug}`}
										className="inline-flex rounded-full bg-white px-4 py-2 text-sm font-medium text-primary ring-1 ring-primary/15 transition hover:bg-[#e8f5e3]"
									>
										{item.subCategoryName}
									</Link>
								</li>
							))}
						</ul>
						<p className="mt-6 text-sm text-[#52634c]">
							Back to{" "}
							<Link
								href={`/services/${category.slug}`}
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								{category.categoryName}
							</Link>
							.
						</p>
					</div>
				</section>
			) : null}
		</MarketingShell>
	);
}

const ADDIS_FAQS = [
	{
		question: "Which areas of Addis Ababa does Zemen Service cover?",
		answer: `Providers on ${BRAND_NAME} work across Addis Ababa, including Bole, CMC, Kazanchis, Sarbet and Ayat. Call ${SHORT_CODE} to check availability for your neighborhood.`,
	},
	{
		question: "How do I hire a verified maid or cleaner in Addis Ababa?",
		answer: `Open the cleaning or housemaid service page on ${BRAND_NAME}, compare listings from verified providers, and book online or by calling ${SHORT_CODE}.`,
	},
	{
		question: "Can businesses and offices book through Zemen Service?",
		answer: `Yes. Offices can book cleaning, repairs, IT support, CCTV installation and other services the same way households do. Call ${SHORT_CODE} for help with a larger job.`,
	},
	{
		question: "Where is the Zemen Service office?",
		answer: `Our office is at ${OFFICE.building}, ${OFFICE.city}, Ethiopia.`,
	},
];

export function LocationAddisView({
	categories,
	services,
}: {
	categories: PublicCategory[];
	services: ProviderService[];
}) {
	return (
		<MarketingShell active="home">
			<JsonLd data={faqJsonLd(ADDIS_FAQS) ?? {}} />
			<JsonLd
				data={breadcrumbJsonLd([
					{ name: "Home", path: "/home" },
					{ name: "Addis Ababa", path: "/locations/addis-ababa" },
				])}
			/>
			<section className="bg-[#eef5ea] py-12 sm:py-16">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<MarketingBreadcrumbs
						items={[
							{ label: "Home", href: "/home" },
							{ label: "Addis Ababa" },
						]}
					/>
					<h1 className="mt-4 max-w-3xl text-[clamp(1.85rem,4vw,2.75rem)] font-bold tracking-tight text-[#0f1a0c]">
						Premium Home Services in Addis Ababa
					</h1>
					<p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#3d5240]">
						{BRAND_NAME} connects households in Addis Ababa with verified local
						professionals for cleaning, cooking, babysitting, plumbing,
						electrical work, AC repair, CCTV, movers, and more.
					</p>
					<BookingCta className="mt-7" />
				</div>
			</section>

			<section className="border-t border-primary/8 bg-white py-10">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold">Find help in your part of Addis Ababa</h2>
					<p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-[#3d5240]">Looking for help in Bole, Yeka, Kirkos, Arada, Nifas Silk-Lafto, Akaki Kality or Lemi Kura? Availability depends on the provider, service and schedule. Share your exact location when booking, or call {SHORT_CODE} to check.</p>
					<p className="mt-4 text-sm"><Link href="/services/domestic-help/housemaid" className="font-semibold text-primary underline underline-offset-4">Explore housemaid services</Link>{" · "}<Link href="/services/domestic-help/cleaning-service" className="font-semibold text-primary underline underline-offset-4">Explore cleaning services</Link>{" · "}<Link href="/research/home-service-prices-addis-ababa" className="font-semibold text-primary underline underline-offset-4">See current prices</Link></p>
				</div>
			</section>

			<section id="categories" className="scroll-mt-20 bg-white py-12 sm:py-14">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Available service categories
					</h2>
					{categories.length === 0 ? (
						<p className="mt-4 text-sm text-muted-foreground">
							Categories will appear as they are published.
						</p>
					) : (
						<ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{categories.map((category) => (
								<li key={category.id}>
									<Link
										href={`/services/${category.slug}`}
										className="flex items-center justify-between rounded-2xl bg-[#f7faf5] px-4 py-3 text-sm font-semibold text-[#0f1a0c] ring-1 ring-black/5 transition hover:bg-white"
									>
										{category.categoryName}
										<ArrowRightIcon className="size-4 text-primary" />
									</Link>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			<section className="border-t border-primary/8 bg-white py-12 sm:py-14">
				<div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-2">
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							How to book a home service in Addis Ababa
						</h2>
						<ol className="mt-5 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-[#3d5240]">
							<li>Choose a service category, such as cleaning, cooking or plumbing.</li>
							<li>Compare listings from verified providers, with prices shown before you book.</li>
							<li>
								Book on the website or the {BRAND_NAME} app, or call {SHORT_CODE} and our
								team books for you.
							</li>
							<li>The provider does the job, and our support team stays available afterward.</li>
						</ol>
					</div>
					<div>
						<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
							How providers are verified
						</h2>
						<p className="mt-5 text-[15px] leading-relaxed text-[#3d5240]">
							Before a provider can take jobs, the {BRAND_NAME} team checks their Fayda
							National ID, the documents for each service they offer, and their training or
							work history. Childcare providers also complete a medical checkup. Each
							service listing is reviewed before it is published.
						</p>
						<p className="mt-4 text-[15px] leading-relaxed text-[#3d5240]">
							Are you a professional?{" "}
							<Link
								href="/become-a-provider"
								className="font-medium text-primary underline underline-offset-4"
							>
								Become a provider
							</Link>
							.
						</p>
					</div>
				</div>
			</section>

			<section className="bg-[#eef5ea] py-12 sm:py-14">
				<div className="mx-auto max-w-3xl px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Questions about Zemen Service in Addis Ababa
					</h2>
					<div className="mt-4 divide-y divide-black/10">
						{ADDIS_FAQS.map((faq) => (
							<div key={faq.question} className="py-4">
								<h3 className="font-semibold text-[#0f1a0c]">{faq.question}</h3>
								<p className="mt-1.5 text-[15px] leading-relaxed text-[#3d5240]">
									{faq.answer}
								</p>
							</div>
						))}
					</div>
				</div>
			</section>

			<section className="border-t border-primary/8 bg-[#f4f8f1] py-12 sm:py-14">
				<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
					<h2 className="text-2xl font-bold tracking-tight text-[#0f1a0c]">
						Recent public listings
					</h2>
					{services.length === 0 ? (
						<p className="mt-4 text-sm text-muted-foreground">
							Public listings will show here when providers publish approved
							services.
						</p>
					) : (
						<ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{services.map((service) => (
								<li key={service.id}>
									<GuestListingCard
										service={service}
										sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
									/>
								</li>
							))}
						</ul>
					)}
					<p className="mt-8 text-sm text-[#52634c]">
						Explore all{" "}
						<Link
							href="/services"
							className="font-semibold text-primary underline-offset-4 hover:underline"
						>
							service categories
						</Link>{" "}
						or{" "}
						<Link
							href="/about"
							className="font-semibold text-primary underline-offset-4 hover:underline"
						>
							learn about {BRAND_NAME}
						</Link>
						.
					</p>
				</div>
			</section>
		</MarketingShell>
	);
}
