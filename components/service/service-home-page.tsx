"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	BellIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	LayoutGridIcon,
	MapPinIcon,
	SearchIcon,
} from "lucide-react";

import {
	SectionHeader,
	SegmentedControl,
	ServiceGridSkeleton,
	Skeleton,
	SwipeRow,
} from "@/components/mobile/primitives";
import { PullToRefresh } from "@/components/mobile/pull-to-refresh";
import { SearchOverlay } from "@/components/mobile/search-overlay";
import { ServiceCard } from "@/components/provider/service-card";
import { BannerCarousel } from "@/components/service/banner-carousel";
import { AppLoading } from "@/components/ui/app-loading";
import { UserAvatar } from "@/components/ui/user-avatar";
import { BRAND_NAME } from "@/lib/brand";
import { sortByDistance, type Coordinates } from "@/lib/geo";
import { useLocale } from "@/lib/i18n";
import {
	localizeCategoryName,
	localizeSubCategoryName,
} from "@/lib/i18n/catalog-names";
import { useUnreadCounts } from "@/lib/use-unread-counts";
import { useGuestBrowse } from "@/lib/use-guest-browse";
import { cn } from "@/lib/utils";
import {
	fetchNearestCatalogServices,
	fetchSubCategories,
} from "@/services/catalog/catalogApi";
import type {
	ProviderService,
	ServiceCategory,
	ServiceSubCategory,
} from "@/services/services/types";
import type { AddressItem } from "@/store/customerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedAddresses, useCachedHomeFeed } from "@/store/useCustomerCache";

const PAGE_SIZE = 12;
const VISIBLE_KEY = "zemen.home-visible";

function reviewCount(service: ProviderService) {
	return Number(service.reviewCount ?? 0) || 0;
}

function readVisible(): number {
	if (typeof window === "undefined") return PAGE_SIZE;
	try {
		return Math.max(PAGE_SIZE, Number(sessionStorage.getItem(VISIBLE_KEY)) || PAGE_SIZE);
	} catch {
		return PAGE_SIZE;
	}
}

