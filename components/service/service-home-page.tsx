"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	BellIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	ClipboardListIcon,
	GlobeIcon,
	LayoutGridIcon,
	MapPinIcon,
	SearchIcon,
	StarIcon,
} from "lucide-react";

import appIcon from "@/assets/images/optimized/app_icon_sm.png";
import {
	SectionHeader,
	SegmentedControl,
	ServiceCardSkeleton,
	ServiceGridSkeleton,
	Skeleton,
	SwipeRow,
} from "@/components/mobile/primitives";
import { PullToRefresh } from "@/components/mobile/pull-to-refresh";
import { SearchOverlay } from "@/components/mobile/search-overlay";
import { ServiceCard } from "@/components/provider/service-card";
import { BannerCarousel } from "@/components/service/banner-carousel";
import { CustomerBookingGridCard } from "@/components/service/customer-booking-grid-card";
import { AppLoading } from "@/components/ui/app-loading";
import { UserAvatar } from "@/components/ui/user-avatar";
import { BRAND_NAME } from "@/lib/brand";
import { isBackendMode } from "@/lib/env";
import { BOOKING_STATUS, isUpcomingBooking } from "@/lib/booking-status";
import { useLocale } from "@/lib/i18n";
import { useUnreadCounts } from "@/lib/use-unread-counts";
import { useGuestBrowse } from "@/lib/use-guest-browse";
import { cn } from "@/lib/utils";
import { fetchNearestCatalogServices } from "@/services/catalog/catalogApi";
import type { Booking } from "@/services/bookings/types";
import type { ProviderService } from "@/services/services/types";
import { useAuth } from "@/store/useAuth";
import { useCachedAddresses, useCachedBookings, useCachedHomeFeed } from "@/store/useCustomerCache";

const PAGE_SIZE = 12;
const VISIBLE_KEY = "zemen.home-visible";
const ROW_LIMIT = 10;

const ACTIVE_BOOKING_STATUSES = new Set<string>([
	BOOKING_STATUS.accepted,
	BOOKING_STATUS.onTheWay,
	BOOKING_STATUS.inProgress,
	BOOKING_STATUS.pendingExtraPayment,
	BOOKING_STATUS.pendingApproval,
]);

function reviewCount(service: ProviderService) {
	return Number(service.reviewCount ?? 0) || 0;
}

function averageRating(reviewSum: number, count: number) {
	return count > 0 ? reviewSum / count : null;
}

type TopProvider = {
	id: string;
	name: string;
	image: string | null;
	services: number;
	reviews: number;
	rating: number | null;
	sampleServiceId: string;
};

