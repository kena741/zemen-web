"use client";

import { useLocale } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/messages/en";
import { RefreshCwIcon } from "lucide-react";
import {
	normalizeBillingInterval,
	RECURRING_HOUR,
	RECURRING_MINUTE,
	RECURRING_QUARTER,
	RECURRING_WEEK,
	RECURRING_YEAR,
} from "@/lib/recurring";
import { cn } from "@/lib/utils";

function intervalKey(interval?: string | null): MessageKey {
	switch (normalizeBillingInterval(interval)) {
		case RECURRING_MINUTE:
			return "recurringEveryMinute";
		case RECURRING_HOUR:
			return "recurringHourly";
		case RECURRING_WEEK:
			return "recurringWeekly";
		case RECURRING_QUARTER:
			return "recurringQuarterly";
		case RECURRING_YEAR:
			return "recurringYearly";
		default:
			return "recurringMonthly";
	}
}

export function RecurringBadge({
	interval,
	count,
	className,
}: {
	interval?: string | null;
	count?: number | null;
	className?: string;
}) {
	const { t } = useLocale();
	const intervalLabel = t(intervalKey(interval));
	const everyLabel = count && count > 1 ? t("recurringEvery", { count }) : null;
	const accessibleLabel = [
		t("recurringLabel"),
		intervalLabel,
		everyLabel,
	].filter(Boolean).join(" ");
	return (
		<span
			aria-label={accessibleLabel}
			title={accessibleLabel}
			className={cn(
				"inline-flex h-7 items-center gap-1.5 rounded-full border border-primary/20 bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground shadow-sm",
				className,
			)}
		>
			<RefreshCwIcon className="size-3.5 shrink-0" strokeWidth={2.2} aria-hidden />
			<span className="capitalize">{intervalLabel}</span>
			{everyLabel ? (
				<span className="border-l border-white/30 pl-1.5 text-white/80">
					{everyLabel}
				</span>
			) : null}
		</span>
	);
}
