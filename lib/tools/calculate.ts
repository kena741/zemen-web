/**
 * Pure arithmetic behind the public calculators. Every figure is either typed
 * by the visitor or a published price from `PUBLISHED_PRICES`; nothing is
 * scaled by guessed multipliers (rooms, neighbourhood, experience...).
 */

/** Public prices in ETB, read on the providers' own pages on `PRICES_CHECKED`. */
export const PRICES_CHECKED = "2026-12-20";

export const PUBLISHED_PRICES = {
	standardVisit: 2500,
	deepClean: 6000,
	moveClean: 5000,
	sofaLow: 3500,
	sofaHigh: 4500,
	carpetLow: 150,
	carpetHigh: 200,
	/** The one genuine housemaid listing on Zemen Service on that date. */
	housemaidMonth: 12000,
} as const;

export type ToolValues = Record<string, number | string>;

export type ResultLine = {
	key: string;
	low: number;
	/** Set when published prices give a range instead of one figure. */
	high?: number;
	/** Plain number (visits, m²) instead of ETB. */
	plain?: boolean;
	total?: boolean;
};

export const WEEKS_PER_MONTH = 52 / 12;

export type CalculatorId =
	| "salary"
	| "cleaning"
	| "sofa"
	| "carpet"
	| "monthly"
	| "compare"
	| "maintenance";

function num(values: ToolValues, key: string): number {
	const value = Number(values[key]);
	return Number.isFinite(value) && value > 0 ? value : 0;
}

function salary(v: ToolValues): ResultLine[] {
	const daysPerMonth = num(v, "days") * WEEKS_PER_MONTH;
	const hoursPerMonth = daysPerMonth * num(v, "hours");
	const rate = num(v, "rate");
	const monthly =
		v.basis === "day" ? rate * daysPerMonth : v.basis === "hour" ? rate * hoursPerMonth : rate;
	const extras = num(v, "transport") + num(v, "meals");
	return [
		{ key: "monthlyPay", low: monthly },
		{ key: "perDay", low: daysPerMonth ? monthly / daysPerMonth : 0 },
		{ key: "perHour", low: hoursPerMonth ? monthly / hoursPerMonth : 0 },
		{ key: "extras", low: extras },
		{ key: "monthlyTotal", low: monthly + extras, total: true },
		{ key: "yearlyTotal", low: (monthly + extras) * 12 + monthly * num(v, "bonus") },
	];
}

function cleaning(v: ToolValues): ResultLine[] {
	const published =
		v.type === "deep"
			? PUBLISHED_PRICES.deepClean
			: v.type === "move"
				? PUBLISHED_PRICES.moveClean
				: PUBLISHED_PRICES.standardVisit;
	const visit = num(v, "quote") || published;
	const extras = num(v, "supplies") + num(v, "transport");
	const visits = num(v, "visits");
	return [
		{ key: "cleanerPerVisit", low: visit },
		{ key: "extrasPerVisit", low: extras },
		{ key: "costPerVisit", low: visit + extras },
		{ key: "monthlyTotal", low: (visit + extras) * visits, total: true },
	];
}

/** A visitor's own quote replaces the published range with one figure. */
function range(quote: number, low: number, high: number, quantity: number) {
	return quote
		? { low: quote * quantity }
		: { low: low * quantity, high: high * quantity };
}

function plus(base: { low: number; high?: number }, extra: number) {
	return {
		low: base.low + extra,
		...(base.high != null ? { high: base.high + extra } : {}),
	};
}

function sofa(v: ToolValues): ResultLine[] {
	const cleaningCost = range(
		num(v, "quote"),
		PUBLISHED_PRICES.sofaLow,
		PUBLISHED_PRICES.sofaHigh,
		num(v, "pieces"),
	);
	const extra = num(v, "extra");
	return [
		{ key: "sofaCleaning", ...cleaningCost },
		{ key: "extras", low: extra },
		{ key: "jobTotal", ...plus(cleaningCost, extra), total: true },
	];
}

function carpet(v: ToolValues): ResultLine[] {
	const area = num(v, "length") * num(v, "width") * num(v, "count");
	const cost = range(
		num(v, "quote"),
		PUBLISHED_PRICES.carpetLow,
		PUBLISHED_PRICES.carpetHigh,
		area,
	);
	const minimum = num(v, "minimum");
	return [
		{ key: "area", low: area, plain: true },
		{
			key: "jobTotal",
			low: area ? Math.max(cost.low, minimum) : 0,
			...(cost.high != null ? { high: area ? Math.max(cost.high, minimum) : 0 } : {}),
			total: true,
		},
	];
}

function monthly(v: ToolValues): ResultLine[] {
	const pay = num(v, "housemaid") + num(v, "nanny") + num(v, "cook");
	const visits = num(v, "visits") * num(v, "visitCost");
	const household = num(v, "meals") + num(v, "transport") + num(v, "supplies");
	const subtotal = pay + visits + household;
	const reserve = subtotal * (num(v, "reserve") / 100);
	return [
		{ key: "salaries", low: pay },
		{ key: "visitsCost", low: visits },
		{ key: "householdCosts", low: household },
		{ key: "reserveAmount", low: reserve },
		{ key: "monthlyTotal", low: subtotal + reserve, total: true },
		{ key: "yearlyTotal", low: (subtotal + reserve) * 12 },
	];
}

function compare(v: ToolValues): ResultLine[] {
	const visitCost = num(v, "visitCost") + num(v, "visitExtras");
	const partTime = visitCost * num(v, "visitsPerWeek") * WEEKS_PER_MONTH;
	const fullTime = num(v, "fullSalary") + num(v, "fullExtras");
	return [
		{ key: "partTimeMonth", low: partTime, total: true },
		{ key: "fullTimeMonth", low: fullTime, total: true },
		{ key: "difference", low: Math.abs(partTime - fullTime) },
		{ key: "breakEven", low: visitCost ? fullTime / visitCost : 0, plain: true },
	];
}

export const MAINTENANCE_TRADES = ["electrician", "plumber", "handyman", "ac", "deepClean"] as const;

function maintenance(v: ToolValues): ResultLine[] {
	const labour = MAINTENANCE_TRADES.reduce(
		(sum, trade) => sum + num(v, `${trade}Jobs`) * num(v, `${trade}Cost`),
		0,
	);
	const parts = num(v, "parts");
	const yearly = labour + parts;
	return [
		{ key: "labour", low: labour },
		{ key: "partsCost", low: parts },
		{ key: "yearlyTotal", low: yearly, total: true },
		{ key: "monthlySaving", low: yearly / 12 },
	];
}

const CALCULATORS: Record<CalculatorId, (values: ToolValues) => ResultLine[]> = {
	salary,
	cleaning,
	sofa,
	carpet,
	monthly,
	compare,
	maintenance,
};

export function calculate(id: CalculatorId, values: ToolValues): ResultLine[] {
	return CALCULATORS[id](values);
}
