"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
	ArrowRightIcon,
	CalendarIcon,
	CheckCircle2Icon,
	ChevronRightIcon,
	Clock3Icon,
	PlusIcon,
	TrendingDownIcon,
	TrendingUpIcon,
	WrenchIcon,
} from "lucide-react";

import { UpcomingBookingCard } from "@/components/provider/booking-grid-card";
import { JobRequestHomeCard } from "@/components/provider/job-request-card";
import { ProviderHomeHeader } from "@/components/provider/mobile-chrome";
import { RevenueChart } from "@/components/provider/revenue-chart";
import { VerifyDocsBanner } from "@/components/provider/verify-docs-banner";
import { AppLoading } from "@/components/ui/app-loading";
import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { MONTH_LABELS } from "@/services/bookings/bookingsApi";
import { formatAmount } from "@/services/bookings/types";
import {
	fetchOpenJobRequests,
	type ProviderJobRequest,
} from "@/services/jobs/jobsApi";
import { useAuth } from "@/store/useAuth";
import { useCachedProviderDashboard } from "@/store/useProviderCache";

function monthShort(index: number): string {
	const raw = MONTH_LABELS[index] ?? "";
	if (!raw) return "";
	return raw.charAt(0) + raw.slice(1).toLowerCase();
}

function SectionHeader({ title, href }: { title: string; href: string }) {
	const { t } = useLocale();
	return (
		<div className="mb-3 flex items-center justify-between gap-3">
			<h2 className="text-[15px] font-semibold tracking-tight text-foreground sm:text-base">
				{title}
			</h2>
			<Link
				href={href}
				className="inline-flex items-center gap-1 text-[13px] font-medium text-primary transition-colors duration-150 hover:text-brand-ink"
			>
				{t("commonViewAll")}
				<ChevronRightIcon className="size-3.5" aria-hidden />
			</Link>
		</div>
	);
}