export function ServiceHomePage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const { isGuest } = useGuestBrowse();
	const [searchOpen, setSearchOpen] = useState(false);
	const [sortMode, setSortMode] = useState<"popular" | "nearby">("popular");
	const [selectedAddressId, setSelectedAddressId] = useState("");
	// Restored after back navigation so the scroll position still has its content.
	// (This screen only renders on the client, after the auth check.)
	const [visibleCount, setVisibleCount] = useState(readVisible);
	const [loadingMore, setLoadingMore] = useState(false);
	const [nearbyServices, setNearbyServices] = useState<
		ProviderService[] | null
	>(null);
	const [nearbyError, setNearbyError] = useState<
		"no-location" | "load-failed" | null
	>(null);
	const [nearbyLoading, setNearbyLoading] = useState(false);
	const nearbyRequestId = useRef(0);
	const loadingMoreRef = useRef(false);
	const sentinelRef = useRef<HTMLDivElement>(null);
	const locationDetailsRef = useRef<HTMLDetailsElement>(null);
	const { data, loading, error, refresh } = useCachedHomeFeed();

	const signedIn = Boolean(user) && user?.mode === "service";
	const customerId = signedIn ? (user?.customer?.id ?? "") : "";
	const addressesView = useCachedAddresses({ customerId, authUserId: user?.id });
	const unread = useUnreadCounts(signedIn ? user?.id : null, customerId || null);

	const { categories, banners, featured, services } = data;
	const addresses = addressesView.data ?? [];
	const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];
	const selectedAddress =
		addresses.find((address) => address.id === selectedAddressId) ??
		defaultAddress;
	const selectedLocation = selectedAddress?.location ?? null;
	const locationLabel = selectedAddress
		? selectedAddress.label || selectedAddress.full
		: signedIn
			? t("homeLocationAdd")
			: t("homeLocationAddisAbaba");

	async function loadNearbyServices(location: Coordinates | null) {
		const requestId = ++nearbyRequestId.current;
		setNearbyServices(null);
		setNearbyError(null);
		if (!location) {
			setNearbyError("no-location");
			setNearbyLoading(false);
			return;
		}

		setNearbyLoading(true);
		const result = await fetchNearestCatalogServices({
			lat: location.latitude,
			lng: location.longitude,
			radiusKm: 50,
		});
		if (requestId !== nearbyRequestId.current) return;
		if (result.error) {
			setNearbyError("load-failed");
		} else {
			setNearbyServices(sortByDistance(result.services, location));
		}
		setNearbyLoading(false);
	}

	function changeSortMode(mode: "popular" | "nearby") {
		setSortMode(mode);
		setVisibleCount(PAGE_SIZE);
		if (mode === "nearby") {
			void loadNearbyServices(selectedLocation);
			return;
		}
		nearbyRequestId.current += 1;
		setNearbyServices(null);
		setNearbyError(null);
		setNearbyLoading(false);
	}

	useEffect(() => {
		try {
			sessionStorage.setItem(VISIBLE_KEY, String(visibleCount));
		} catch {
			// ignore
		}
	}, [visibleCount]);

	const sorted = useMemo(() => {
		if (sortMode === "nearby") {
			const availableServices = nearbyServices ?? services;
			return selectedLocation
				? sortByDistance(availableServices, selectedLocation)
				: availableServices;
		}
		return [...services].sort((a, b) => reviewCount(b) - reviewCount(a));
	}, [services, sortMode, nearbyServices, selectedLocation]);

	const visible = sorted.slice(0, visibleCount);
	const hasMore = visibleCount < sorted.length;

	useEffect(() => {
		const el = sentinelRef.current;
		if (!el || !hasMore) return;
		let cancelled = false;
		const obs = new IntersectionObserver(
			(entries) => {
				if (!entries[0]?.isIntersecting || cancelled || loadingMoreRef.current) return;
				loadingMoreRef.current = true;
				setLoadingMore(true);
				// Yield so the footer spinner paints before mounting the next batch.
				requestAnimationFrame(() => {
					window.setTimeout(() => {
						if (cancelled) return;
						setVisibleCount((c) => Math.min(c + PAGE_SIZE, sorted.length));
						loadingMoreRef.current = false;
						setLoadingMore(false);
					}, 80);
				});
			},
			{ rootMargin: "480px 0px" },
		);
		obs.observe(el);
		return () => {
			cancelled = true;
			obs.disconnect();
		};
	}, [hasMore, visibleCount, sorted.length]);

	const isGuestBrowse = !user && isGuest;
	const greeting = user?.customer?.fullName?.split(" ")[0] || user?.name || t("homeGuest");

	async function onRefresh() {
		await refresh();
	}

	return (
		<div className="min-h-app md:min-h-0">
			{/* Phone header: location, notifications, search. */}
			<header
				className="sticky top-0 z-[var(--z-header)] bg-primary text-primary-foreground shadow-sm md:hidden"
				style={{ paddingTop: "var(--safe-top)" }}
			>
				<div className="flex h-[var(--app-header-h)] items-center gap-2 px-3">
					<LocationMenu
						ref={locationDetailsRef}
						addresses={addresses}
						selectedAddress={selectedAddress}
						locationLabel={locationLabel}
						signedIn={signedIn}
						onSelect={(address) => {
							setSelectedAddressId(address.id);
							setSortMode("nearby");
							setVisibleCount(PAGE_SIZE);
							void loadNearbyServices(address.location);
							if (locationDetailsRef.current) {
								locationDetailsRef.current.open = false;
							}
						}}
					/>
					<button
						type="button"
						onClick={() => setSearchOpen(true)}
						className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-3 text-left text-[13px] text-muted-foreground shadow-sm active:bg-white/90"
					>
						<SearchIcon className="size-[18px] shrink-0 text-primary" aria-hidden />
						<span className="truncate">{t("homeSearchServices")}</span>
					</button>
					<Link
						href={
							signedIn
								? "/service/notifications"
								: "/login?mode=service&next=%2Fservice%2Fnotifications"
						}
						aria-label={
							unread.notifications
								? `${t("notificationsTitle")}, ${t("unreadBadge", { count: unread.notifications })}`
								: t("notificationsTitle")
						}
						className="pressable touch-target relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15"
					>
						<BellIcon className="size-[22px]" strokeWidth={1.9} />
						{unread.notifications > 0 ? (
							<span className="absolute top-2 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d93025] px-1 text-[10px] font-semibold text-white ring-2 ring-white">
								{unread.notifications > 9 ? "9+" : unread.notifications}
							</span>
						) : null}
					</Link>
				</div>
			</header>

			{/* Desktop header (unchanged layout). */}
			<div className="hidden px-6 pt-8 md:block">
				<div className="flex items-center justify-between gap-4">
					<div>
						{isGuestBrowse ? (
							<h1 className="admin-page-title">{BRAND_NAME}</h1>
						) : (
							<>
								<p className="admin-eyebrow">{t("customer")}</p>
								<h1 className="admin-page-title mt-1">{t("welcomeBack", { name: greeting })}</h1>
								<p className="mt-1 text-sm text-muted-foreground">{t("homeSubtitle")}</p>
							</>
						)}
					</div>
					{!isGuestBrowse ? (
						<div className="flex items-center gap-2">
							<Link href="/service/favorites" className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
								{t("favoritesTitle")}
							</Link>
							<Link href="/service/inbox" className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
								{t("inboxTitle")}
							</Link>
							<UserAvatar src={user?.customer?.profileImage} name={user?.name} size="md" />
						</div>
					) : (
						<Link href="/home" className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
							{t("navWebsite")}
						</Link>
					)}
				</div>
				<button
					type="button"
					onClick={() => setSearchOpen(true)}
					className="mt-4 flex h-10 w-full max-w-md items-center gap-2 rounded-lg border border-input bg-white px-3 text-left text-sm text-muted-foreground"
				>
					<SearchIcon className="size-4" aria-hidden />
					{t("homeSearchServices")}
				</button>
			</div>

			<SearchOverlay
				open={searchOpen}
				onClose={() => setSearchOpen(false)}
				services={services}
				categories={categories}
			/>

			<PullToRefresh onRefresh={onRefresh} label={t("commonLoading")}>
				<div className="space-y-6 px-4 pt-3 md:px-6 md:pt-5">
					{error && !services.length ? (
						<div className="rounded-xl bg-white px-4 py-6 text-center ring-1 ring-black/5">
							<p className="text-sm text-destructive">{error}</p>
							<button
								type="button"
								onClick={() => void refresh()}
								className="pressable mt-3 min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
							>
								{t("homeRetry")}
							</button>
						</div>
					) : null}

					{loading ? (
						<HomeSkeleton />
					) : (
						<>
							{banners.length > 0 ? (
								<div className="relative -mx-4 px-4 md:mx-0 md:px-0">
									<div
										aria-hidden
										className="absolute inset-x-0 -top-3 aspect-[6/1] bg-primary md:hidden"
									/>
									<BannerCarousel
										banners={banners}
										className="relative z-10"
									/>
								</div>
							) : null}

							<section
								aria-label={t("homeCategories")}
								className="sticky z-20 -mx-4 border-b border-black/5 bg-app-bg px-4 py-2 md:static md:z-auto md:mx-0 md:border-b-0 md:bg-transparent md:px-0 md:py-0"
								style={{ top: "calc(var(--safe-top) + var(--app-header-h))" }}
							>
								<CategoryPills categories={categories} />
							</section>

							{featured.length > 0 ? (
								<ServiceRow title={t("homeFeatured")} services={featured} seeAllHref="/service/services?featured=1" />
							) : null}

							<section aria-labelledby="home-all">
								<div className="mb-3 flex items-center justify-between gap-3">
									<h2 id="home-all" className="text-[17px] font-semibold tracking-tight">
										{t("homeAllServices")}
									</h2>
									<SegmentedControl
										label={t("homeAllServices")}
										value={sortMode}
										onChange={changeSortMode}
										variant="primary"
										options={[
											{ value: "popular", label: t("homePopular") },
											{ value: "nearby", label: t("homeNearby") },
										]}
										className="w-36"
									/>
								</div>
								{sortMode === "nearby" && nearbyLoading ? (
									<p role="status" className="mb-3 text-xs text-muted-foreground">
										{t("homeNearbyLoading", { location: locationLabel })}
									</p>
								) : null}
								{sortMode === "nearby" && nearbyError ? (
									<p role="status" className="mb-3 text-xs text-muted-foreground">
										{t(
											nearbyError === "no-location"
												? "homeLocationNoCoordinates"
												: "homeNearbyLoadFailed",
										)}
									</p>
								) : null}
								{sorted.length === 0 ? (
									<div className="rounded-xl bg-white px-4 py-8 text-center ring-1 ring-black/5">
										<p className="text-sm text-muted-foreground">{t("homeNoServices")}</p>
									</div>
								) : (
									<>
										<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
											{visible.map((s) => (
												<ServiceCard
													key={s.id}
													service={s}
													compact
													presentation="catalog"
													href={`/service/services/${s.id}`}
													showFeaturedPending={false}
												/>
											))}
										</div>
										{hasMore ? (
											<div ref={sentinelRef} className="flex justify-center py-4" aria-hidden={!loadingMore}>
												{loadingMore ? (
													<AppLoading compact label={t("homeLoadingMore")} className="py-2" />
												) : (
													<span className="h-8" />
												)}
											</div>
										) : null}
									</>
								)}
							</section>
						</>
					)}
				</div>
			</PullToRefresh>
		</div>
	);
}

