import Image from "next/image";
import Link from "next/link";
import { StarIcon } from "lucide-react";

import appIcon from "@/assets/images/app_icon.png";
import { isRecurringPricingType, normalizeBillingInterval } from "@/lib/recurring";
import { cn } from "@/lib/utils";
import { formatAmount } from "@/services/bookings/types";
import type { ProviderService } from "@/services/services/types";

/** Fewer reviews than this is too thin to show as a rating. */
const MIN_REVIEWS_FOR_RATING = 3;

/** Average star rating from the listing's own review totals; null when too few reviews. */
export function listingRating(
	service: Pick<ProviderService, "reviewSum" | "reviewCount">,
): { average: number; count: number } | null {
	const count = Number(service.reviewCount ?? 0) || 0;
	const sum = Number(service.reviewSum ?? 0) || 0;
	if (count < MIN_REVIEWS_FOR_RATING || sum <= 0) return null;
	return { average: Math.min(5, sum / count), count };
}

const ETHIOPIC = /[ሀ-፿]/;
const LATIN = /[A-Za-z]/;

/**
 * The English pages show the English part of bilingual provider titles such
 * as "ሞግዚት (Nanny)". Titles in one language are shown as written.
 */
export function listingDisplayName(raw: string): string {
	const name = raw.replace(/\s+/g, " ").trim();
	const match = /^(.*?)\(\s*([^()]+?)\s*\)\s*$/.exec(name);
	if (!match) return name;
	const outside = match[1].trim();
	const inside = match[2].trim();
	if (ETHIOPIC.test(outside) && LATIN.test(inside) && !ETHIOPIC.test(inside)) return inside;
	if (ETHIOPIC.test(inside) && LATIN.test(outside) && !ETHIOPIC.test(outside)) return outside;
	return name;
}

const PERIOD_UNIT: Record<string, string> = {
	minute: "minute",
	hour: "hour",
	week: "week",
	month: "month",
	quarter: "quarter",
	year: "year",
};

/** Billing unit next to the price: "/ month" for recurring plans, "one-time" otherwise. */
export function listingPriceUnit(
	service: Pick<ProviderService, "pricingType" | "billingInterval" | "billingIntervalCount">,
): string {
	if (!isRecurringPricingType(service.pricingType)) return "one-time";
	const key = normalizeBillingInterval(service.billingInterval).toLowerCase();
	const unit = Object.entries(PERIOD_UNIT).find(([k]) => key.includes(k))?.[1] ?? "month";
	const n = service.billingIntervalCount > 1 ? service.billingIntervalCount : 1;
	return n > 1 ? `every ${n} ${unit}s` : `/ ${unit}`;
}

/**
 * One listing card for every marketing surface: photo, name, price with its
 * billing unit, a rating only when the listing has enough reviews, and a book action.
 */
export function ListingCard({
	service,
	href,
	actionLabel = "Book now",
	fallbackName = "Home service",
	sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
	onOpen,
	className,
}: {
	service: ProviderService;
	href: string;
	actionLabel?: string;
	fallbackName?: string;
	sizes?: string;
	onOpen?: () => void;
	className?: string;
}) {
	const image = service.serviceImage[0];
	const fullName = service.serviceName?.trim() || fallbackName;
	const name = listingDisplayName(fullName);
	const rating = listingRating(service);

	return (
		<Link
			href={href}
			onClick={onOpen}
			title={fullName !== name ? fullName : undefined}
			className={cn(
				"group flex h-full flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white text-left transition-colors hover:border-primary/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
				className,
			)}
		>
			<div className="relative aspect-[4/3] overflow-hidden bg-[#eef3eb]">
				{image ? (
					<Image
						src={image}
						alt={`${fullName} in Addis Ababa`}
						fill
						sizes={sizes}
						loading="lazy"
						quality={65}
						className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
					/>
				) : (
					<div className="flex size-full items-center justify-center">
						<Image src={appIcon} alt="" width={48} height={48} className="opacity-30" />
					</div>
				)}
			</div>
			<div className="flex flex-1 flex-col p-4">
				<p className="line-clamp-2 min-h-[2.75rem] text-[17px] font-semibold leading-snug text-[#0f1a0c]">
					{name}
				</p>
				{rating ? (
					<p className="mt-1 flex items-center gap-1 text-sm text-[#3d5240]">
						<StarIcon className="size-4 fill-[#c98a0b] text-[#c98a0b]" aria-hidden />
						<span className="font-semibold tabular-nums text-[#0f1a0c]">
							{rating.average.toFixed(1)}
						</span>
						<span className="tabular-nums">({rating.count})</span>
					</p>
				) : null}
				<div className="mt-auto flex items-end justify-between gap-3 pt-4">
					<p className="leading-tight">
						<span className="block text-[17px] font-bold tabular-nums text-[#0f1a0c]">
							{formatAmount(service.price)}
						</span>
						<span className="text-sm text-[#4a5a45]">{listingPriceUnit(service)}</span>
					</p>
					<span className="inline-flex h-10 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-[#1f5a0b]">
						{actionLabel}
					</span>
				</div>
			</div>
		</Link>
	);
}
