import Link from "next/link";
import type { ReactNode } from "react";
import {
	CalendarCheckIcon,
	HeadsetIcon,
	ReceiptTextIcon,
	ShieldCheckIcon,
	type LucideIcon,
} from "lucide-react";

import { BRAND_NAME } from "@/lib/brand";
import { SHORT_CODE, TELEGRAM_URL, WHATSAPP_URL } from "@/lib/marketing";
import { cn } from "@/lib/utils";

const linkClass =
	"font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

/**
 * Pricing, payment, cancellation and support at a glance. Each line mirrors the
 * booking flow: listing price shown before booking, Telebirr or wallet payment
 * held in escrow, cancel while pending or accepted with the paid amount
 * refunded to the Zemen wallet.
 */
const ITEMS: { icon: LucideIcon; title: string; body: ReactNode }[] = [
	{
		icon: ReceiptTextIcon,
		title: "Clear Pricing",
		body: "See the price on every listing before you book.",
	},
	{
		icon: ShieldCheckIcon,
		title: "Secure Payments",
		body: `Pay with Telebirr or your ${BRAND_NAME} wallet, held in escrow.`,
	},
	{
		icon: CalendarCheckIcon,
		title: "Flexible Booking",
		body: "Cancel before work starts and get paid amounts back in your wallet.",
	},
	{
		icon: HeadsetIcon,
		title: "Dedicated Support",
		body: (
			<>
				Call <a href={`tel:${SHORT_CODE}`} className={linkClass}>{SHORT_CODE}</a>, or reach us on{" "}
				<a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
					WhatsApp
				</a>{" "}
				or{" "}
				<a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
					Telegram
				</a>
				.
			</>
		),
	},
];

export function BookingConfidence({
	className,
	headingId = "booking-confidence",
}: {
	className?: string;
	headingId?: string;
}) {
	return (
		<section
			aria-labelledby={headingId}
			className={cn("border-t border-black/[0.06] bg-white py-12 sm:py-16 lg:py-20", className)}
		>
			<div className="mx-auto max-w-[1200px] px-4 sm:px-6">
				<div className="flex flex-wrap items-end justify-between gap-4">
					<h2
						id={headingId}
						className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight text-[#0f1a0c]"
					>
						Book With Confidence
					</h2>
					<Link href="/legal/terms" className={cn(linkClass, "text-[15px]")}>
						Terms, payments and refunds
					</Link>
				</div>
				<ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{ITEMS.map(({ icon: Icon, title, body }) => (
						<li key={title} className="rounded-xl border border-black/[0.08] p-5">
							<Icon className="size-7 text-primary" strokeWidth={1.75} aria-hidden />
							<p className="mt-4 text-lg font-semibold text-[#0f1a0c]">{title}</p>
							<p className="mt-1 text-[15px] leading-relaxed text-[#3d5240]">{body}</p>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