function LocationMenu({
	addresses,
	selectedAddress,
	locationLabel,
	signedIn,
	onSelect,
	ref,
}: {
	addresses: AddressItem[];
	selectedAddress: AddressItem | undefined;
	locationLabel: string;
	signedIn: boolean;
	onSelect: (address: AddressItem) => void;
	ref: React.RefObject<HTMLDetailsElement | null>;
}) {
	const { t } = useLocale();

	return (
		<details ref={ref} className="relative w-fit max-w-28 shrink-0">
			<summary
				aria-label={`${t("homeLocationLabel")}: ${locationLabel}`}
				className="pressable flex h-10 w-fit max-w-full cursor-pointer list-none items-center gap-1.5 rounded-lg"
			>
				<MapPinIcon className="size-4 shrink-0 text-white" aria-hidden />
				<span className="min-w-0 max-w-20 truncate text-[12px] leading-tight font-semibold text-white">
					{locationLabel}
				</span>
				<ChevronDownIcon className="size-3.5 shrink-0 text-white/75" aria-hidden />
			</summary>
			<div
				className="fixed right-4 left-4 z-50 max-h-[min(60svh,24rem)] overflow-y-auto rounded-xl border border-border bg-white p-1 shadow-lg"
				style={{ top: "calc(var(--safe-top) + var(--app-header-h))" }}
			>
				{addresses.length > 0 ? (
					addresses.map((address) => {
						const selected = address.id === selectedAddress?.id;
						return (
							<button
								key={address.id}
								type="button"
								aria-pressed={selected}
								onClick={() => onSelect(address)}
								className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<MapPinIcon className="size-4 shrink-0 text-primary" aria-hidden />
								<span className="min-w-0 flex-1">
									<span className="block truncate text-sm font-medium">{address.label}</span>
									<span className="block truncate text-xs text-muted-foreground">{address.full}</span>
								</span>
								{selected ? <CheckIcon className="size-4 shrink-0 text-primary" aria-hidden /> : null}
							</button>
						);
					})
				) : (
					<Link
						href={signedIn ? "/service/addresses" : "/login?mode=service"}
						className="block rounded-lg px-3 py-3 text-sm font-medium text-primary hover:bg-muted/60"
					>
						{signedIn ? t("homeLocationAdd") : t("guestSignInCta")}
					</Link>
				)}
				{addresses.length > 0 ? (
					<Link
						href="/service/addresses"
						className="block border-t border-border/60 px-3 py-3 text-sm font-medium text-primary"
					>
						{t("profileAddresses")}
					</Link>
				) : null}
			</div>
		</details>
	);
}

