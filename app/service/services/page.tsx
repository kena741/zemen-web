"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDownIcon, CheckIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";

import { AppTopBar } from "@/components/mobile/app-top-bar";
import { BottomSheet } from "@/components/mobile/bottom-sheet";
import { SegmentedControl, ServiceGridSkeleton } from "@/components/mobile/primitives";
import { PullToRefresh } from "@/components/mobile/pull-to-refresh";
import { matchesServiceQuery } from "@/components/mobile/search-overlay";
import { runAfterOverlayClose } from "@/components/mobile/use-overlay";
import { ServiceCard } from "@/components/provider/service-card";
import { AppLoading } from "@/components/ui/app-loading";
import { useLocale } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/messages/en";
import { localizeSubCategoryName } from "@/lib/i18n/catalog-names";
import { isRecurringPricingType } from "@/lib/recurring";
import { cn } from "@/lib/utils";
import { fetchSubCategories } from "@/services/catalog/catalogApi";
import type { ProviderService, ServiceSubCategory } from "@/services/services/types";
import { useCachedCategories, useCachedServiceList } from "@/store/useCustomerCache";

const PAGE_SIZE = 16;

const SORTS = ["popular", "rating", "newest", "price-asc", "price-desc"] as const;
type Sort = (typeof SORTS)[number];
const SORT_LABEL: Record<Sort, MessageKey> = {
	popular: "discoverSortPopular",
	rating: "discoverSortRating",
	newest: "discoverSortNewest",
	"price-asc": "discoverSortPriceLow",
	"price-desc": "discoverSortPriceHigh",
};

type Pricing = "all" | "one-time" | "recurring";

type Filters = { minRating: number; pricing: Pricing; discounted: boolean };

function rating(s: ProviderService): number {
	const count = Number(s.reviewCount ?? 0) || 0;
	return count > 0 ? (Number(s.reviewSum ?? 0) || 0) / count : 0;
}

function price(s: ProviderService): number {
	const n = Number(s.price);
	return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
}

function applyFilters(list: ProviderService[], filters: Filters, query: string, providerId: string | null) {
	return list.filter((s) => {
		if (providerId && s.providerId !== providerId) return false;
		if (query && !matchesServiceQuery(s, query)) return false;
		if (filters.minRating > 0 && rating(s) < filters.minRating) return false;
		if (filters.pricing !== "all") {
			const recurring = isRecurringPricingType(s.pricingType);
			if (filters.pricing === "recurring" ? !recurring : recurring) return false;
		}
		if (filters.discounted && !(Number(s.discount) > 0)) return false;
		return true;
	});
}

function applySort(list: ProviderService[], sort: Sort) {
	const sorted = [...list];
	switch (sort) {
		case "rating":
			return sorted.sort((a, b) => rating(b) - rating(a) || Number(b.reviewCount ?? 0) - Number(a.reviewCount ?? 0));
		case "newest":
			return sorted.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
		case "price-asc":
			return sorted.sort((a, b) => price(a) - price(b));
		case "price-desc":
			return sorted.sort((a, b) => {
				const pa = price(a);
				const pb = price(b);
				return (Number.isFinite(pb) ? pb : -1) - (Number.isFinite(pa) ? pa : -1);
			});
		default:
			return sorted.sort((a, b) => Number(b.reviewCount ?? 0) - Number(a.reviewCount ?? 0));
	}
}

