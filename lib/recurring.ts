export const RECURRING_MINUTE = "MINUTE";
export const RECURRING_HOUR = "HOUR";
export const RECURRING_WEEK = "WEEK";
export const RECURRING_MONTH = "MONTH";
export const RECURRING_QUARTER = "QUARTER";
export const RECURRING_YEAR = "YEAR";

/** Production defaults when settings are empty / monthly-only seed. */
export const RECURRING_CYCLES_DEFAULT = [
	RECURRING_WEEK,
	RECURRING_MONTH,
	RECURRING_QUARTER,
	RECURRING_YEAR,
] as const;

/** All known cycles, including admin test short cycles (MINUTE/HOUR). */
export const RECURRING_CYCLES = [
	RECURRING_MINUTE,
	RECURRING_HOUR,
	...RECURRING_CYCLES_DEFAULT,
] as const;

export type RecurringCycle = (typeof RECURRING_CYCLES)[number];

export interface RecurringPaymentSettings {
	enabled: boolean;
	availableCycles: RecurringCycle[];
	paymentWindowDays: number;
}

export const RECURRING_PAYMENT_SETTINGS_DEFAULT: RecurringPaymentSettings = {
	enabled: true,
	availableCycles: [...RECURRING_CYCLES_DEFAULT],
	paymentWindowDays: 3,
};

export function isShortRecurringCycle(
	raw: string | null | undefined,
): boolean {
	const cycle = parseBillingCycle(raw);
	return cycle === RECURRING_MINUTE || cycle === RECURRING_HOUR;
}

export function parseBillingCycle(
	raw: string | null | undefined,
): RecurringCycle | null {
	switch ((raw ?? "").trim().toUpperCase()) {
		case "MINUTE":
		case "EVERY_MINUTE":
		case "MINUTES":
			return RECURRING_MINUTE;
		case "HOUR":
		case "HOURLY":
		case "HOURS":
			return RECURRING_HOUR;
		case "WEEK":
		case "WEEKLY":
			return RECURRING_WEEK;
		case "MONTH":
		case "MONTHLY":
			return RECURRING_MONTH;
		case "QUARTER":
		case "QUARTERLY":
		case "EVERY_3_MONTHS":
			return RECURRING_QUARTER;
		case "YEAR":
		case "YEARLY":
		case "ANNUAL":
			return RECURRING_YEAR;
		default:
			return null;
	}
}

export function parseRecurringPaymentSettings(
	raw: unknown,
): RecurringPaymentSettings {
	if (!raw || typeof raw !== "object") return RECURRING_PAYMENT_SETTINGS_DEFAULT;
	const map = raw as Record<string, unknown>;
	const enabled =
		map.enabled !== false && String(map.enabled).toLowerCase() !== "false";
	const cycles: RecurringCycle[] = [];
	const cyclesRaw = map.available_cycles ?? map.availableCycles;
	if (Array.isArray(cyclesRaw)) {
		for (const item of cyclesRaw) {
			const cycle = parseBillingCycle(String(item));
			if (cycle && !cycles.includes(cycle)) cycles.push(cycle);
		}
	}
	// Empty or monthly-only seed → production defaults (not test short cycles).
	if (
		cycles.length === 0 ||
		(cycles.length === 1 && cycles[0] === RECURRING_MONTH)
	) {
		return {
			enabled,
			availableCycles: [...RECURRING_CYCLES_DEFAULT],
			paymentWindowDays: paymentWindowDaysFrom(map),
		};
	}
	return {
		enabled,
		availableCycles: cycles,
		paymentWindowDays: paymentWindowDaysFrom(map),
	};
}

function paymentWindowDaysFrom(map: Record<string, unknown>): number {
	const window =
		Number.parseInt(
			String(map.payment_window_days ?? map.paymentWindowDays ?? "3"),
			10,
		) || 3;
	return window > 0 ? window : 3;
}

export function normalizeBillingInterval(raw: string | null | undefined): string {
	return parseBillingCycle(raw) ?? RECURRING_MONTH;
}

export function billingIntervalLabel(raw: string | null | undefined): string {
	switch (normalizeBillingInterval(raw)) {
		case RECURRING_MINUTE:
			return "Every minute";
		case RECURRING_HOUR:
			return "Hourly";
		case RECURRING_WEEK:
			return "Weekly";
		case RECURRING_QUARTER:
			return "Quarterly";
		case RECURRING_YEAR:
			return "Yearly";
		default:
			return "Monthly";
	}
}

export function periodNounKey(
	raw: string | null | undefined,
):
	| "cyclePeriodMinute"
	| "cyclePeriodHour"
	| "cyclePeriodWeek"
	| "cyclePeriodMonth"
	| "cyclePeriodQuarter"
	| "cyclePeriodYear" {
	switch (normalizeBillingInterval(raw)) {
		case RECURRING_MINUTE:
			return "cyclePeriodMinute";
		case RECURRING_HOUR:
			return "cyclePeriodHour";
		case RECURRING_WEEK:
			return "cyclePeriodWeek";
		case RECURRING_QUARTER:
			return "cyclePeriodQuarter";
		case RECURRING_YEAR:
			return "cyclePeriodYear";
		default:
			return "cyclePeriodMonth";
	}
}

