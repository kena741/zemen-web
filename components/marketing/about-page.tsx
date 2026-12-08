import Image from "next/image";
import Link from "next/link";
import {
	ArrowRightIcon,
	BadgeCheckIcon,
	BriefcaseBusinessIcon,
	ClipboardCheckIcon,
	ClockIcon,
	EyeIcon,
	FileCheckIcon,
	HeadsetIcon,
	IdCardIcon,
	MapPinIcon,
	NavigationIcon,
	PhoneIcon,
	ShieldCheckIcon,
	StethoscopeIcon,
	UsersIcon,
	type LucideIcon,
} from "lucide-react";

import teamPhoto from "@/assets/images/optimized/why_1.jpg";
import homePhoto from "@/assets/images/optimized/why_2.jpg";
import { buttonVariants } from "@/components/ui/button";
import { OfficeMap } from "@/components/marketing/office-map";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { BRAND_NAME } from "@/lib/brand";
import { OFFICE, SHORT_CODE, TRUST_STATS, WHATSAPP_URL } from "@/lib/marketing";
import { cn } from "@/lib/utils";

type IconItem = { icon: LucideIcon; title: string; desc?: string };

/** Merges the old mission, standards and customer-experience blocks. */
const COMMITMENTS: IconItem[] = [
	{
		icon: BadgeCheckIcon,
		title: "Professional Service",
		desc: "The same checks for every provider.",
	},
	{
		icon: ShieldCheckIcon,
		title: "Customer Safety",
		desc: "Verified providers and escrow payments.",
	},
	{
		icon: HeadsetIcon,
		title: "Reliable Support",
		desc: "Help by phone, chat and app, with follow-up.",
	},
];

/** The vetting process as practiced today (same steps as the home page). */
const VERIFICATION: IconItem[] = [
	{ icon: IdCardIcon, title: "Identity verification" },
	{ icon: FileCheckIcon, title: "Document verification" },
	{ icon: ClipboardCheckIcon, title: "Skills assessment" },
	{ icon: BriefcaseBusinessIcon, title: "Experience verification" },
	{ icon: StethoscopeIcon, title: "Medical checks, where required" },
	{ icon: EyeIcon, title: "Ongoing supervision" },
];

/** Milestones from the existing company story. No dates: none are published. */
const JOURNEY = [
	{
		title: "The Beginning",
		body: "Finding reliable help at home in Addis Ababa shouldn't feel like a gamble.",
	},
	{
		title: "Building Our Provider Network",
		body: "Cleaners, cooks, nannies, plumbers, electricians and more joined one platform.",
	},
	{
		title: "Launching Our Digital Platform",
		body: "Booking moved to our app, website and call center.",
	},
	{
		title: "Improving Customer Experience",
		body: "Customers asked for reliable quality and support when things go wrong.",
	},
	{
		title: "Where We Are Today",
		body: `${TRUST_STATS[0].value} years, ${TRUST_STATS[1].value} service providers and ${TRUST_STATS[2].value} services delivered across Addis Ababa.`,
	},
] as const;

/** Teams named in the existing company copy; no individual profiles. */
const TEAMS: IconItem[] = [
	{
		icon: HeadsetIcon,
		title: "Customer Support",
		desc: `Answers ${SHORT_CODE}, WhatsApp and Telegram.`,
	},
	{
		icon: BadgeCheckIcon,
		title: "Provider Verification",
		desc: "Checks every provider before approval.",
	},
	{
		icon: UsersIcon,
		title: "Operations",
		desc: "Runs bookings and payments.",
	},
	{
		icon: EyeIcon,
		title: "Service Supervision",
		desc: "Follows performance after placement.",
	},
];

const CONTAINER = "mx-auto max-w-[1200px] px-4 sm:px-6";
const SECTION = "scroll-mt-20 py-12 lg:py-20";
const LABEL = "text-sm font-semibold uppercase tracking-[0.12em] text-primary";
const HEADING =
	"text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-[#0f1a0c] text-balance";
const BODY = "text-[17px] leading-relaxed text-[#3d5240]";