function ServicesListInner() {
	const { t, locale } = useLocale();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const categoryId = searchParams.get("category") ?? undefined;
	const subCategoryId = searchParams.get("subcategory") ?? undefined;
	const featuredOnly = searchParams.get("featured") === "1";
	const providerId = searchParams.get("provider");
	const urlQuery = searchParams.get("q") ?? "";
	const sortParam = searchParams.get("sort");
	const sort: Sort = SORTS.includes(sortParam as Sort) ? (sortParam as Sort) : "popular";
	const filters: Filters = {
		minRating: Number(searchParams.get("rating")) || 0,
		pricing: (["one-time", "recurring"].includes(searchParams.get("pricing") ?? "")
			? searchParams.get("pricing")
			: "all") as Pricing,
		discounted: searchParams.get("discount") === "1",
	};
	const activeFilterCount =
		(filters.minRating > 0 ? 1 : 0) + (filters.pricing !== "all" ? 1 : 0) + (filters.discounted ? 1 : 0);

	const [query, setQuery] = useState(urlQuery);
	const [sortOpen, setSortOpen] = useState(false);
	const [filterOpen, setFilterOpen] = useState(false);
	const [draft, setDraft] = useState<Filters>(filters);

	const { data: services, loading, error, refresh } = useCachedServiceList({ categoryId, subCategoryId, featuredOnly });
	const { data: categories } = useCachedCategories();

	const [subCategories, setSubCategories] = useState<ServiceSubCategory[]>([]);
	useEffect(() => {
		setSubCategories([]);
		if (!categoryId) return;
		let cancelled = false;
		void fetchSubCategories(categoryId).then((res) => {
			if (!cancelled) setSubCategories(res.subCategories);
		});
		return () => {
			cancelled = true;
		};
	}, [categoryId]);

	/** Write params to the URL (replace: filters are part of this screen, not new screens). */
	function setParams(update: Record<string, string | null>, afterSheet = false) {
		const next = new URLSearchParams(searchParams.toString());
		for (const [key, value] of Object.entries(update)) {
			if (value == null || value === "") next.delete(key);
			else next.set(key, value);
		}
		const href = next.toString() ? `${pathname}?${next}` : pathname;
		const go = () => router.replace(href, { scroll: false });
		if (afterSheet) runAfterOverlayClose(go);
		else go();
	}

	// Debounce typing into the URL so back/refresh keep the search.
	const queryTimer = useRef<number | undefined>(undefined);
	function onQueryChange(value: string) {
		setQuery(value);
		window.clearTimeout(queryTimer.current);
		queryTimer.current = window.setTimeout(() => setParams({ q: value.trim() || null }), 350);
	}

	const results = useMemo(
		() => applySort(applyFilters(services, filters, urlQuery, providerId), sort),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[services, urlQuery, providerId, sort, filters.minRating, filters.pricing, filters.discounted],
	);
	const draftCount = useMemo(
		() => applyFilters(services, draft, urlQuery, providerId).length,
		[services, draft, urlQuery, providerId],
	);

	// Keep loaded pages per URL so returning from a service restores the same list length.
	const listKey = `zemen.list:${searchParams.toString()}`;
	const [visibleCount, setVisibleCount] = useState(() => {
		if (typeof window === "undefined") return PAGE_SIZE;
		try {
			return Math.max(PAGE_SIZE, Number(sessionStorage.getItem(listKey)) || PAGE_SIZE);
		} catch {
			return PAGE_SIZE;
		}
	});
	useEffect(() => {
		try {
			sessionStorage.setItem(listKey, String(visibleCount));
		} catch {
			// ignore
		}
	}, [listKey, visibleCount]);

	const sentinelRef = useRef<HTMLDivElement>(null);
	const hasMore = visibleCount < results.length;
	useEffect(() => {
		const el = sentinelRef.current;
		if (!el || !hasMore) return;
		const obs = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) setVisibleCount((c) => Math.min(c + PAGE_SIZE, results.length));
			},
			{ rootMargin: "600px 0px" },
		);
		obs.observe(el);
		return () => obs.disconnect();
	}, [hasMore, results.length]);

	const providerName = providerId ? services.find((s) => s.providerId === providerId)?.providerName : null;
	const categoryName = categoryId ? categories.find((c) => c.id === categoryId)?.categoryName : null;
	const title = providerName
		? t("discoverProviderTitle", { name: providerName })
		: featuredOnly
			? t("homeFeatured")
			: (categoryName ?? (categoryId ? t("servicesCategoryTitle") : t("servicesAllTitle")));
	const countLabel = results.length === 1 ? t("servicesCountOne") : t("servicesCount", { count: results.length });
	const isSubScreen = Boolean(categoryId || featuredOnly || providerId);

	return (
		<div>
			<AppTopBar
				title={title}
				subtitle={loading ? t("commonLoading") : countLabel}
				backHref={isSubScreen ? "/service/services" : undefined}
				desktop
				className="border-b-0 md:static md:bg-transparent md:pt-6 md:backdrop-blur-none"
			/>

			{/* Sticky search, categories and sort/filter controls. */}
			<div
				className="sticky z-20 border-b border-black/[0.05] bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85 md:static md:border-0 md:bg-transparent md:backdrop-blur-none"
				style={{ top: "calc(var(--app-header-h) + var(--safe-top))" }}
			>
				<div className="flex items-center gap-2 px-4 pb-2 md:px-6">
					<label className="relative flex-1">
						<span className="sr-only">{t("commonSearch")}</span>
						<SearchIcon
							aria-hidden
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
						/>
						<input
							type="search"
							enterKeyHint="search"
							autoComplete="off"
							value={query}
							onChange={(event) => onQueryChange(event.target.value)}
							placeholder={t("homeSearchServices")}
							className="h-11 w-full rounded-xl bg-black/[0.05] pr-9 pl-9 text-[15px] outline-none placeholder:text-muted-foreground/80 focus:bg-black/[0.07] md:border md:border-input md:bg-white [&::-webkit-search-cancel-button]:hidden"
						/>
						{query ? (
							<button
								type="button"
								aria-label={t("commonClear")}
								onClick={() => onQueryChange("")}
								className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
							>
								<XIcon className="size-4" />
							</button>
						) : null}
					</label>
					<button
						type="button"
						onClick={() => setSortOpen(true)}
						aria-label={`${t("discoverSort")}: ${t(SORT_LABEL[sort])}`}
						className="pressable touch-target inline-flex shrink-0 items-center justify-center rounded-xl bg-black/[0.05] md:border md:border-input md:bg-white"
					>
						<ArrowUpDownIcon className="size-[18px]" />
					</button>
					<button
						type="button"
						onClick={() => {
							setDraft(filters);
							setFilterOpen(true);
						}}
						aria-label={t("discoverFilter")}
						className="pressable touch-target relative inline-flex shrink-0 items-center justify-center rounded-xl bg-black/[0.05] md:border md:border-input md:bg-white"
					>
						<SlidersHorizontalIcon className="size-[18px]" />
						{activeFilterCount > 0 ? (
							<span className="absolute -top-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground ring-2 ring-white">
								{activeFilterCount}
							</span>
						) : null}
					</button>
				</div>
				{!providerId && !featuredOnly ? (
					<div className="flex gap-2 overflow-x-auto px-4 pb-2.5 scrollbar-none md:px-6" role="tablist" aria-label={t("homeCategories")}>
						{[{ id: "", categoryName: t("discoverAll") }, ...categories].map((category) => {
							const selected = (categoryId ?? "") === category.id;
							return (
								<button
									key={category.id || "all"}
									type="button"
									role="tab"
									aria-selected={selected}
									onClick={() => setParams({ category: category.id || null, subcategory: null })}
									className={cn(
										"pressable min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap",
										selected ? "bg-primary text-primary-foreground" : "bg-black/[0.05] text-foreground",
									)}
								>
									{category.categoryName}
								</button>
							);
						})}
					</div>
				) : null}
				{!providerId && !featuredOnly && subCategories.length > 0 ? (
					<div className="flex gap-2 overflow-x-auto px-4 pb-2.5 scrollbar-none md:px-6">
						{[{ id: "", subCategoryName: t("discoverAll") }, ...subCategories].map((sub) => {
							const selected = (subCategoryId ?? "") === sub.id;
							return (
								<button
									key={sub.id || "all"}
									type="button"
									aria-pressed={selected}
									onClick={() => setParams({ subcategory: sub.id || null })}
									className={cn(
										"pressable min-h-8 shrink-0 rounded-full border px-3 text-[12px] font-medium whitespace-nowrap",
										selected ? "border-primary bg-primary/10 text-primary" : "border-border bg-white text-muted-foreground",
									)}
								>
									{sub.id ? localizeSubCategoryName(sub.subCategoryName, locale) : sub.subCategoryName}
								</button>
							);
						})}
					</div>
				) : null}
			</div>

			<PullToRefresh onRefresh={() => refresh()} label={t("commonLoading")}>
				<div className="px-4 pt-3 md:px-6">
					{error ? <p className="mb-3 text-sm text-destructive">{error}</p> : null}

					{loading ? (
						<ServiceGridSkeleton count={8} />
					) : results.length === 0 ? (
						<div className="mt-8 flex flex-col items-center text-center">
							<p className="text-sm text-muted-foreground">
								{activeFilterCount || urlQuery ? t("discoverNoResults") : t("homeNoServices")}
							</p>
							{activeFilterCount || urlQuery ? (
								<button
									type="button"
									onClick={() => {
										setQuery("");
										setParams({ q: null, rating: null, pricing: null, discount: null });
									}}
									className="pressable mt-4 min-h-11 rounded-xl bg-primary/10 px-5 text-sm font-semibold text-primary"
								>
									{t("discoverClearFilters")}
								</button>
							) : null}
						</div>
					) : (
						<>
							<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
								{results.slice(0, visibleCount).map((s) => (
									<ServiceCard
										key={s.id}
										service={s}
										compact
										href={`/service/services/${s.id}`}
										showFeaturedPending={false}
									/>
								))}
							</div>
							{hasMore ? (
								<div ref={sentinelRef} className="py-4">
									<AppLoading compact label={t("homeLoadingMore")} className="py-2" />
								</div>
							) : null}
						</>
					)}
				</div>
			</PullToRefresh>

			<BottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title={t("discoverSort")}>
				<ul className="-mx-2" role="radiogroup" aria-label={t("discoverSort")}>
					{SORTS.map((option) => {
						const selected = option === sort;
						return (
							<li key={option}>
								<button
									type="button"
									role="radio"
									aria-checked={selected}
									onClick={() => {
										setSortOpen(false);
										setParams({ sort: option === "popular" ? null : option }, true);
									}}
									className="flex min-h-12 w-full items-center justify-between rounded-xl px-3 text-left text-[15px] hover:bg-muted active:bg-muted"
								>
									<span className={cn(selected && "font-semibold text-primary")}>{t(SORT_LABEL[option])}</span>
									{selected ? <CheckIcon className="size-5 text-primary" aria-hidden /> : null}
								</button>
							</li>
						);
					})}
				</ul>
			</BottomSheet>

			<BottomSheet
				open={filterOpen}
				onClose={() => setFilterOpen(false)}
				title={t("discoverFilter")}
				footer={
					<div className="flex gap-3">
						<button
							type="button"
							onClick={() => setDraft({ minRating: 0, pricing: "all", discounted: false })}
							className="pressable h-[var(--control-h-lg)] flex-1 rounded-xl bg-muted text-sm font-semibold"
						>
							{t("discoverReset")}
						</button>
						<button
							type="button"
							onClick={() => {
								setFilterOpen(false);
								setParams(
									{
										rating: draft.minRating ? String(draft.minRating) : null,
										pricing: draft.pricing === "all" ? null : draft.pricing,
										discount: draft.discounted ? "1" : null,
									},
									true,
								);
							}}
							className="pressable h-[var(--control-h-lg)] flex-[2] rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
						>
							{t("discoverShowResults", { count: draftCount })}
						</button>
					</div>
				}
			>
				<div className="space-y-6 pt-1">
					<fieldset>
						<legend className="mb-2 text-sm font-semibold">{t("discoverMinRating")}</legend>
						<SegmentedControl
							label={t("discoverMinRating")}
							value={String(draft.minRating)}
							onChange={(value) => setDraft((d) => ({ ...d, minRating: Number(value) }))}
							options={[
								{ value: "0", label: t("discoverAnyRating") },
								{ value: "3", label: "3+ ★" },
								{ value: "4", label: "4+ ★" },
								{ value: "4.5", label: "4.5+ ★" },
							]}
						/>
					</fieldset>
					<fieldset>
						<legend className="mb-2 text-sm font-semibold">{t("discoverPricing")}</legend>
						<SegmentedControl
							label={t("discoverPricing")}
							value={draft.pricing}
							onChange={(value) => setDraft((d) => ({ ...d, pricing: value }))}
							options={[
								{ value: "all", label: t("discoverAll") },
								{ value: "one-time", label: t("discoverOneTime") },
								{ value: "recurring", label: t("discoverRecurring") },
							]}
						/>
					</fieldset>
					<label className="flex min-h-12 items-center justify-between gap-3 text-[15px]">
						{t("discoverDiscounted")}
						<input
							type="checkbox"
							checked={draft.discounted}
							onChange={(event) => setDraft((d) => ({ ...d, discounted: event.target.checked }))}
							className="size-5 accent-[var(--primary)]"
						/>
					</label>
				</div>
			</BottomSheet>
		</div>
	);
}

export default function ServicesListPage() {
	return (
		<Suspense fallback={<ServiceGridSkeleton count={8} className="px-4 pt-20" />}>
			<ServicesListInner />
		</Suspense>
	);
}
