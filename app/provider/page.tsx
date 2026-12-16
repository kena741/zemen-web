"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
	CalendarIcon,
	CheckCircle2Icon,
	ChevronRightIcon,
	CircleDollarSignIcon,
	ClipboardListIcon,
	Clock3Icon,
	PlusIcon,
	WalletIcon,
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
import type { RevenueChartPoint } from "@/services/bookings/bookingsApi";
import {
	fetchOpenJobRequests,
	type ProviderJobRequest,
} from "@/services/jobs/jobsApi";
import { useAuth } from "@/store/useAuth";
import { useCachedProviderDashboard } from "@/store/useProviderCache";

/** Compact 12-bar trend for the earnings tile. */
function Sparkline({ points }: { points: RevenueChartPoint[] }) {
	const max = Math.max(...points.map((p) => p.revenue), 1);
	const currentMonth = new Date().getMonth();

	return (
		<div className="flex h-7 items-end gap-[3px]" aria-hidden>
			{points.map((p, i) => (
				<span
					key={p.month}
					className={cn(
						"flex-1 rounded-[2px]",
						i === currentMonth ? "bg-primary" : "bg-secondary",
					)}
					style={{ height: `${Math.max(10, (p.revenue / max) * 100)}%` }}
				/>
			))}
		</div>
	);
}

function MoneyValue({ amount }: { amount: string | number }) {
	const n = Number(amount);
	const full = Number.isNaN(n)
		? String(amount)
		: n.toLocaleString(undefined, { maximumFractionDigits: 2 });
	const compact = Number.isNaN(n)
		? full
		: n.toLocaleString(undefined, {
				notation: "compact",
				maximumFractionDigits: 1,
			});

	return (
		<p className="mt-3 truncate text-lg font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
			<span className="mr-1 align-baseline text-[11px] font-medium tracking-[0.08em] text-muted-foreground">
				ETB
			</span>
			{n >= 1_000_000 ? (
				<>
					<span className="sm:hidden">{compact}</span>
					<span className="hidden sm:inline">{full}</span>
				</>
			) : (
				full
			)}
		</p>
	);
}

function StatTile({
	label,
	value,
	icon: Icon,
	href,
	footer,
}: {
	label: string;
	value: React.ReactNode;
	icon: React.ComponentType<{ className?: string }>;
	href?: string;
	footer?: React.ReactNode;
}) {
	const body = (
		<>
			<div className="flex items-start justify-between gap-2">
				<p className="text-[11px] font-medium uppercase leading-tight tracking-[0.08em] text-muted-foreground">
					{label}
				</p>
				<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary/70 text-primary">
					<Icon className="size-4" />
				</span>
			</div>
			{value}
			{footer ? <div className="mt-auto pt-3">{footer}</div> : null}
		</>
	);

	const className =
		"flex flex-col rounded-2xl border border-border/70 bg-white p-4 transition-colors duration-150";

	if (href) {
		return (
			<Link
				href={href}
				className={cn(
					className,
					"group hover:border-primary/30 hover:bg-secondary/20",
				)}
			>
				{body}
			</Link>
		);
	}
	return <div className={className}>{body}</div>;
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

			<div className="px-4 pt-4 lg:px-0 lg:pt-6">
				{error ? (
					<p className="mb-3 text-sm text-destructive">{error}</p>
				) : null}

				<VerifyDocsBanner providerId={providerId} />

				{loading ? (
					<AppLoading compact />
				) : (
					<>
						<div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
							<StatTile
								label={t("providerMonthlyEarning")}
								icon={CircleDollarSignIcon}
								value={
									<MoneyValue amount={data.revenueThisMonth} />
								}
								footer={<Sparkline points={data.chartPoints} />}
							/>
							<StatTile
								label={t("providerWalletBalance")}
								icon={WalletIcon}
								href="/provider/wallet"
								value={<MoneyValue amount={wallet} />}
								footer={
									<span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors duration-150 group-hover:text-primary">
										{t("walletTitle")}
										<ChevronRightIcon
											className="size-3"
											aria-hidden
										/>
									</span>
								}
							/>
							<StatTile
								label={t("providerTotalBooking")}
								icon={ClipboardListIcon}
								href="/provider/bookings"
								value={
									<p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
										{data.totalBookings}
									</p>
								}
								footer={
									<span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors duration-150 group-hover:text-primary">
										{t("commonViewAll")}
										<ChevronRightIcon
											className="size-3"
											aria-hidden
										/>
									</span>
								}
							/>
							<StatTile
								label={t("providerTotalService")}
								icon={WrenchIcon}
								href="/provider/services"
								value={
									<p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
										{data.activeServices}
									</p>
								}
								footer={
									<span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors duration-150 group-hover:text-primary">
										{t("commonViewAll")}
										<ChevronRightIcon
											className="size-3"
											aria-hidden
										/>
									</span>
								}
							/>
						</div>

						<div className="mt-3 flex flex-wrap items-center gap-2">
							<span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-white px-2.5 py-1 text-[12px] text-muted-foreground">
								<CheckCircle2Icon
									className="size-3.5 text-primary"
									aria-hidden
								/>
								<span className="font-semibold text-foreground tabular-nums">
									{data.completedThisMonth}
								</span>
								{t("providerCompletedThisMonth")}
							</span>
							<span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-white px-2.5 py-1 text-[12px] text-muted-foreground">
								<Clock3Icon
									className="size-3.5 text-amber-600"
									aria-hidden
								/>
								<span className="font-semibold text-foreground tabular-nums">
									{data.pending}
								</span>
								{t("statusPending")}
							</span>
						</div>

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
						) : (
							<section className="mt-6">
								<div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/20 px-5 py-8 text-center">
									<span className="flex size-11 items-center justify-center rounded-full bg-secondary text-primary">
										<CalendarIcon className="size-5" aria-hidden />
									</span>
									<div>
										<p className="text-sm font-semibold text-foreground">
											{t("providerUpcomingBookings")}
										</p>
										<p className="mt-0.5 text-[13px] text-muted-foreground">
											{t("providerNoActiveBooking")}
										</p>
									</div>
									<Link
										href="/provider/services/new"
										className={cn(buttonVariants({ size: "sm" }), "mt-1")}
									>
										<PlusIcon className="size-4" aria-hidden />
										{t("providerAddService")}
									</Link>
								</div>
							</section>
						)}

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
											<JobRequestHomeCard key={job.id} job={job} />
										))}
									</div>
								)}
							</section>
						) : null}

						<section className="mt-6 lg:mt-8">
							<RevenueChart
								points={data.chartPoints}
								loading={false}
								year={data.year}
								currentMonthRevenue={data.chartMonthRevenue}
							/>
						</section>
					</>
				)}
			</div>
		</div>
	);
}