function CategoryPills({ categories }: { categories: ServiceCategory[] }) {
	const { locale, t } = useLocale();
	const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
	const [showAllCategories, setShowAllCategories] = useState(false);
	const [subCategoriesByCategory, setSubCategoriesByCategory] = useState<
		Record<string, ServiceSubCategory[]>
	>({});
	const [loadingCategoryId, setLoadingCategoryId] = useState<string | null>(
		null,
	);
	const [error, setError] = useState<string | null>(null);
	const requestId = useRef(0);
	const activeCategory = categories.find(
		(category) => category.id === activeCategoryId,
	);

	async function loadSubCategories(categoryId: string, request: number) {
		setLoadingCategoryId(categoryId);
		setError(null);
		const result = await fetchSubCategories(categoryId);
		if (request !== requestId.current) return;
		setLoadingCategoryId(null);
		if (result.error) {
			setError(result.error);
		} else {
			setSubCategoriesByCategory((current) => ({
				...current,
				[categoryId]: result.subCategories,
			}));
		}
	}

	function selectCategory(categoryId: string | null) {
		const request = ++requestId.current;
		if (categoryId === activeCategoryId) {
			setActiveCategoryId(null);
			setLoadingCategoryId(null);
			setError(null);
			return;
		}

		setActiveCategoryId(categoryId);
		setError(null);
		if (
			!categoryId ||
			Object.prototype.hasOwnProperty.call(
				subCategoriesByCategory,
				categoryId,
			)
		) {
			setLoadingCategoryId(null);
			return;
		}
		void loadSubCategories(categoryId, request);
	}

	return (
		<div className="space-y-1.5">
			<div className="flex min-w-0 items-start gap-2">
				<div
					role="group"
					aria-label={t("homeCategories")}
					className={cn(
						"min-w-0 flex-1",
						showAllCategories
							? "grid grid-cols-3 gap-2 sm:grid-cols-4"
							: "flex gap-1.5 overflow-x-auto pb-1 scrollbar-none",
					)}
				>
				<button
					type="button"
					aria-pressed={activeCategoryId === null}
					onClick={() => selectCategory(null)}
					className={cn(
						"min-h-8 rounded-full text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
						showAllCategories ? "w-full px-2" : "shrink-0 px-3",
						activeCategoryId === null
							? "bg-primary text-primary-foreground"
							: "bg-white text-foreground hover:bg-muted",
					)}
				>
					{t("discoverAll")}
				</button>
				{categories.map((category) => {
					const selected = category.id === activeCategoryId;
					return (
						<button
							key={category.id}
							type="button"
							aria-pressed={selected}
							onClick={() => selectCategory(category.id)}
							className={cn(
								"min-h-8 rounded-full text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
								showAllCategories ? "w-full min-w-0 px-2" : "shrink-0 px-3",
								selected
									? "bg-primary text-primary-foreground"
									: "bg-white text-foreground hover:bg-muted",
							)}
						>
							<span className={cn(showAllCategories && "block truncate")}>
								{localizeCategoryName(category.categoryName, locale)}
							</span>
						</button>
					);
				})}
				</div>
				{categories.length > 0 ? (
					<button
						type="button"
						aria-label={
							showAllCategories
								? t("homeShowCategoryPills")
								: t("homeShowAllCategories")
						}
						aria-pressed={showAllCategories}
						title={
							showAllCategories
								? t("homeShowCategoryPills")
								: t("homeShowAllCategories")
						}
						onClick={() => setShowAllCategories((showAll) => !showAll)}
						className="pressable inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-muted-foreground ring-1 ring-black/5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<LayoutGridIcon className="size-4" aria-hidden />
					</button>
				) : null}
			</div>
			{activeCategory ? (
				<div
					role="group"
					aria-label={localizeCategoryName(activeCategory.categoryName, locale)}
					className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none"
				>
					{loadingCategoryId === activeCategory.id ? (
						<p role="status" className="py-2 text-xs text-muted-foreground">
							{t("commonLoading")}
						</p>
					) : error ? (
						<div className="flex items-center gap-3 py-1">
							<p role="alert" className="text-xs text-destructive">{error}</p>
							<button
								type="button"
								onClick={() =>
									void loadSubCategories(
										activeCategory.id,
										++requestId.current,
									)
								}
								className="shrink-0 text-xs font-semibold text-primary underline underline-offset-2"
							>
								{t("homeRetry")}
							</button>
						</div>
					) : subCategoriesByCategory[activeCategory.id]?.length ? (
						subCategoriesByCategory[activeCategory.id].map((subCategory) => (
							<Link
								key={subCategory.id}
								href={`/service/services?category=${activeCategory.id}&q=${encodeURIComponent(subCategory.subCategoryName)}`}
								className="inline-flex min-h-8 shrink-0 items-center rounded-full border border-border bg-white px-3 text-[12px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								{localizeSubCategoryName(subCategory.subCategoryName, locale)}
							</Link>
						))
					) : Object.prototype.hasOwnProperty.call(
							subCategoriesByCategory,
							activeCategory.id,
						) ? (
						<p className="py-2 text-xs text-muted-foreground">
							{t("homeNoSubcategories")}
						</p>
					) : null}
				</div>
			) : null}
		</div>
	);
}

