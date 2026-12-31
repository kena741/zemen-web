"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
	CalendarDaysIcon,
	ChevronRightIcon,
	ClipboardListIcon,
	ImageIcon,
	PlusIcon,
	SearchIcon,
} from "lucide-react";

import { Skeleton } from "@/components/mobile/primitives";
import { Button } from "@/components/ui/button";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatAmount } from "@/services/bookings/types";
import { formatJobDate, jobDisplayFromRow } from "@/services/jobs/jobsApi";
import { useAuth } from "@/store/useAuth";
import { useCachedRequests } from "@/store/useCustomerCache";

export default function RequestsPage() {
	const { t } = useLocale();
	const router = useRouter();
	const { user } = useAuth();
	const customerKey = user?.id ?? "";
	const { data: jobs, loading, error } = useCachedRequests(customerKey);
	const [query, setQuery] = useState("");
	const [lightbox, setLightbox] = useState<{
		images: string[];
		index: number;
	} | null>(null);

	const items = useMemo(() => {
		const mapped = jobs.map((row) =>
			jobDisplayFromRow(row as Record<string, unknown>),
		);
		const q = query.trim().toLowerCase();
		if (!q) return mapped;
		return mapped.filter((job) => {
			const hay = [job.title, job.description, job.categoryName, job.price]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return hay.includes(q);
		});
	}, [jobs, query]);

	return (
		<div className="mx-auto flex min-h-[min(100dvh,56rem)] max-w-lg flex-col px-4 pt-4 pb-28 md:px-6 md:pt-8 md:pb-8">
			<header className="mb-5 flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1 className="text-[22px] font-bold tracking-tight text-foreground">
						{t("requestsTitle")}
					</h1>
					<p className="mt-1 text-[13px] leading-snug text-muted-foreground">
						{t("requestsSubtitle")}
					</p>
				</div>
				<Button
					type="button"
					onClick={() => router.push("/service/requests/new")}
					className="hidden h-10 shrink-0 gap-2 rounded-xl md:inline-flex"
				>
					<PlusIcon aria-hidden className="size-4" />
					{t("requestAddRequest")}
				</Button>
			</header>

			<label className="relative mb-4 block">
				<span className="sr-only">{t("requestSearchPlaceholder")}</span>
				<SearchIcon
					aria-hidden
					className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder={t("requestSearchPlaceholder")}
					className="h-11 w-full rounded-xl border border-border/70 bg-white py-2 pr-4 pl-10 text-[14px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
				/>
			</label>

			{error ? (
				<p role="alert" className="mb-3 text-sm text-destructive">
					{error}
				</p>
			) : null}

			<div aria-busy={loading} className="flex-1">
				{loading ? (
					<div
						role="status"
						aria-label={t("commonLoading")}
						className="space-y-3"
					>
						{Array.from({ length: 3 }, (_, index) => (
							<div
								key={index}
								className="overflow-hidden rounded-2xl border border-border/70 bg-white"
							>
								<div className="flex gap-3 p-3.5">
									<Skeleton className="size-[76px] shrink-0 rounded-xl" />
									<div className="min-w-0 flex-1 space-y-3 py-1">
										<div className="flex items-center justify-between gap-3">
											<Skeleton className="h-4 w-2/3" />
											<Skeleton className="h-5 w-16 rounded-full" />
										</div>
										<Skeleton className="h-3 w-1/3" />
										<Skeleton className="h-3 w-full" />
									</div>
								</div>
								<div className="flex justify-between border-t border-border/60 px-3.5 py-3">
									<Skeleton className="h-3 w-1/3" />
									<Skeleton className="h-3 w-1/4" />
								</div>
							</div>
						))}
					</div>
				) : items.length === 0 ? (
					<div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-white px-6 py-10 text-center">
						<span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
							<ClipboardListIcon aria-hidden className="size-5" />
						</span>
						<p className="mt-4 text-[15px] font-semibold text-foreground">
							{query.trim()
								? t("bookingsNoMatchFilters")
								: t("requestNoJobRequests")}
						</p>
						{!query.trim() ? (
							<p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
								{t("requestNewSubtitle")}
							</p>
						) : null}
					</div>
				) : (
					<ul className="space-y-3">
						{items.map((job) => {
							const statusLabel = job.accepted
								? t("statusAccepted")
								: job.status === "rejected"
									? t("statusRejected")
									: t("requestOpenForBids");
							const statusClass = job.accepted
								? "bg-primary/10 text-primary"
								: job.status === "rejected"
									? "bg-muted text-muted-foreground"
									: "bg-[#eef5e8] text-primary";
							const bidLabel =
								job.bidList.length === 1
									? t("requestBidCountOne")
									: t("requestBidCount", { count: job.bidList.length });

							return (
								<li
									key={job.id}
									className="overflow-hidden rounded-2xl border border-border/70 bg-white transition-shadow hover:shadow-sm"
								>
									<div className="flex items-stretch gap-3 p-3.5">
										{job.imageUrls.length > 0 ? (
											<button
												type="button"
												aria-label={t("requestViewPhotos")}
												onClick={() =>
													setLightbox({ images: job.imageUrls, index: 0 })
												}
												className="relative size-[76px] shrink-0 overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-primary"
											>
												{/* eslint-disable-next-line @next/next/no-img-element */}
												<img
													src={job.imageUrls[0]}
													alt=""
													className="size-full object-cover"
												/>
												{job.imageUrls.length > 1 ? (
													<span className="absolute right-1 bottom-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
														{job.imageUrls.length}
													</span>
												) : null}
											</button>
										) : (
											<div className="flex size-[76px] shrink-0 items-center justify-center rounded-xl bg-[#f2f5ef] text-muted-foreground">
												<ImageIcon aria-hidden className="size-5 opacity-50" />
											</div>
										)}
										<Link
											href={`/service/requests/${job.id}`}
											className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
										>
											<div className="flex items-start justify-between gap-2">
												<p className="min-w-0 truncate text-[15px] font-bold text-foreground">
													{job.title || t("requestJobRequest")}
												</p>
												<span
													className={cn(
														"shrink-0 rounded-full px-2 py-1 text-[10px] leading-none font-semibold",
														statusClass,
													)}
												>
													{statusLabel}
												</span>
											</div>
											<p className="mt-1 text-[12px] font-medium text-primary">
												{job.categoryName || t("requestJobRequest")}
											</p>
											{job.description ? (
												<p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted-foreground">
													{job.description}
												</p>
											) : null}
										</Link>
									</div>
									<Link
										href={`/service/requests/${job.id}`}
										className="flex min-h-11 items-center justify-between gap-3 border-t border-border/60 px-3.5 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
									>
										<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
											<span className="text-[12px] font-semibold text-foreground">
												{bidLabel}
											</span>
											{job.createdAt ? (
												<span className="flex items-center gap-1 text-[11px] text-muted-foreground">
													<CalendarDaysIcon
														aria-hidden
														className="size-3 shrink-0"
													/>
													{formatJobDate(job.createdAt)}
												</span>
											) : null}
										</div>
										<span className="flex shrink-0 items-center gap-1 text-primary">
											{job.price ? (
												<span className="text-[13px] font-bold tabular-nums">
													{formatAmount(job.price)}
												</span>
											) : null}
											<ChevronRightIcon
												aria-hidden
												className="size-4 text-muted-foreground"
											/>
										</span>
									</Link>
								</li>
							);
						})}
					</ul>
				)}
			</div>

			<div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto w-full max-w-lg px-4 md:hidden">
				<Button
					className="h-12 w-full gap-2 rounded-xl text-[15px] font-semibold shadow-md"
					onClick={() => router.push("/service/requests/new")}
				>
					<PlusIcon aria-hidden className="size-4" />
					{t("requestAddRequest")}
				</Button>
			</div>

			{lightbox ? (
				<ImageLightbox
					images={lightbox.images}
					index={lightbox.index}
					onClose={() => setLightbox(null)}
					onIndexChange={(index) =>
						setLightbox((prev) => (prev ? { ...prev, index } : prev))
					}
				/>
			) : null}
		</div>
	);
}