export default function ProviderDashboardPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const providerId = user?.provider?.id ?? user?.id ?? "";
	const year = new Date().getFullYear();
	const { data, loading, error } =
		useCachedProviderDashboard(providerId, year);
	const [jobRequestsByProvider, setJobRequestsByProvider] = useState<
		Record<string, ProviderJobRequest[]>
	>({});
	const jobRequests = providerId
		? (jobRequestsByProvider[providerId] ?? [])
		: [];
	const jobsLoading =
		providerId !== "" && !(providerId in jobRequestsByProvider);

	useEffect(() => {
		if (!providerId || providerId in jobRequestsByProvider) return;
		let cancelled = false;
		void fetchOpenJobRequests({ providerId }).then((res) => {
			if (cancelled) return;
			setJobRequestsByProvider((prev) => ({
				...prev,
				[providerId]: res.jobs.slice(0, 12),
			}));
		});
		return () => {
			cancelled = true;
		};
	}, [providerId, jobRequestsByProvider]);

	const wallet = user?.provider?.walletAmount ?? "0";
	const currentMonth = new Date().getMonth();
	const currentPoint = data.chartPoints.find(
		(p) => p.monthIndex === currentMonth,
	);
	const prevPoint = data.chartPoints.find(
		(p) => p.monthIndex === currentMonth - 1,
	);
	const prevRevenue = prevPoint?.revenue ?? 0;
	const delta =
		currentPoint && prevRevenue > 0
			? ((currentPoint.revenue - prevRevenue) / prevRevenue) * 100
			: null;

	return (
		<div className="mx-auto w-full max-w-4xl">
			<ProviderHomeHeader
				name={user?.provider?.fullName ?? user?.name ?? t("provider")}
				image={user?.provider?.profileImage}
			/>

			<div className="hidden items-end justify-between gap-4 lg:flex">
				<div>
					<p className="admin-eyebrow">{t("provider")}</p>
					<h1 className="admin-page-title mt-1">{t("navDashboard")}</h1>
					<p className="mt-2 max-w-xl text-sm text-muted-foreground">
						{t("providerDashboardSubtitle")}
					</p>
				</div>
				<Link
					href="/provider/services/new"
					className={cn(buttonVariants({ size: "sm" }), "shrink-0")}
				>
					<PlusIcon className="size-4" aria-hidden />
					{t("providerAddService")}
				</Link>
			</div>

			<div className="px-4 pt-1 pb-2 lg:px-0 lg:pt-6">
				{error ? (
					<p className="mb-3 text-sm text-destructive">{error}</p>
				) : null}

				<VerifyDocsBanner providerId={providerId} />

				{loading ? (
					<AppLoading compact />
				) : (
					<>
						<div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
							<section className="col-span-2 flex flex-col rounded-2xl bg-[#174309] p-4 text-[#f4faf0] sm:p-5">
								<div className="flex items-start justify-between gap-3">
									<p className="text-[10px] font-medium uppercase leading-tight tracking-[0.14em] text-[#cfe0c4]">
										{t("providerMonthlyEarning")} (
										{monthShort(currentMonth)})
									</p>
									{delta !== null ? (
										<span
											className={cn(
												"inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-semibold tabular-nums",
												delta >= 0
													? "text-[#9fe08a]"
													: "text-[#ffb4a8]",
											)}
										>
											{delta >= 0 ? (
												<TrendingUpIcon
													className="size-3"
													aria-hidden
												/>
											) : (
												<TrendingDownIcon
													className="size-3"
													aria-hidden
												/>
											)}
											{delta >= 0 ? "+" : ""}
											{delta.toFixed(1)}%{" "}
											{t("providerVsMonth", {
												month: monthShort(currentMonth - 1),
											})}
										</span>
									) : null}
								</div>

								<p className="mt-2 text-[28px] font-semibold leading-tight tracking-tight tabular-nums sm:text-4xl">
									{formatAmount(String(data.revenueThisMonth))}
								</p>

								<div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-white/15 pt-3.5">
									<div className="min-w-0">
										<p className="text-[11px] text-[#b9cdac]">
											{t("providerAvailableBalance")}
										</p>
										<p className="mt-0.5 truncate text-[16px] font-semibold tabular-nums">
											{formatAmount(wallet)}
										</p>
									</div>
									<Link
										href="/provider/wallet"
										className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/30 px-3 text-[12px] font-medium text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
									>
										{t("providerViewWallet")}
										<ArrowRightIcon
											className="size-3.5"
											aria-hidden
										/>
									</Link>
								</div>
							</section>

							<Link
								href="/provider/bookings"
								className="group flex flex-col rounded-2xl border border-border/70 bg-white p-4 transition-colors duration-150 hover:border-primary/30 hover:bg-secondary/20"
							>
								<div className="flex items-start justify-between gap-2">
									<p className="text-[11px] font-medium uppercase leading-tight tracking-[0.08em] text-muted-foreground">
										{t("navBookings")}
									</p>
									<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary/70 text-primary">
										<CalendarIcon className="size-4" aria-hidden />
									</span>
								</div>
								<p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
									{data.totalBookings}
								</p>
								<div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[11px] text-muted-foreground">
									<span className="inline-flex items-center gap-1">
										<CheckCircle2Icon
											className="size-3.5 text-emerald-600"
											aria-hidden
										/>
										{t("providerBookingsDone", {
											count: data.completedThisMonth,
										})}
									</span>
									<span className="inline-flex items-center gap-1">
										<Clock3Icon
											className="size-3.5 text-amber-600"
											aria-hidden
										/>
										<span className="tabular-nums">
											{data.pending}
										</span>
										<span className="lowercase">
											{t("statusPending")}
										</span>
									</span>
								</div>
							</Link>

							<Link
								href="/provider/services"
								className="group flex flex-col rounded-2xl border border-border/70 bg-white p-4 transition-colors duration-150 hover:border-primary/30 hover:bg-secondary/20"
							>
								<div className="flex items-start justify-between gap-2">
									<p className="text-[11px] font-medium uppercase leading-tight tracking-[0.08em] text-muted-foreground">
										{t("providerActiveServices")}
									</p>
									<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary/70 text-primary">
										<WrenchIcon className="size-4" aria-hidden />
									</span>
								</div>
								<p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
									{data.activeServices}
								</p>
								<span className="mt-auto inline-flex items-center gap-1 pt-2 text-[11px] font-medium text-muted-foreground transition-colors duration-150 group-hover:text-primary">
									{t("providerManageServices")}
									<ChevronRightIcon
										className="size-3"
										aria-hidden
									/>
								</span>
							</Link>
						</div>

						<section className="mt-4 lg:mt-8">
							<RevenueChart
								points={data.chartPoints}
								loading={false}
								year={data.year}
								currentMonthRevenue={data.chartMonthRevenue}
							/>
						</section>

						{data.upcoming.length > 0 ? (
							<section className="mt-6">
								<SectionHeader
									title={t("providerUpcomingBookings")}
									href="/provider/bookings/upcoming"
								/>
								<div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
									{data.upcoming.map((b) => (
										<UpcomingBookingCard key={b.id} booking={b} />
									))}
								</div>
							</section>
						) : null}

						{jobsLoading || jobRequests.length > 0 ? (
							<section className="mt-6">
								<SectionHeader
									title={t("providerJobRequestsHome")}
									href="/provider/jobs"
								/>
								{jobsLoading ? (
									<AppLoading compact />
								) : (
									<div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
										{jobRequests.map((job) => (
											<JobRequestHomeCard
												key={job.id}
												job={job}
												providerId={providerId}
											/>
										))}
									</div>
								)}
							</section>
						) : null}
					</>
				)}
			</div>
		</div>
	);
}