export function AboutPage() {
	return (
		<MarketingShell active="about">
			{/* ── Hero ── */}
			<section className="bg-white">
				<div
					className={cn(
						CONTAINER,
						"grid items-center gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:py-16",
					)}
				>
					<div>
						<p className={LABEL}>About {BRAND_NAME}</p>
						<h1 className="mt-4">
							<span className="block text-[clamp(2.4rem,5vw,3.75rem)] font-bold leading-[1.05] tracking-[-0.035em] text-primary text-balance">
								Your Home. Our Responsibility.
							</span>{" "}
							<span className="mt-3 block text-[clamp(1.15rem,2vw,1.4rem)] font-semibold tracking-tight text-[#0f1a0c]">
								Home services in Addis Ababa, built on trust
							</span>
						</h1>
						<p className={cn(BODY, "mt-4 max-w-xl")}>
							{BRAND_NAME} connects families and businesses in Addis Ababa with
							verified, skilled professionals they can trust.
						</p>
						<div className="mt-8 flex gap-3">
							<Link
								href="/services"
								className={cn(
									buttonVariants({ size: "lg" }),
									"h-12 flex-1 rounded-full px-5 text-base sm:flex-none sm:px-7",
								)}
							>
								Explore Services
								<ArrowRightIcon className="ml-1.5 size-4" aria-hidden />
							</Link>
							<a
								href="#story"
								className={cn(
									buttonVariants({ variant: "outline", size: "lg" }),
									"h-12 flex-1 rounded-full border-primary/25 bg-white px-5 text-base text-primary sm:flex-none sm:px-7",
								)}
							>
								Our Story
							</a>
						</div>
					</div>
					<figure className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-[#174309] lg:aspect-[4/3]">
						<Image
							src={teamPhoto}
							alt="Zemen Service professionals in uniform: technicians, a nanny, a cook and a painter"
							fill
							priority
							quality={72}
							sizes="(max-width: 1024px) 92vw, 570px"
							className="object-cover object-[center_60%]"
						/>
					</figure>
				</div>
			</section>

			{/* ── Stats strip ── */}
			<section aria-label={`${BRAND_NAME} in numbers`} className="bg-[#f4f8f1]">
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

			{/* ── Our story ── */}
			<section id="story" className={cn(SECTION, "bg-white")}>
				<div className={cn(CONTAINER, "grid items-center gap-8 lg:grid-cols-2 lg:gap-16")}>
					<figure className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#e8f5e3] lg:aspect-[5/4]">
						<Image
							src={homePhoto}
							alt="A Zemen Service nanny caring for a child at home in Addis Ababa"
							fill
							loading="lazy"
							quality={70}
							sizes="(max-width: 1024px) 92vw, 570px"
							className="object-cover object-[center_35%]"
						/>
					</figure>
					<div>
						<p className={LABEL}>Our story</p>
						<h2 className={cn(HEADING, "mt-3")}>It Started With a Need for Reliable Help.</h2>
						<p className={cn(BODY, "mt-4")}>
							{BRAND_NAME} was created to make finding trustworthy home service
							professionals easier, safer, and more convenient for families and
							businesses in Ethiopia.
						</p>
						<p className={cn(BODY, "mt-4")}>
							We learned that people don&apos;t just need more choices. They need
							someone they can trust in their home, and support when something
							doesn&apos;t go as expected.
						</p>
					</div>
				</div>
			</section>

			{/* ── Mission and commitments ── */}
			<section id="mission" className={cn(SECTION, "bg-[#f7faf5]")}>
				<div className={CONTAINER}>
					<div className="max-w-2xl">
						<p className={LABEL}>Our mission</p>
						<h2 className={cn(HEADING, "mt-3")}>
							Raising the Standard of Home Services in Ethiopia.
						</h2>
						<p className={cn(BODY, "mt-4")}>
							We make professional home services more accessible through verified
							providers, transparent booking, and dedicated customer support.
						</p>
					</div>
					<ul className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
						{COMMITMENTS.map(({ icon: Icon, title, desc }) => (
							<li key={title} className="border-t-2 border-primary pt-6">
								<Icon className="size-7 text-primary" strokeWidth={1.75} aria-hidden />
								<h3 className="mt-4 text-xl font-semibold text-[#0f1a0c]">{title}</h3>
								<p className="mt-2 text-base leading-relaxed text-[#3d5240]">{desc}</p>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* ── Verification ── */}
			<section id="verification" className={cn(SECTION, "bg-[#174309] text-white")}>
				<div className={CONTAINER}>
					<div className="flex flex-wrap items-end justify-between gap-4">
						<h2 className="max-w-xl text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-balance">
							Verified Professionals. Greater Peace of Mind.
						</h2>
						<Link
							href="/home#verification"
							className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
						>
							Learn more
							<ArrowRightIcon className="size-4" aria-hidden />
						</Link>
					</div>
					<ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
						{VERIFICATION.map(({ icon: Icon, title }) => (
							<li key={title} className="flex flex-col gap-3">
								<span className="flex size-12 items-center justify-center rounded-xl bg-white/10">
									<Icon className="size-6" strokeWidth={1.75} aria-hidden />
								</span>
								<span className="text-base font-semibold leading-snug">{title}</span>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* ── Journey timeline ── */}
			<section id="journey" className={cn(SECTION, "bg-white")}>
				<div className={CONTAINER}>
					<p className={LABEL}>Our journey</p>
					<h2 className={cn(HEADING, "mt-3")}>The {BRAND_NAME} Journey.</h2>
					<ol className="relative mt-10 grid gap-8 border-l-2 border-primary/20 pl-6 lg:grid-cols-5 lg:gap-6 lg:border-t-2 lg:border-l-0 lg:pt-8 lg:pl-0">
						{JOURNEY.map((step, i) => (
							<li key={step.title} className="relative">
								<span
									aria-hidden
									className={cn(
										"absolute -left-[33px] top-1 size-4 rounded-full border-2 border-white lg:-top-[41px] lg:left-0",
										i === JOURNEY.length - 1 ? "bg-primary" : "bg-[#9cc48a]",
									)}
								/>
								<h3 className="text-lg font-semibold leading-snug text-[#0f1a0c]">{step.title}</h3>
								<p className="mt-2 text-base leading-relaxed text-[#3d5240]">{step.body}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			{/* ── People ── */}
			<section id="team" className={cn(SECTION, "bg-[#f7faf5]")}>
				<div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16")}>
					<div>
						<p className={LABEL}>The people behind {BRAND_NAME}</p>
						<h2 className={cn(HEADING, "mt-3")}>Real People. Real Responsibility.</h2>
						<p className={cn(BODY, "mt-4")}>
							Our own teams stand behind every booking, from first call to
							follow-up.
						</p>
					</div>
					<ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
						{TEAMS.map(({ icon: Icon, title, desc }) => (
							<li key={title} className="flex gap-4">
								<span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-primary ring-1 ring-primary/15">
									<Icon className="size-6" strokeWidth={1.75} aria-hidden />
								</span>
								<div>
									<h3 className="text-lg font-semibold text-[#0f1a0c]">{title}</h3>
									<p className="mt-1 text-base leading-relaxed text-[#3d5240]">{desc}</p>
								</div>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* ── Office ── */}
			<section id="office" className={cn(SECTION, "bg-white")}>
				<div className={cn(CONTAINER, "grid items-center gap-8 lg:grid-cols-[1fr_1.3fr] lg:gap-14")}>
					<div>
						<h2 className={HEADING}>Visit Our Office in Addis Ababa.</h2>
						<dl className="mt-8 space-y-5 text-base text-[#142610]">
							<div className="flex gap-3">
								<dt>
									<MapPinIcon className="mt-0.5 size-5 text-primary" aria-hidden />
									<span className="sr-only">Address</span>
								</dt>
								<dd>
									<address className="not-italic leading-relaxed">
										<span className="block font-semibold">{BRAND_NAME}</span>
										{OFFICE.building}, {OFFICE.city} {OFFICE.postalCode}, {OFFICE.country}
									</address>
								</dd>
							</div>
							<div className="flex gap-3">
								<dt>
									<ClockIcon className="mt-0.5 size-5 text-primary" aria-hidden />
									<span className="sr-only">Opening hours</span>
								</dt>
								{/* Matches the Google Business Profile and the LocalBusiness JSON-LD */}
								<dd>Open 24 hours, every day</dd>
							</div>
							<div className="flex gap-3">
								<dt>
									<PhoneIcon className="mt-0.5 size-5 text-primary" aria-hidden />
									<span className="sr-only">Phone</span>
								</dt>
								<dd>
									<a href={`tel:${SHORT_CODE}`} className="font-semibold text-primary underline-offset-4 hover:underline">
										{SHORT_CODE}
									</a>{" "}
									short code
								</dd>
							</div>
						</dl>
						<div className="mt-8 flex flex-wrap gap-3">
							<a
								href={OFFICE.mapsUrl}
								target="_blank"
								rel="noopener noreferrer"
								className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-full px-6 text-base")}
							>
								<NavigationIcon className="mr-1.5 size-4" aria-hidden />
								Get Directions
							</a>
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
								rel="noopener noreferrer"
								className={cn(
									buttonVariants({ variant: "outline", size: "lg" }),
									"h-12 rounded-full border-primary/25 bg-white px-5 text-base text-primary",
								)}
							>
								WhatsApp
							</a>
						</div>
					</div>
					<OfficeMap className="aspect-[4/3] w-full rounded-2xl ring-1 ring-black/[0.08] sm:aspect-[16/10]" />
				</div>
			</section>

			{/* ── Final call to action ── */}
			<section className="bg-[#174309] py-12 text-white lg:py-20">
				<div className={cn(CONTAINER, "flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between")}>
					<div className="max-w-xl">
						<h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-balance">
							Your Home Deserves Professional Care.
						</h2>
						<p className="mt-3 text-[17px] text-white/85">
							Find and book verified service professionals with {BRAND_NAME}.
						</p>
					</div>
					<div className="flex gap-3">
						<Link
							href="/services"
							className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-white px-7 text-base font-semibold text-primary transition-colors hover:bg-white/90 sm:flex-none"
						>
							Book a Service
						</Link>
						<a
							href={`tel:${SHORT_CODE}`}
							className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-white/40 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10 sm:flex-none"
						>
							<PhoneIcon className="size-4" aria-hidden />
							Call {SHORT_CODE}
						</a>
					</div>
				</div>
			</section>
		</MarketingShell>
	);
}
