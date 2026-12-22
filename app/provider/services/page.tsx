"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PlusIcon, SearchIcon, TrendingUpIcon } from "lucide-react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { ServiceCard } from "@/components/provider/service-card";
import { AppLoading } from "@/components/ui/app-loading";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/lib/i18n";
import { clearServiceDraft, readServiceDraft } from "@/lib/service-draft";
import { cn } from "@/lib/utils";
import {
	canCreateService,
	countPlanUsageServices,
	fetchFreeServiceCategories,
	fetchProviderTierMax,
	isOnFreeServicePlan,
	isUnlimitedTier,
	serviceCreateLimit,
	type FreeServiceCategories,
} from "@/services/provider/tiersApi";
import { upsertService } from "@/services/services/servicesApi";
import { useAppDispatch } from "@/store/hooks";
import { invalidateProviderServices } from "@/store/providerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedProviderServices } from "@/store/useProviderCache";

type ServiceFilter = "active" | "inactive" | "archived";

export default function ProviderServicesPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const dispatch = useAppDispatch();
	const providerId = user?.provider?.id ?? "";
	const authUserId = user?.id ?? "";
	const { data: services, loading, error } =
		useCachedProviderServices(providerId);
	const [filter, setFilter] = useState<ServiceFilter>("active");
	const [query, setQuery] = useState("");
	const [tierMax, setTierMax] = useState(
		() => Number(user?.provider?.serviceTierMax ?? 0) || 0,
	);
	const [tierLoaded, setTierLoaded] = useState(false);
	const [freeCats, setFreeCats] = useState<FreeServiceCategories | null>(
		null,
	);

	useEffect(() => {
		let cancelled = false;
		const load = providerId
			? fetchProviderTierMax(providerId)
			: Promise.resolve(0);
		void load.then((max) => {
			if (cancelled) return;
			setTierMax(max);
			setTierLoaded(true);
		});
		return () => {
			cancelled = true;
		};
	}, [providerId]);

	useEffect(() => {
		void fetchFreeServiceCategories().then(setFreeCats);
	}, []);

	// Create the service saved before plan payment once the plan is active (item 4).
	const draftHandledRef = useRef(false);
	useEffect(() => {
		if (draftHandledRef.current || !providerId || !authUserId || loading) return;
		const draft = readServiceDraft();
		if (!draft || draft.providerId !== providerId) return;
		draftHandledRef.current = true;
		void (async () => {
			const res = await upsertService({
				authUserId,
				input: { ...draft, newFiles: [] },
				isEdit: false,
			});
			if (res.serviceId) {
				clearServiceDraft();
				dispatch(invalidateProviderServices());
			}
		})();
	}, [providerId, authUserId, loading, dispatch]);

	const planUsage = useMemo(() => {
		if (!freeCats) return 0;
		return countPlanUsageServices(services, freeCats);
	}, [services, freeCats]);
	const limit = serviceCreateLimit(tierMax);
	// Free categories are always postable; paid slots may be full.
	const canAddPaid = canCreateService(tierMax, planUsage);
	const onFree = isOnFreeServicePlan(tierMax);
	const hasPaidPlan = tierMax >= 1 || isUnlimitedTier(tierMax);
	const planReady = tierLoaded && !loading && freeCats !== null;
	// Add service only for an active paid plan that still has capacity.
	const canAddService = planReady && hasPaidPlan && canAddPaid;

	const visible = services
		.filter((s) => {
			if (filter === "active") return s.status && !s.archived;
			if (filter === "inactive") return !s.status && !s.archived;
			return s.archived;
		})
		.filter((s) => {
			const q = query.trim().toLowerCase();
			if (!q) return true;
			return (
				s.serviceName?.toLowerCase().includes(q) ||
				s.categoryName?.toLowerCase().includes(q) ||
				s.subCategoryName?.toLowerCase().includes(q)
			);
		});

	const countLabel =
		services.length === 1
			? t("providerServicesCountOne")
			: t("providerServicesCount", { count: services.length });

	const filters: { id: ServiceFilter; label: string }[] = [
		{ id: "active", label: t("providerServiceActive") },
		{ id: "inactive", label: t("providerServiceInactive") },
		{ id: "archived", label: t("providerServiceArchived") },
	];

	const addHref = canAddService ? "/provider/services/new" : "/provider/tier";
	const addLabel = canAddService
		? t("providerAddService")
		: t("providerUpgradePlan");
	const AddIcon = canAddService ? PlusIcon : TrendingUpIcon;

	return (
		<div className="mx-auto w-full max-w-5xl pb-20 lg:pb-0">
			<div className="lg:hidden">
				<ProfileBackLink href="/provider/profile" label={t("profileTitle")} />
				<h1 className="text-lg font-normal text-[#464646]">
					{t("providerServicesAll")}
				</h1>
			</div>

			<div className="hidden flex-wrap items-end justify-between gap-3 lg:flex">
				<div className="min-w-0">
					<p className="admin-eyebrow">{t("provider")}</p>
					<h1 className="admin-page-title mt-1">{t("providerServicesTitle")}</h1>
					<p className="mt-1.5 text-sm text-muted-foreground">
						{loading ? t("commonLoading") : countLabel}
					</p>
					{!loading && freeCats ? (
						<p className="mt-1 text-xs text-muted-foreground">
							{onFree
								? t("providerFreeServiceLimit", {
										used: planUsage,
										limit,
									})
								: t("providerPlanUsage", {
										used: planUsage,
										limit: Number.isFinite(limit) ? limit : "∞",
									})}
							{!canAddPaid ? ` · ${t("providerPaidCategoryNeedsUpgrade")}` : ""}
						</p>
					) : null}
				</div>
				<div className="flex gap-2">
					<Link
						href={addHref}
						className={cn(
							buttonVariants({ size: "sm" }),
							"inline-flex items-center gap-1.5",
						)}
					>
						<AddIcon className="size-3.5" />
						{addLabel}
					</Link>
				</div>
			</div>

			{!loading && freeCats ? (
				<p className="mt-2 text-xs text-muted-foreground lg:hidden">
					{onFree
						? t("providerFreeServiceLimit", {
								used: planUsage,
								limit,
							})
						: t("providerPlanUsage", {
								used: planUsage,
								limit: Number.isFinite(limit) ? limit : "∞",
							})}
				</p>
			) : null}

			<div className="relative mt-3 lg:mt-5">
				<SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder={t("providerSearchServices")}
					className="h-10 rounded-lg border-0 bg-white pl-9 lg:h-11 lg:rounded-xl"
				/>
			</div>

			<div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
				{filters.map((f) => (
					<Button
						key={f.id}
						variant={filter === f.id ? "default" : "outline"}
						size="sm"
						className="shrink-0"
						onClick={() => setFilter(f.id)}
					>
						{f.label}
					</Button>
				))}
			</div>

			{error ? (
				<p className="mt-4 text-sm text-destructive">{error}</p>
			) : null}

			{loading ? (
				<AppLoading compact />
			) : visible.length === 0 ? (
				<div className="mt-5 rounded-xl bg-white px-4 py-12 text-center">
					<p className="text-sm text-muted-foreground">
						{t("providerNoServices")}
					</p>
				</div>
			) : (
				<div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
					{visible.map((service) => (
						<ServiceCard
							key={service.id}
							service={service}
							compact
							showActiveToggle
							providerName={user?.name}
							providerImage={user?.provider?.profileImage}
						/>
					))}
				</div>
			)}

			<div
				className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white px-4 py-3 lg:hidden"
				style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
			>
				<Link
					href={addHref}
					className={cn(
						buttonVariants(),
						"flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base",
					)}
				>
					<AddIcon className="size-4" />
					{addLabel}
				</Link>
			</div>
		</div>
	);
}
