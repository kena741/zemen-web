"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import {
	AirVentIcon,
	ArrowRightIcon,
	BabyIcon,
	BadgeCheckIcon,
	BriefcaseBusinessIcon,
	BrushIcon,
	CctvIcon,
	ChefHatIcon,
	ChevronDownIcon,
	CircleCheckBigIcon,
	ClipboardCheckIcon,
	DropletsIcon,
	EyeIcon,
	FileCheckIcon,
	HammerIcon,
	HeadsetIcon,
	HouseIcon,
	IdCardIcon,
	PaletteIcon,
	PhoneIcon,
	ReceiptTextIcon,
	SearchIcon,
	SprayCanIcon,
	StethoscopeIcon,
	TruckIcon,
	UserCheckIcon,
	ZapIcon,
	type LucideIcon,
} from "lucide-react";

import why1 from "@/assets/images/optimized/why_1.jpg";
import why2 from "@/assets/images/optimized/why_2.jpg";
import { BookingConfidence } from "@/components/marketing/booking-confidence";
import { ListingCard } from "@/components/marketing/listing-card";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { BRAND_NAME, homePathForMode } from "@/lib/brand";
import { enableGuestBrowse } from "@/lib/guest";
import {
	APP_STORE_URL,
	HOME_FAQS,
	PLAY_STORE_URL,
	SHORT_CODE,
	TRUST_STATS,
	WHATSAPP_URL,
} from "@/lib/marketing";
import { slugifyCategoryName } from "@/lib/seo-services";
import { cn } from "@/lib/utils";
import type { ProviderService, ServiceCategory } from "@/services/services/types";
import { useAuth } from "@/store/useAuth";

type LandingCategory = ServiceCategory & { slug?: string };

type IconItem = { icon: LucideIcon; title: string; desc?: string };

/** Hero proof points: each one is a documented Zemen process. */
const HERO_TRUST: IconItem[] = [
	{ icon: BadgeCheckIcon, title: "Verified Professionals" },
	{ icon: ReceiptTextIcon, title: "Transparent Pricing" },
	{ icon: HeadsetIcon, title: "Dedicated Support" },
];

/** Service discovery tiles. Every href is a live service page. */
const SERVICE_TILES: { label: string; href: string; icon: LucideIcon }[] = [
	{ label: "Cleaning", href: "/services/domestic-help/cleaning-service", icon: SprayCanIcon },
	{ label: "Nanny & Babysitting", href: "/services/domestic-help/babysitting", icon: BabyIcon },
	{ label: "Housemaid", href: "/services/domestic-help/housemaid", icon: HouseIcon },
	{ label: "Cooking", href: "/services/domestic-help/cooking-service", icon: ChefHatIcon },
	{ label: "Plumbing", href: "/services/maintenance/plumber", icon: DropletsIcon },
	{ label: "Electrical", href: "/services/maintenance/electrician", icon: ZapIcon },
	{ label: "AC Repair", href: "/services/maintenance/ac-repair-and-service", icon: AirVentIcon },
	{ label: "CCTV", href: "/services/technical/cctv-installation", icon: CctvIcon },
	{ label: "Moving", href: "/services/logistics/furniture-moving", icon: TruckIcon },
	{ label: "Maintenance", href: "/services/maintenance", icon: HammerIcon },
	{ label: "Beauty", href: "/services/domestic-help/makeup", icon: BrushIcon },
	{ label: "Art & Design", href: "/services/art-and-design", icon: PaletteIcon },
];

const WHY_POINTS: IconItem[] = [
	{ icon: IdCardIcon, title: "Identity Verified" },
	{ icon: ClipboardCheckIcon, title: "Skills Assessed" },
	{ icon: BriefcaseBusinessIcon, title: "Experience Verified" },
	{ icon: HeadsetIcon, title: "Ongoing Customer Support" },
];

const STEPS: IconItem[] = [
	{ icon: SearchIcon, title: "Choose a Service", desc: "Select the service you need." },
	{
		icon: UserCheckIcon,
		title: "Book a Professional",
		desc: "Choose an available, verified service provider.",
	},
	{
		icon: CircleCheckBigIcon,
		title: "Get It Done",
		desc: "Receive your service, with support available when needed.",
	},
];