export function addBillingInterval(
	from: Date,
	interval: string | null | undefined,
	count = 1,
): Date {
	const n = Number.isFinite(count) ? Math.max(1, Math.trunc(count)) : 1;
	const base = new Date(from);
	const addMonths = (months: number) => {
		const day = base.getUTCDate();
		base.setUTCDate(1);
		base.setUTCMonth(base.getUTCMonth() + months);
		const lastDay = new Date(
			Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0),
		).getUTCDate();
		base.setUTCDate(Math.min(day, lastDay));
		return base;
	};
	switch (normalizeBillingInterval(interval)) {
		case RECURRING_MINUTE:
			base.setTime(base.getTime() + 60_000 * n);
			return base;
		case RECURRING_HOUR:
			base.setTime(base.getTime() + 3_600_000 * n);
			return base;
		case RECURRING_WEEK:
			base.setUTCDate(base.getUTCDate() + 7 * n);
			return base;
		case RECURRING_QUARTER:
			return addMonths(3 * n);
		case RECURRING_YEAR:
			return addMonths(12 * n);
		default:
			return addMonths(n);
	}
}

export function effectiveBillingPeriodEnd(params: {
	currentPeriodStart?: string | null;
	createdAt?: string | null;
	currentPeriodEnd?: string | null;
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
}): string | null {
	if (!isShortRecurringCycle(params.billingInterval)) {
		return params.currentPeriodEnd ?? null;
	}
	const start = params.currentPeriodStart ?? params.createdAt;
	if (!start) return null;
	const date = new Date(start);
	if (Number.isNaN(date.getTime())) return null;
	return addBillingInterval(
		date,
		params.billingInterval,
		params.billingIntervalCount ?? 1,
	).toISOString();
}

export function calendarDaysUntil(end: Date | string | null | undefined): number | null {
	if (!end) return null;
	const endDate = typeof end === "string" ? new Date(end) : end;
	if (Number.isNaN(endDate.getTime())) return null;
	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const endDay = new Date(
		endDate.getFullYear(),
		endDate.getMonth(),
		endDate.getDate(),
	);
	return Math.round((endDay.getTime() - today.getTime()) / 86_400_000);
}

export function isRecurringPricingType(raw: string | null | undefined): boolean {
	return (raw ?? "").trim().toUpperCase() === "RECURRING";
}

/** Match mobile BookingModel.stampRecurringPeriodIfNeeded — seed first cycle at book time. */
export function stampRecurringPeriod(params: {
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
	from?: Date;
}): { currentPeriodStart: string; currentPeriodEnd: string; nextCycleDue: false } {
	const start = params.from ?? new Date();
	const count =
		params.billingIntervalCount != null && params.billingIntervalCount >= 1
			? params.billingIntervalCount
			: 1;
	const end = addBillingInterval(start, params.billingInterval, count);
	return {
		currentPeriodStart: start.toISOString(),
		currentPeriodEnd: end.toISOString(),
		nextCycleDue: false,
	};
}

/** Matches mobile ServiceModel.effectivePrePaymentPercent. */
export function effectivePrePaymentPercent(params: {
	pricingType?: string | null;
	prePaymentPercent?: number | null;
}): number {
	if (isRecurringPricingType(params.pricingType)) return 100;
	const pct = params.prePaymentPercent;
	if (pct == null || !Number.isFinite(pct) || pct <= 0) return 100;
	if (pct > 100) return 100;
	return pct;
}

export function dueNowAmount(params: {
	total: number;
	pricingType?: string | null;
	prePayment?: boolean;
	prePaymentPercent?: number | null;
}): number {
	const total = Math.max(0, params.total);
	if (total <= 0) return 0;
	if (isRecurringPricingType(params.pricingType)) return total;
	const pct = effectivePrePaymentPercent(params);
	return Math.round(((total * pct) / 100) * 100) / 100;
}

export function remainingAmount(total: number, dueNow: number): number {
	return Math.max(0, Math.round((total - dueNow) * 100) / 100);
}

export interface NextCycleDueInput {
	isRecurring: boolean;
	paymentCompleted: boolean;
	status?: string | null;
	nextCycleDue?: boolean;
	currentPeriodEnd?: string | null;
	paymentWindowDays?: number;
	billingInterval?: string | null;
}

const TERMINAL_RECURRING_STATUSES = new Set([
	"rejected",
	"completed",
	"adminpaid",
	"cancelled",
	"canceled",
]);

export function isRecurringBookingTerminal(
	status: string | null | undefined,
): boolean {
	return TERMINAL_RECURRING_STATUSES.has(
		(status ?? "").trim().toLowerCase().replace(/[\s_-]+/g, ""),
	);
}

export function isNextCyclePaymentDue(input: NextCycleDueInput): boolean {
	if (
		!input.isRecurring ||
		!input.paymentCompleted ||
		isRecurringBookingTerminal(input.status)
	) {
		return false;
	}
	if (input.nextCycleDue) return true;
	if (!input.currentPeriodEnd) return false;
	const end = new Date(input.currentPeriodEnd);
	if (Number.isNaN(end.getTime())) return false;
	// Short test cycles: due at period end (day window would open immediately).
	if (isShortRecurringCycle(input.billingInterval)) {
		return Date.now() >= end.getTime();
	}
	const windowDays = Math.min(
		365,
		Math.max(0, input.paymentWindowDays ?? 3),
	);
	const reminderAt = new Date(end.getTime() - windowDays * 86_400_000);
	return Date.now() >= reminderAt.getTime();
}