function SeeAll({ href, label }: { href: string; label: string }) {
	return (
		<Link
			href={href}
			aria-label={label}
			className="inline-flex size-10 items-center justify-center rounded-full bg-black/[0.05] text-foreground transition-colors hover:bg-black/[0.08] md:size-auto md:min-h-9 md:gap-0.5 md:rounded-none md:bg-transparent md:px-1 md:text-[13px] md:font-semibold md:text-primary"
		>
			<span className="sr-only md:not-sr-only">{label}</span>
			<ChevronRightIcon className="size-4" aria-hidden />
		</Link>
	);
}

function ServiceRow({
	title,
	services,
	seeAllHref,
}: {
	title: string;
	services: ProviderService[];
	seeAllHref?: string;
}) {
	const { t } = useLocale();
	return (
		<section aria-label={title}>
			<SectionHeader title={title} action={seeAllHref ? <SeeAll href={seeAllHref} label={t("homeSeeAll")} /> : null} />
			<SwipeRow className="gap-4" label={title}>
				{services.map((s) => (
					<div key={s.id} className="w-[72vw] max-w-[400px] shrink-0 snap-start md:w-[220px]">
						<ServiceCard
							service={s}
							compact
							presentation="featured"
							href={`/service/services/${s.id}`}
							showFeaturedPending={false}
						/>
					</div>
				))}
			</SwipeRow>
		</section>
	);
}

function HomeSkeleton() {
	return (
		<div className={cn("space-y-6")} role="status" aria-label="Loading">
			<Skeleton className="aspect-[3.3/1] w-full rounded-xl md:aspect-[4.1/1]" />
			<div>
				<div className="-mx-4 flex items-center gap-2 px-4">
					<div className="flex min-w-0 flex-1 gap-2 overflow-hidden">
						{["w-20", "w-28", "w-24", "w-32"].map((width) => (
							<Skeleton
								key={width}
								className={`h-10 ${width} shrink-0 rounded-full`}
							/>
						))}
					</div>
					<Skeleton className="size-8 shrink-0 rounded-full" />
				</div>
			</div>
			<div>
				<Skeleton className="mb-3 h-5 w-40" />
				<div className="flex gap-3 overflow-hidden">
					{Array.from({ length: 2 }, (_, i) => (
						<Skeleton key={i} className="aspect-[1.95/1] w-[72vw] max-w-[400px] shrink-0 rounded-2xl" />
					))}
				</div>
			</div>
			<ServiceGridSkeleton count={4} />
		</div>
	);
}
