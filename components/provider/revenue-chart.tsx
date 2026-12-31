"use client";

import { useMemo, useState } from "react";
import {
	Area,
	AreaChart,
	Bar,
	BarChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { ChartColumnIcon, ChartSplineIcon } from "lucide-react";

import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
	MONTH_LABELS,
	type RevenueChartPoint,
} from "@/services/bookings/bookingsApi";
import { formatAmount } from "@/services/bookings/types";

type ChartType = "curve" | "column";

function monthShort(index: number): string {
	const raw = MONTH_LABELS[index] ?? "";
	if (!raw) return "";
	return raw.charAt(0) + raw.slice(1).toLowerCase();
}

function formatAxisAmount(value: number): string {
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
	if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`;
	return String(Math.round(value));
}

function niceYMax(maxY: number): number {
	if (maxY <= 0) return 100;
	const padded = maxY * 1.15;
	const limits = [
		10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000,
	];
	for (const limit of limits) {
		if (padded <= limit) return limit;
	}
	return Math.ceil(padded / 10000) * 10000;
}

export function RevenueChart({
	points,
	loading,
	year,
	currentMonthRevenue,
}: {
	points: RevenueChartPoint[];
	loading?: boolean;
	year: number;
	currentMonthRevenue: number;
}) {
	const { t } = useLocale();
	const [type, setType] = useState<ChartType>("curve");
	const yMax = useMemo(
		() => niceYMax(points.reduce((m, p) => Math.max(m, p.revenue), 0)),
		[points],
	);
	const currentMonth = new Date().getMonth();
	const currentLabel = monthShort(currentMonth);
	const peak = useMemo(
		() =>
			points.reduce(
				(best, p) => (p.revenue > best.revenue ? p : best),
				points[0] ?? { month: "", monthIndex: 0, revenue: 0 },
			),
		[points],
	);
	const yearTotal = useMemo(
		() => points.reduce((sum, p) => sum + p.revenue, 0),
		[points],
	);
	const monthlyAvg = yearTotal / 12;

	const axisTick = { fill: "#52634c", fontSize: 10, fontWeight: 600 };
	const tooltipStyle = {
		borderRadius: 8,
		borderColor: "#d7e3d2",
		fontSize: 12,
	};

	return (
		<section className="rounded-2xl border border-border/70 bg-white p-4 shadow-xs sm:p-5">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<h2 className="text-[13px] font-semibold text-foreground">
							{t("providerRevenueReport")}
						</h2>
						<span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
							{year}
						</span>
					</div>
					<div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
						<p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
							{loading
								? "…"
								: formatAmount(String(currentMonthRevenue))}
						</p>
						<span className="text-xs text-muted-foreground">
							{t("providerInMonth", { month: currentLabel })}
						</span>
					</div>
				</div>

				<div className="flex gap-1 rounded-xl border border-border/70 bg-muted/40 p-1">
					<button
						type="button"
						aria-label="Curve chart"
						aria-pressed={type === "curve"}
						onClick={() => setType("curve")}
						className={cn(
							"inline-flex size-8 items-center justify-center rounded-lg transition-colors duration-150",
							type === "curve"
								? "bg-primary text-primary-foreground"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						<ChartSplineIcon className="size-4" />
					</button>
					<button
						type="button"
						aria-label="Bar chart"
						aria-pressed={type === "column"}
						onClick={() => setType("column")}
						className={cn(
							"inline-flex size-8 items-center justify-center rounded-lg transition-colors duration-150",
							type === "column"
								? "bg-primary text-primary-foreground"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						<ChartColumnIcon className="size-4" />
					</button>
				</div>
			</div>

			<div
				className={cn(
					"mt-4 w-full",
					type === "column" ? "h-[240px] sm:h-[280px]" : "h-[190px] sm:h-[240px]",
				)}
			>
				{loading ? (
					<div className="flex h-full items-center justify-center text-sm text-muted-foreground">
						Loading chart…
					</div>
				) : (
					<ResponsiveContainer width="100%" height="100%">
						{type === "curve" ? (
							<AreaChart
								data={points}
								margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
							>
								<defs>
									<linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stopColor="#174309" stopOpacity={0.28} />
										<stop offset="100%" stopColor="#174309" stopOpacity={0} />
									</linearGradient>
								</defs>
								<CartesianGrid
									strokeDasharray="3 3"
									vertical={false}
									stroke="#e4ede0"
								/>
								<XAxis
									dataKey="month"
									tickLine={false}
									axisLine={{ stroke: "#e4ede0" }}
									tick={axisTick}
									tickFormatter={(v) => String(v).slice(0, 1)}
									interval={0}
									height={22}
								/>
								<YAxis
									domain={[0, yMax]}
									tickFormatter={formatAxisAmount}
									tickLine={false}
									axisLine={false}
									width={36}
									tick={axisTick}
								/>
								<Tooltip
									formatter={(value: number) => [
										formatAmount(String(value)),
										t("providerRevenueReport"),
									]}
									labelFormatter={(label) => String(label)}
									contentStyle={tooltipStyle}
								/>
								<Area
									type="monotone"
									dataKey="revenue"
									stroke="#174309"
									strokeWidth={2}
									fill="url(#revenueFill)"
									dot={false}
									activeDot={{ r: 4, fill: "#174309" }}
								/>
							</AreaChart>
						) : (
							<BarChart
								data={points}
								margin={{ top: 16, right: 8, left: 0, bottom: 0 }}
							>
								<CartesianGrid
									strokeDasharray="3 3"
									vertical={false}
									stroke="#e4ede0"
								/>
								<XAxis
									dataKey="month"
									tickLine={false}
									axisLine={{ stroke: "#e4ede0" }}
									tick={axisTick}
									tickFormatter={(v) => String(v).slice(0, 1)}
									interval={0}
									height={22}
								/>
								<YAxis
									domain={[0, yMax]}
									tickFormatter={formatAxisAmount}
									tickLine={false}
									axisLine={false}
									width={36}
									tick={axisTick}
								/>
								<Tooltip
									formatter={(value: number) => [
										formatAmount(String(value)),
										t("providerRevenueReport"),
									]}
									contentStyle={tooltipStyle}
								/>
								<Bar
									dataKey="revenue"
									fill="#174309"
									radius={[4, 4, 0, 0]}
									maxBarSize={28}
								/>
							</BarChart>
						)}
					</ResponsiveContainer>
				)}
			</div>

			<div className="mt-4 grid grid-cols-3 divide-x divide-border/70 rounded-xl bg-muted/40 py-2.5">
				<div className="min-w-0 px-2 text-center">
					<p className="text-[10px] font-medium text-muted-foreground">
						{t("providerPeak")} · {monthShort(peak.monthIndex)}
					</p>
					<p className="mt-0.5 truncate text-[12px] font-semibold text-foreground tabular-nums">
						{formatAmount(String(peak.revenue))}
					</p>
				</div>
				<div className="min-w-0 px-2 text-center">
					<p className="text-[10px] font-medium text-muted-foreground">
						{t("providerYearTotal")}
					</p>
					<p className="mt-0.5 truncate text-[12px] font-semibold text-foreground tabular-nums">
						{formatAmount(String(yearTotal))}
					</p>
				</div>
				<div className="min-w-0 px-2 text-center">
					<p className="text-[10px] font-medium text-muted-foreground">
						{t("providerMonthlyAvg")}
					</p>
					<p className="mt-0.5 truncate text-[12px] font-semibold text-foreground tabular-nums">
						{formatAmount(String(Math.round(monthlyAvg)))}
					</p>
				</div>
			</div>
		</section>
	);
}
