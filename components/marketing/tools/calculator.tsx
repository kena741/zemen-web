"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckIcon, Share2Icon } from "lucide-react";

import { trackEvent } from "@/lib/analytics";
import { calculate, type CalculatorId, type ToolValues } from "@/lib/tools/calculate";
import type { ToolField, ToolLocale } from "@/lib/tools/types";
import { cn } from "@/lib/utils";

const LINE_LABELS: Record<string, Record<ToolLocale, string>> = {
	monthlyPay: { en: "Pay per month", am: "ክፍያ በወር" },
	perDay: { en: "Per working day", am: "በአንድ የስራ ቀን" },
	perHour: { en: "Per working hour", am: "በአንድ የስራ ሰዓት" },
	extras: { en: "Extras", am: "ተጨማሪ ወጪ" },
	monthlyTotal: { en: "Total per month", am: "ጠቅላላ በወር" },
	yearlyTotal: { en: "Total per year", am: "ጠቅላላ በዓመት" },
	cleanerPerVisit: { en: "Cleaning per visit", am: "ጽዳት በአንድ ጊዜ" },
	extrasPerVisit: { en: "Supplies and transport per visit", am: "ዕቃና ትራንስፖርት በአንድ ጊዜ" },
	costPerVisit: { en: "Cost per visit", am: "ወጪ በአንድ ጊዜ" },
	sofaCleaning: { en: "Sofa cleaning", am: "የሶፋ ጽዳት" },
	jobTotal: { en: "Estimated total", am: "ጠቅላላ ግምት" },
	area: { en: "Area (m²)", am: "ስፋት (ካሬ ሜትር)" },
	salaries: { en: "Salaries", am: "ደሞዝ" },
	visitsCost: { en: "Cleaner visits", am: "የጽዳት ጉብኝት" },
	householdCosts: { en: "Meals, transport and supplies", am: "ምግብ፣ ትራንስፖርትና ዕቃ" },
	reserveAmount: { en: "Reserve", am: "መጠባበቂያ" },
	partTimeMonth: { en: "Part-time per month", am: "ከፊል ጊዜ በወር" },
	fullTimeMonth: { en: "Full-time per month", am: "ሙሉ ጊዜ በወር" },
	difference: { en: "Difference per month", am: "ልዩነት በወር" },
	breakEven: { en: "Visits per month that cost the same as full-time", am: "ከሙሉ ጊዜ ጋር የሚተካከል የጉብኝት ብዛት በወር" },
	labour: { en: "Work", am: "የስራ ዋጋ" },
	partsCost: { en: "Parts and materials", am: "መለዋወጫና ዕቃ" },
	monthlySaving: { en: "Set aside per month", am: "በየወሩ የሚቀመጥ" },
};

const UI: Record<ToolLocale, Record<"result" | "share" | "copied" | "estimate" | "inputs", string>> = {
	en: {
		inputs: "Your details",
		result: "Your estimate",
		share: "Share this result",
		copied: "Link copied",
		estimate: "An estimate for planning, not a quote. The provider sets the final price.",
	},
	am: {
		inputs: "የእርስዎ መረጃ",
		result: "የእርስዎ ግምት",
		share: "ውጤቱን ያጋሩ",
		copied: "ሊንኩ ተቀድቷል",
		estimate: "ይህ ለዕቅድ የሚረዳ ግምት እንጂ የመጨረሻ ዋጋ አይደለም። የመጨረሻውን ዋጋ አገልግሎት ሰጪው ይወስናል።",
	},
};

type CalculatorProps = {
	id: CalculatorId;
	slug: string;
	locale: ToolLocale;
	fields: ToolField[];
};

function defaults(fields: ToolField[]): Record<string, string> {
	return Object.fromEntries(fields.map((field) => [field.id, String(field.value)]));
}

/** Values from a shared link. Anything that does not fit the field is ignored. */
function fromQuery(fields: ToolField[], params: URLSearchParams): Record<string, string> {
	const values = defaults(fields);
	for (const field of fields) {
		const raw = params.get(field.id);
		if (raw == null || raw === "") continue;
		if (field.type === "select") {
			if (field.options.some((option) => option.value === raw)) values[field.id] = raw;
			continue;
		}
		const number = Number(raw);
		if (Number.isFinite(number)) values[field.id] = String(clamp(field, number));
	}
	return values;
}

function clamp(field: Extract<ToolField, { type: "number" }>, value: number): number {
	return Math.min(field.max ?? Infinity, Math.max(field.min ?? 0, value));
}

function format(value: number, plain?: boolean): string {
	return value.toLocaleString("en", { maximumFractionDigits: plain ? 1 : 0 });
}