/** Providers ranked by the reviews on their visible listings (real data only). */
function topProviders(services: ProviderService[]): TopProvider[] {
	const byProvider = new Map<string, TopProvider & { reviewSum: number }>();
	for (const service of services) {
		if (!service.providerId || !service.providerName) continue;
		const entry = byProvider.get(service.providerId) ?? {
			id: service.providerId,
			name: service.providerName,
			image: service.providerImage,
			services: 0,
			reviews: 0,
			reviewSum: 0,
			rating: null,
			sampleServiceId: service.id,
		};
		entry.services += 1;
		entry.reviews += reviewCount(service);
		entry.reviewSum += Number(service.reviewSum ?? 0) || 0;
		byProvider.set(service.providerId, entry);
	}
	return [...byProvider.values()]
		.map(({ reviewSum, ...entry }) => ({ ...entry, rating: averageRating(reviewSum, entry.reviews) }))
		.filter((entry) => entry.reviews > 0)
		.sort((a, b) => b.reviews - a.reviews || (b.rating ?? 0) - (a.rating ?? 0))
		.slice(0, ROW_LIMIT);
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
	// Restored after back navigation so the scroll position still has its content.
	// (This screen only renders on the client, after the auth check.)
	const [visibleCount, setVisibleCount] = useState(readVisible);
	const [loadingMore, setLoadingMore] = useState(false);
	const [nearbyServices, setNearbyServices] = useState<
		ProviderService[] | null
	>(null);
	const loadingMoreRef = useRef(false);
	const sentinelRef = useRef<HTMLDivElement>(null);
	const { data, loading, error, refresh } = useCachedHomeFeed();

	const signedIn = Boolean(user) && user?.mode === "service";
	const customerId = signedIn ? (user?.customer?.id ?? "") : "";
	const bookingsView = useCachedBookings(customerId);
	const addressesView = useCachedAddresses({ customerId, authUserId: user?.id });
	const unread = useUnreadCounts(signedIn ? user?.id : null, customerId || null);

	const { categories, banners, featured, services } = data;

	useEffect(() => {
		if (sortMode !== "nearby" || !isBackendMode()) return;
		if (!navigator.geolocation) return;
		navigator.geolocation.getCurrentPosition(
			(position) => {
				void fetchNearestCatalogServices({
					lat: position.coords.latitude,
					lng: position.coords.longitude,
					radiusKm: 50,
				}).then((res) => {
					setNearbyServices(res.error ? null : res.services);
				});
			},
			() => setNearbyServices(null),
			{ enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
		);
	}, [sortMode]);

	useEffect(() => {
		try {
			sessionStorage.setItem(VISIBLE_KEY, String(visibleCount));
		} catch {
			// ignore
		}
	}, [visibleCount]);

	const sorted = useMemo(() => {
		if (sortMode === "nearby") {
			if (nearbyServices) return nearbyServices;
			return [...services].sort((a, b) => {
				const da = a.latitude != null && a.longitude != null ? 0 : 1;
				const db = b.latitude != null && b.longitude != null ? 0 : 1;
				if (da !== db) return da - db;
				return (a.serviceName ?? "").localeCompare(b.serviceName ?? "");
			});
		}
		return [...services].sort((a, b) => reviewCount(b) - reviewCount(a));
	}, [services, sortMode, nearbyServices]);

	const popular = useMemo(
		() =>
			[...services]
				.filter((s) => reviewCount(s) > 0)
				.sort((a, b) => reviewCount(b) - reviewCount(a))
				.slice(0, ROW_LIMIT),
		[services],
	);

	const bookings = useMemo(() => bookingsView.data ?? [], [bookingsView.data]);
	const upcoming = useMemo(
		() =>
			bookings
				.filter(
					(b: Booking) =>
						ACTIVE_BOOKING_STATUSES.has(b.status ?? "") ||
						isUpcomingBooking({ status: b.status, bookingDate: b.bookingDate, startTime: b.startTime }),
				)
				.slice(0, 6),
		[bookings],
	);

	// Recommended: other listings in the categories this customer has booked before.
	const recommended = useMemo(() => {
		if (!bookings.length) return [];
		const bookedIds = new Set(bookings.map((b) => b.service?.id).filter(Boolean));
		const bookedCategories = new Set(
			bookings
				.flatMap((b) => [b.service?.categoryName, b.service?.subCategoryName])
				.filter((name): name is string => Boolean(name))
				.map((name) => name.toLowerCase()),
		);
		if (!bookedCategories.size) return [];
		return services
			.filter(
				(s) =>
					!bookedIds.has(s.id) &&
					[s.categoryName, s.subCategoryName].some((name) => name && bookedCategories.has(name.toLowerCase())),
			)
			.sort((a, b) => reviewCount(b) - reviewCount(a))
			.slice(0, ROW_LIMIT);
	}, [bookings, services]);

	const providers = useMemo(() => topProviders(services), [services]);

	const addresses = addressesView.data ?? [];
	const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
	const locationLabel = defaultAddress
		? defaultAddress.label || defaultAddress.full
		: signedIn
			? t("homeLocationAdd")
			: t("homeLocationAddisAbaba");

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
		await Promise.all([refresh(), signedIn ? bookingsView.refresh() : null]);
	}

	return (
		<div className="min-h-app md:min-h-0">
			{/* Phone header: location, notifications, search. */}
			<header
				className="sticky top-0 z-[var(--z-header)] bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85 md:hidden"
				style={{ paddingTop: "var(--safe-top)" }}
			>
				<div className="flex h-[var(--app-header-h)] items-center gap-2 pr-1.5 pl-4">
					<Image src={appIcon} alt="" width={28} height={28} priority className="size-7 shrink-0 rounded-lg" />
					{signedIn ? (
						<Link
							href="/service/addresses"
							className="pressable flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-lg"
						>
							<span className="text-[11px] leading-tight text-muted-foreground">{t("homeLocationLabel")}</span>
							<span className="flex min-w-0 items-center gap-1 text-sm leading-tight font-semibold">
								<MapPinIcon className="size-3.5 shrink-0 text-primary" aria-hidden />
								<span className="truncate">{locationLabel}</span>
								<ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
							</span>
						</Link>
					) : (
						<div className="flex min-w-0 flex-1 flex-col justify-center">
							<span className="text-[15px] leading-tight font-semibold tracking-tight">{BRAND_NAME}</span>
							<span className="flex items-center gap-1 text-xs leading-tight text-muted-foreground">
								<MapPinIcon className="size-3 shrink-0" aria-hidden />
								{t("homeLocationAddisAbaba")}
							</span>
						</div>
					)}
					{signedIn ? (
						<Link
							href="/service/notifications"
							aria-label={
								unread.notifications
									? `${t("notificationsTitle")}, ${t("unreadBadge", { count: unread.notifications })}`
									: t("notificationsTitle")
							}
							className="pressable touch-target relative inline-flex items-center justify-center rounded-full hover:bg-black/5"
						>
							<BellIcon className="size-[22px]" strokeWidth={1.9} />
							{unread.notifications > 0 ? (
								<span className="absolute top-2 right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d93025] px-1 text-[10px] font-semibold text-white ring-2 ring-white">
									{unread.notifications > 9 ? "9+" : unread.notifications}
								</span>
							) : null}
						</Link>
					) : (
						<Link
							href="/home"
							aria-label={t("navWebsite")}
							className="pressable touch-target inline-flex items-center justify-center rounded-full hover:bg-black/5"
						>
							<GlobeIcon className="size-[22px]" strokeWidth={1.9} />
						</Link>
					)}
				</div>
				<div className="px-4 pb-3">
					<button
						type="button"
						onClick={() => setSearchOpen(true)}
						className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-black/[0.05] px-3.5 text-left text-[15px] text-muted-foreground active:bg-black/[0.08]"
					>
						<SearchIcon className="size-[18px]" aria-hidden />
						{t("homeSearchServices")}
					</button>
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
							{banners.length > 0 ? <BannerCarousel banners={banners} /> : null}

							<section aria-labelledby="home-categories">
								<SectionHeader
									title={<span id="home-categories">{t("homeCategories")}</span>}
									action={<SeeAll href="/service/categories" label={t("homeSeeAll")} />}
								/>
								<div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6 lg:grid-cols-8">
									{categories.slice(0, 7).map((cat) => (
										<Link
											key={cat.id}
											href={`/service/services?category=${cat.id}`}
											className="pressable flex min-w-0 flex-col items-center gap-1.5"
										>
											<span className="flex size-[60px] items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-black/5">
												{cat.image ? (
													// eslint-disable-next-line @next/next/no-img-element
													<img
														src={cat.image}
														alt=""
														loading="lazy"
														decoding="async"
														width={60}
														height={60}
														className="size-full object-cover"
													/>
												) : (
													<span className="text-lg font-semibold text-primary">
														{(cat.categoryName || "?").charAt(0)}
													</span>
												)}
											</span>
											<span className="line-clamp-2 w-full text-center text-[11px] leading-tight font-medium">
												{cat.categoryName}
											</span>
										</Link>
									))}
									<Link
										href="/service/categories"
										className="pressable flex min-w-0 flex-col items-center gap-1.5"
									>
										<span className="flex size-[60px] items-center justify-center rounded-2xl bg-primary/10 text-primary">
											<LayoutGridIcon className="size-6" aria-hidden />
										</span>
										<span className="text-center text-[11px] leading-tight font-medium">{t("homeSeeAll")}</span>
									</Link>
								</div>
							</section>

							{signedIn && upcoming.length > 0 ? (
								<section aria-label={t("homeUpcomingBookings")}>
									<SectionHeader
										title={t("homeUpcomingBookings")}
										action={<SeeAll href="/service/bookings" label={t("homeSeeAll")} />}
									/>
									<SwipeRow>
										{upcoming.map((booking) => (
											<div key={booking.id} className="w-[44vw] max-w-[200px] shrink-0 snap-start">
												<CustomerBookingGridCard booking={booking} className="ring-1 ring-black/5" />
											</div>
										))}
									</SwipeRow>
								</section>
							) : null}

							<Link
								href="/service/requests/new"
								className="pressable flex items-center gap-3 rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground"
							>
								<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
									<ClipboardListIcon className="size-5" aria-hidden />
								</span>
								<span className="min-w-0 flex-1">
									<span className="block text-sm font-semibold">{t("homeCustomTitle")}</span>
									<span className="mt-0.5 line-clamp-1 block text-xs text-primary-foreground/80">
										{t("homeCustomBody")}
									</span>
								</span>
								<ChevronRightIcon className="size-5 shrink-0 opacity-80" aria-hidden />
							</Link>

							{popular.length > 0 ? (
								<ServiceRow title={t("homePopularServices")} services={popular} seeAllHref="/service/services?sort=popular" />
							) : null}

							{recommended.length > 0 ? (
								<ServiceRow title={t("homeRecommended")} services={recommended} />
							) : null}

							{featured.length > 0 ? (
								<ServiceRow title={t("homeFeatured")} services={featured} seeAllHref="/service/services?featured=1" />
							) : null}

							{providers.length > 0 ? (
								<section aria-label={t("homeTopProviders")}>
									<SectionHeader title={t("homeTopProviders")} />
									<SwipeRow>
										{providers.map((provider) => (
											<Link
												key={provider.id}
												href={`/service/services?provider=${provider.id}`}
												className="pressable flex w-[132px] shrink-0 snap-start flex-col items-center rounded-2xl bg-white px-3 py-4 text-center ring-1 ring-black/5"
											>
												<UserAvatar src={provider.image} name={provider.name} size="lg" className="size-14" />
												<span className="mt-2 line-clamp-1 w-full text-[13px] font-semibold">{provider.name}</span>
												<span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
													<StarIcon className="size-3 fill-amber-400 text-amber-400" aria-hidden />
													{provider.rating != null ? provider.rating.toFixed(1) : "–"}
													<span aria-hidden>·</span>
													{t("homeProviderReviews", { count: provider.reviews })}
												</span>
												<span className="mt-0.5 text-[11px] text-muted-foreground">
													{provider.services === 1
														? t("homeProviderServicesOne")
														: t("homeProviderServices", { count: provider.services })}
												</span>
											</Link>
										))}
									</SwipeRow>
								</section>
							) : null}

							<section aria-labelledby="home-all">
								<div className="mb-3 flex items-center justify-between gap-3">
									<h2 id="home-all" className="text-[17px] font-semibold tracking-tight">
										{t("homeAllServices")}
									</h2>
									<SegmentedControl
										label={t("homeAllServices")}
										value={sortMode}
										onChange={(value) => {
											setSortMode(value);
											setVisibleCount(PAGE_SIZE);
										}}
										options={[
											{ value: "popular", label: t("homePopular") },
											{ value: "nearby", label: t("homeNearby") },
										]}
										className="w-44"
									/>
								</div>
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

function SeeAll({ href, label }: { href: string; label: string }) {
	return (
		<Link href={href} className="inline-flex min-h-9 items-center gap-0.5 px-1 text-[13px] font-semibold text-primary">
			{label}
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
			<SwipeRow>
				{services.map((s) => (
					<div key={s.id} className="w-[44vw] max-w-[220px] shrink-0 snap-start md:w-[220px]">
						<ServiceCard service={s} compact href={`/service/services/${s.id}`} showFeaturedPending={false} />
					</div>
				))}
			</SwipeRow>
		</section>
	);
}

function HomeSkeleton() {
	return (
		<div className={cn("space-y-6")} role="status" aria-label="Loading">
			<Skeleton className="aspect-[3.8/1] w-full rounded-xl" />
			<div>
				<Skeleton className="mb-3 h-5 w-32" />
				<div className="grid grid-cols-4 gap-x-2 gap-y-3">
					{Array.from({ length: 8 }, (_, i) => (
						<div key={i} className="flex flex-col items-center gap-1.5">
							<Skeleton className="size-[60px] rounded-2xl" />
							<Skeleton className="h-2.5 w-12" />
						</div>
					))}
				</div>
			</div>
			<div>
				<Skeleton className="mb-3 h-5 w-40" />
				<div className="flex gap-3 overflow-hidden">
					{Array.from({ length: 3 }, (_, i) => (
						<ServiceCardSkeleton key={i} className="w-[44vw] max-w-[220px] shrink-0" />
					))}
				</div>
			</div>
			<ServiceGridSkeleton count={4} />
		</div>
	);
}