/** The vetting process as practiced today (see HOME_FAQS "How are … vetted?"). */
const VERIFICATION: IconItem[] = [
	{ icon: IdCardIcon, title: "Identity Verification", desc: "We confirm who every provider is." },
	{
		icon: FileCheckIcon,
		title: "Document Verification",
		desc: "IDs and business papers are checked by our team.",
	},
	{
		icon: ClipboardCheckIcon,
		title: "Skills Assessment",
		desc: "Approved only for the services they are qualified for.",
	},
	{
		icon: BriefcaseBusinessIcon,
		title: "Experience Verification",
		desc: "Documented training or work history is verified.",
	},
	{
		icon: StethoscopeIcon,
		title: "Medical Checks, Where Required",
		desc: "Required for providers offering childcare.",
	},
	{
		icon: EyeIcon,
		title: "Ongoing Supervision",
		desc: "Performance and feedback are monitored after placement.",
	},
];

const FAQ_DEFAULT_COUNT = 6;

const SECTION_HEADING =
	"font-marketing-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-[#0f1a0c] text-balance";
const CONTAINER = "mx-auto max-w-[1200px] px-4 sm:px-6";

function FaqItem({ question, answer }: { question: string; answer: string }) {
	return (
		<details className="group border-b border-black/[0.08]">
			<summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-[17px] font-semibold text-[#0f1a0c] [&::-webkit-details-marker]:hidden">
				{question}
				<ChevronDownIcon
					className="size-5 shrink-0 text-primary transition-transform duration-200 group-open:rotate-180"
					aria-hidden
				/>
			</summary>
			<p className="pb-5 pr-8 text-base leading-relaxed text-[#3d5240]">{answer}</p>
		</details>
	);
}

export function LandingPage({
	initialCategories = [],
	initialServices = [],
	heroImage,
}: {
	initialCategories?: LandingCategory[];
	/** Server-fetched listings so they are in the initial HTML for crawlers. */
	initialServices?: ProviderService[];
	/** Server-rendered LCP image (preload + fetchPriority). */
	heroImage: ReactNode;
}) {
	const router = useRouter();
	const { user, setMode } = useAuth();
	const categories = initialCategories;
	const services = initialServices;

	useEffect(() => {
		if (user?.mode === "provider") {
			router.replace(homePathForMode("provider"));
		}
	}, [user, router]);

	function categoryHref(category: LandingCategory) {
		return `/services/${category.slug || slugifyCategoryName(category.categoryName)}`;
	}

	/** Listing links open the in-app catalog as a guest; the Link handles navigation. */
	function openService() {
		enableGuestBrowse();
		setMode("service");
	}

	const faqTop = HOME_FAQS.slice(0, FAQ_DEFAULT_COUNT);
	const faqMore = HOME_FAQS.slice(FAQ_DEFAULT_COUNT);

	return (
		<MarketingShell active="home">
			{/* ── Hero ── */}
			<section className="relative z-10 bg-white">
				<div
					className={cn(
						CONTAINER,
						"grid items-center gap-8 pt-8 pb-10 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:py-16",
					)}
				>
					<div>
						<p className="inline-flex items-center gap-2 rounded-full bg-[#eef5ea] px-3 py-1.5 text-sm font-semibold text-primary">
							<BadgeCheckIcon className="size-4" aria-hidden />
							Verified Professionals in Addis Ababa
						</p>

						<h1 className="mt-5">
							<span className="font-marketing-display block text-[clamp(2.25rem,4.6vw,3.5rem)] font-bold leading-[1.05] tracking-[-0.035em] text-primary text-balance">
								Your Home. Our Trusted Professionals.
							</span>{" "}
							<span className="mt-4 block text-[clamp(1.2rem,2.2vw,1.5rem)] font-semibold leading-snug tracking-tight text-[#0f1a0c]">
								Premium Home Services in Addis Ababa, Ethiopia
							</span>
						</h1>

						<p className="mt-3 max-w-lg text-[17px] leading-relaxed text-[#3d5240]">
							Book verified professionals for cleaning, housekeeping, cooking,
							repairs, and more.
						</p>

						<div className="mt-8 flex gap-3">
							<Link
								href="/services"
								className={cn(
									buttonVariants({ size: "lg" }),
									"h-12 flex-1 rounded-full px-5 text-base sm:flex-none sm:px-8",
								)}
							>
								Browse Services
								<ArrowRightIcon className="ml-1.5 size-4" aria-hidden />
							</Link>
							<a
								href={`tel:${SHORT_CODE}`}
								className={cn(
									buttonVariants({ variant: "outline", size: "lg" }),
									"h-12 flex-1 rounded-full border-primary/25 bg-white px-5 text-base text-primary sm:flex-none sm:px-7",
								)}
							>
								<PhoneIcon className="mr-1.5 size-4" aria-hidden />
								Call {SHORT_CODE}
							</a>
						</div>

						<ul className="mt-8 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-3">
							{HERO_TRUST.map(({ icon: Icon, title }) => (
								<li
									key={title}
									className="flex flex-col items-center gap-1.5 rounded-xl bg-[#f7faf5] px-1 py-3 text-center text-sm font-medium leading-tight text-[#142610] sm:flex-row sm:gap-2 sm:whitespace-nowrap sm:bg-transparent sm:p-0 sm:text-left sm:text-[15px]"
								>
									<Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden />
									{title}
								</li>
							))}
						</ul>
					</div>

					{/* Phones go straight from the hero to the stats and services */}
					<div className="relative mx-auto hidden aspect-square w-full sm:block sm:max-w-md lg:max-w-[600px]">
						{heroImage}
					</div>
				</div>
			</section>

			{/* ── Stats strip (TRUST_STATS are the only published figures) ── */}
			<section aria-label={`${BRAND_NAME} in numbers`} className="relative z-10 bg-[#f4f8f1]">
				<dl className={cn(CONTAINER, "grid grid-cols-3 divide-x divide-black/[0.08] py-6 sm:py-8")}>
					{TRUST_STATS.map((stat) => (
						<div key={stat.label} className="flex flex-col-reverse items-center px-2 text-center">
							<dt className="mt-1 text-sm leading-snug text-[#3d5240]">{stat.label}</dt>
							<dd className="text-[clamp(1.5rem,3.2vw,2.5rem)] font-bold leading-none tabular-nums text-primary">
								{stat.value}
							</dd>
						</div>
					))}
				</dl>
			</section>

			{/* ── Service discovery ── */}
			<section
				id="services"
				className="relative z-10 scroll-mt-20 bg-white py-12 sm:py-16 lg:py-20"
			>
				<div className={CONTAINER}>
					<div className="flex flex-wrap items-end justify-between gap-4">
						<h2 className={SECTION_HEADING}>What Can We Help You With?</h2>
						<Link
							href="/services"
							className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary"
						>
							All services
							<ArrowRightIcon className="size-4" aria-hidden />
						</Link>
					</div>

					<ul className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
						{SERVICE_TILES.map(({ label, href, icon: Icon }) => (
							<li key={href}>
								<Link
									href={href}
									className="group flex h-full min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-black/[0.08] px-2 py-4 text-center transition-colors hover:border-primary/40 hover:bg-[#f7faf5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-[#eef5ea]"
								>
									<span className="flex size-12 items-center justify-center rounded-full bg-[#eef5ea] text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
										<Icon className="size-6" strokeWidth={1.75} aria-hidden />
									</span>
									<span className="text-sm font-semibold leading-tight text-[#0f1a0c] sm:text-[15px]">
										{label}
									</span>
								</Link>
							</li>
						))}
					</ul>

					{categories.length > 0 ? (
						<nav aria-label="Service categories" className="mt-6 flex flex-wrap items-center gap-x-1 gap-y-1 text-[15px]">
							<span className="mr-2 text-[#3d5240]">Browse by category:</span>
							{categories.map((c) => (
								<Link
									key={c.id}
									href={categoryHref(c)}
									className="inline-flex min-h-10 items-center rounded-full px-3 font-semibold text-primary underline-offset-4 hover:bg-[#f3f8f0] hover:underline"
								>
									{c.categoryName}
								</Link>
							))}
						</nav>
					) : null}
				</div>
			</section>

			{/* ── Popular services ── */}
			<section className="relative z-10 border-t border-black/[0.06] bg-[#f7faf5] py-12 sm:py-16 lg:py-20">
				<div className={CONTAINER}>
					<div className="flex flex-wrap items-end justify-between gap-4">
						<h2 className={SECTION_HEADING}>Popular Services</h2>
						<Link
							href="/services"
							className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary"
						>
							See all
							<ArrowRightIcon className="size-4" aria-hidden />
						</Link>
					</div>

					{services.length === 0 ? (
						<p className="py-10 text-base text-[#3d5240]">
							Services will appear here once providers publish listings.
						</p>
					) : (
						<ul className="-mx-4 mt-8 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
							{services.map((s) => (
								<li key={s.id} className="w-[72%] max-w-[17rem] shrink-0 snap-start sm:w-auto sm:max-w-none">
									<ListingCard
										service={s}
										href={`/service/services/${s.id}`}
										onOpen={openService}
										sizes="(max-width: 640px) 72vw, (max-width: 1024px) 50vw, 290px"
									/>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			{/* ── Why Zemen Service ── */}
			<section
				id="why"
				className="relative z-10 scroll-mt-20 bg-white py-12 sm:py-16 lg:py-20"
			>
				<div className={cn(CONTAINER, "grid items-center gap-10 lg:grid-cols-2 lg:gap-16")}>
					<figure className="relative order-last aspect-[5/4] overflow-hidden rounded-2xl bg-[#e8f5e3] lg:order-first lg:aspect-square">
						<Image
							src={why1}
							alt="Zemen Service professionals in uniform: technicians, a nanny, a cook and a painter"
							fill
							loading="lazy"
							quality={70}
							sizes="(max-width: 1024px) 92vw, 570px"
							className="object-cover object-[center_62%]"
						/>
					</figure>
					<div>
						<h2 className={SECTION_HEADING}>Your Home Deserves Trusted Professionals.</h2>
						<p className="mt-4 max-w-lg text-[17px] leading-relaxed text-[#3d5240]">
							Every {BRAND_NAME} provider goes through verification and assessment
							before serving customers.
						</p>
						<ul className="mt-8 grid grid-cols-2 gap-4">
							{WHY_POINTS.map(({ icon: Icon, title }) => (
								<li key={title} className="flex items-center gap-3">
									<span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#eef5ea] text-primary">
										<Icon className="size-5" strokeWidth={1.75} aria-hidden />
									</span>
									<span className="text-base font-semibold leading-snug text-[#0f1a0c]">
										{title}
									</span>
								</li>
							))}
						</ul>
						<div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
							<Link
								href="/services"
								className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-full px-7 text-base")}
							>
								Browse Services
								<ArrowRightIcon className="ml-1.5 size-4" aria-hidden />
							</Link>
							<a
								href="#verification"
								className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
							>
								Learn about our verification process
							</a>
						</div>
					</div>
				</div>
			</section>

			{/* ── How it works ── */}
			<section
				id="how-it-works"
				className="relative z-10 scroll-mt-20 border-t border-black/[0.06] bg-[#f7faf5] py-12 sm:py-16 lg:py-20"
			>
				<div className={CONTAINER}>
					<h2 className={cn(SECTION_HEADING, "md:text-center")}>
						Book a Service in 3 Simple Steps.
					</h2>
					<ol className="relative mt-10 grid gap-6 md:grid-cols-3 md:gap-8">
						{/* Connecting line through the step icons (desktop) */}
						<span
							aria-hidden
							className="absolute top-8 right-[16.67%] left-[16.67%] hidden h-px bg-primary/25 md:block"
						/>
						{STEPS.map(({ icon: Icon, title, desc }, i) => (
							<li
								key={title}
								className="relative flex gap-4 md:flex-col md:items-center md:text-center"
							>
								<span className="relative flex size-16 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-white text-primary">
									<Icon className="size-7" strokeWidth={1.75} aria-hidden />
								</span>
								<div>
									<p className="text-sm font-semibold tabular-nums text-primary">
										Step {String(i + 1).padStart(2, "0")}
									</p>
									<h3 className="mt-1 text-lg font-semibold text-[#0f1a0c] sm:text-xl">
										{title}
									</h3>
									<p className="mt-1 text-base leading-relaxed text-[#3d5240]">{desc}</p>
								</div>
							</li>
						))}
					</ol>
				</div>
			</section>

			{/* ── Provider verification ── */}
			<section
				id="verification"
				className="relative z-10 scroll-mt-20 bg-[#174309] py-16 text-white sm:py-20"
			>
				<div className={CONTAINER}>
					<h2 className="font-marketing-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-balance">
						Verified Before They Enter Your Home.
					</h2>
					<p className="mt-3 text-[17px] text-white/85">
						Your safety and confidence come first.
					</p>
					<ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
						{VERIFICATION.map(({ icon: Icon, title, desc }) => (
							<li key={title} className="flex gap-4">
								<span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white">
									<Icon className="size-6" strokeWidth={1.75} aria-hidden />
								</span>
								<div>
									<p className="text-lg font-semibold">{title}</p>
									<p className="mt-1 text-[15px] leading-relaxed text-white/80">{desc}</p>
								</div>
							</li>
						))}
					</ul>
				</div>
			</section>

			<BookingConfidence />

			{/* ── FAQ: mirrored as FAQPage JSON-LD in app/home/page.tsx; all answers stay in the HTML ── */}
			<section
				id="faq"
				className="relative z-10 scroll-mt-20 border-t border-black/[0.06] bg-[#f7faf5] py-12 sm:py-16 lg:py-20"
			>
				<div className={cn(CONTAINER, "grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:gap-16")}>
					<div>
						<h2 className={SECTION_HEADING}>Frequently Asked Questions</h2>
						<p className="mt-3 text-base leading-relaxed text-[#3d5240]">
							Still need help? Call{" "}
							<a
								href={`tel:${SHORT_CODE}`}
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								{SHORT_CODE}
							</a>{" "}
							or{" "}
							<a
								href={WHATSAPP_URL}
								target="_blank"
								rel="noreferrer"
								className="font-semibold text-primary underline-offset-4 hover:underline"
							>
								WhatsApp us
							</a>
							.
						</p>
					</div>
					<div className="border-t border-black/[0.08]">
						{faqTop.map((faq) => (
							<FaqItem key={faq.question} {...faq} />
						))}
						{faqMore.length > 0 ? (
							<details className="group/more">
								<summary className="mt-6 inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-primary/25 bg-white px-5 text-[15px] font-semibold text-primary transition-colors hover:border-primary/50 group-open/more:hidden [&::-webkit-details-marker]:hidden">
									View all FAQs ({HOME_FAQS.length})
									<ChevronDownIcon className="size-4" aria-hidden />
								</summary>
								{faqMore.map((faq) => (
									<FaqItem key={faq.question} {...faq} />
								))}
							</details>
						) : null}
					</div>
				</div>
			</section>

			{/* ── Final call to action ── */}
			<section className="relative z-10 bg-white py-12 sm:py-16 lg:py-20">
				<div className={CONTAINER}>
					<div className="grid overflow-hidden rounded-2xl bg-[#eef5ea] lg:grid-cols-2">
						<div className="relative aspect-[16/10] lg:aspect-auto lg:min-h-[420px]">
							<Image
								src={why2}
								alt="A Zemen Service nanny with a child at home"
								fill
								loading="lazy"
								quality={65}
								sizes="(max-width: 1024px) 100vw, 600px"
								className="object-cover object-[center_35%]"
							/>
						</div>
						<div className="px-6 py-10 sm:px-10 sm:py-12 lg:self-center">
							<h2 className={SECTION_HEADING}>
								Reliable Home Services Are Just a Booking Away.
							</h2>
							<p className="mt-3 text-[17px] leading-relaxed text-[#3d5240]">
								Book verified professionals directly through {BRAND_NAME}.
							</p>
							<div className="mt-8 flex flex-wrap gap-3">
								<Link
									href="/services"
									className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-full px-7 text-base")}
								>
									Book a Service
								</Link>
								<a
									href={`tel:${SHORT_CODE}`}
									className={cn(
										buttonVariants({ variant: "outline", size: "lg" }),
										"h-12 rounded-full border-primary/25 bg-white px-5 text-base text-primary",
									)}
								>
									<PhoneIcon className="mr-1.5 size-4" aria-hidden />
									Call {SHORT_CODE}
								</a>
								<a
									href={WHATSAPP_URL}
									target="_blank"
									rel="noreferrer"
									className={cn(
										buttonVariants({ variant: "outline", size: "lg" }),
										"h-12 rounded-full border-primary/25 bg-white px-5 text-base text-primary",
									)}
								>
									WhatsApp
								</a>
							</div>
							<div className="mt-6 flex flex-wrap items-center gap-2">
								<a href={PLAY_STORE_URL} target="_blank" rel="noreferrer">
									<Image
										src="/marketing/google-play-badge.svg"
										alt="Get Zemen Service on Google Play"
										width={120}
										height={36}
										className="h-10 w-auto"
									/>
								</a>
								<a href={APP_STORE_URL} target="_blank" rel="noreferrer">
									<Image
										src="/marketing/app-store-badge.svg"
										alt="Download Zemen Service on the App Store"
										width={108}
										height={36}
										className="h-10 w-auto"
									/>
								</a>
							</div>
						</div>
					</div>
				</div>
			</section>
		</MarketingShell>
	);
}