function Calculator({ id, slug, locale, fields, initial }: CalculatorProps & { initial: Record<string, string> }) {
	const [values, setValues] = useState(initial);
	const [copied, setCopied] = useState(false);
	const ui = UI[locale];

	const numeric: ToolValues = Object.fromEntries(
		fields.map((field) => [
			field.id,
			field.type === "number" ? clamp(field, Number(values[field.id]) || 0) : values[field.id],
		]),
	);
	const lines = calculate(id, numeric);

	function update(fieldId: string, value: string) {
		setCopied(false);
		setValues((current) => ({ ...current, [fieldId]: value }));
	}

	async function share() {
		const query = new URLSearchParams(fields.map((field) => [field.id, String(numeric[field.id])]));
		const url = `${window.location.origin}${window.location.pathname}?${query}`;
		trackEvent("tool_share", { tool: slug });
		if (navigator.share) {
			try {
				await navigator.share({ title: document.title, url });
				return;
			} catch (error) {
				if (error instanceof DOMException && error.name === "AbortError") return;
			}
		}
		try {
			await navigator.clipboard.writeText(url);
			setCopied(true);
		} catch {
			window.prompt(ui.share, url);
		}
	}

	const inputClass =
		"h-11 w-full rounded-lg border border-black/15 bg-white px-3 text-base text-[#0f1a0c] outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30";

	return (
		<div className="grid items-start gap-8 lg:grid-cols-[1.25fr_1fr]">
			<form onSubmit={(event) => event.preventDefault()} aria-label={ui.inputs}>
				<div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
					{fields.map((field) => {
						const inputId = `${slug}-${field.id}`;
						return (
							<div key={field.id}>
								<label htmlFor={inputId} className="block text-[15px] font-medium text-[#0f1a0c]">
									{field.label}
									{field.type === "number" && field.unit ? (
										<span className="font-normal text-[#52634c]"> ({field.unit})</span>
									) : null}
								</label>
								{field.type === "select" ? (
									<select
										id={inputId}
										value={values[field.id]}
										onChange={(event) => update(field.id, event.target.value)}
										className={cn(inputClass, "mt-1.5")}
									>
										{field.options.map((option) => (
											<option key={option.value} value={option.value}>
												{option.label}
											</option>
										))}
									</select>
								) : (
									<input
										id={inputId}
										type="number"
										inputMode="decimal"
										min={field.min}
										max={field.max}
										step="any"
										value={values[field.id]}
										onChange={(event) => update(field.id, event.target.value)}
										aria-describedby={field.help ? `${inputId}-help` : undefined}
										className={cn(inputClass, "mt-1.5")}
									/>
								)}
								{field.help ? (
									<p id={`${inputId}-help`} className="mt-1.5 text-sm leading-snug text-[#52634c]">
										{field.help}
									</p>
								) : null}
							</div>
						);
					})}
				</div>
			</form>

			<section aria-label={ui.result} className="rounded-2xl bg-[#13452A] p-5 text-white sm:p-6 lg:sticky lg:top-24">
				<h2 className="text-lg font-semibold">{ui.result}</h2>
				<dl className="mt-4 divide-y divide-white/15" aria-live="polite">
					{lines.map((line) => (
						<div
							key={line.key}
							className={cn(
								"flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3",
								line.total ? "text-xl font-bold" : "text-[15px] text-white/90",
							)}
						>
							<dt>{LINE_LABELS[line.key][locale]}</dt>
							<dd className="tabular-nums">
								{line.plain ? "" : "ETB "}
								{format(line.low, line.plain)}
								{line.high != null && line.high !== line.low ? ` – ${format(line.high, line.plain)}` : ""}
							</dd>
						</div>
					))}
				</dl>
				<p className="mt-3 text-sm leading-relaxed text-white/80">{ui.estimate}</p>
				<button
					type="button"
					onClick={share}
					className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-[#13452A] hover:bg-white/90"
				>
					{copied ? <CheckIcon className="size-4" aria-hidden /> : <Share2Icon className="size-4" aria-hidden />}
					<span aria-live="polite">{copied ? ui.copied : ui.share}</span>
				</button>
			</section>
		</div>
	);
}

function CalculatorFromUrl(props: CalculatorProps) {
	const params = useSearchParams();
	return <Calculator {...props} initial={fromQuery(props.fields, new URLSearchParams(params))} />;
}

/** The fallback is the working calculator with defaults, so it is in the server HTML. */
export function ToolCalculator(props: CalculatorProps) {
	return (
		<Suspense fallback={<Calculator {...props} initial={defaults(props.fields)} />}>
			<CalculatorFromUrl {...props} />
		</Suspense>
	);
}
