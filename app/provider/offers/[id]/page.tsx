"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
	ArrowLeftIcon,
	CalendarDaysIcon,
	ImageIcon,
	MailIcon,
	PhoneIcon,
	UserIcon,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { AppLoading } from "@/components/ui/app-loading";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/services/bookings/types";
import {
	fetchOfferById,
	formatOfferPrice,
	respondToOffer,
	type ServiceOffer,
} from "@/services/offers/offersApi";
import { useAppDispatch } from "@/store/hooks";
import { invalidateProviderOffers } from "@/store/providerCacheSlice";

function statusClass(status: string) {
	switch (status) {
		case "pending":
			return "bg-amber-100 text-amber-900";
		case "accepted":
			return "bg-[#e8f5e3] text-primary";
		default:
			return "bg-muted text-muted-foreground";
	}
}

export default function ProviderOfferDetailPage() {
	const { t } = useLocale();
	const params = useParams<{ id: string }>();
	const router = useRouter();
	const dispatch = useAppDispatch();
	const [offer, setOffer] = useState<ServiceOffer | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		if (!params.id) return;
		setLoading(true);
		const res = await fetchOfferById(params.id);
		setOffer(res.offer);
		setError(res.error);
		setLoading(false);
	}, [params.id]);

	useEffect(() => {
		void load();
	}, [load]);

	async function onRespond(accept: boolean) {
		if (!offer || busy) return;
		setBusy(true);
		setError(null);
		const res = await respondToOffer({ offerId: offer.id, accept });
		setBusy(false);
		if (!res.ok) {
			setError(res.error);
			return;
		}
		dispatch(invalidateProviderOffers());
		await load();
	}

	return (
		<div className="mx-auto max-w-3xl">
			<Button
				variant="ghost"
				size="sm"
				className="-ml-2 mb-4 h-9 gap-1.5 rounded-full px-3 text-muted-foreground hover:text-foreground"
				onClick={() => router.push("/provider/offers")}
			>
				<ArrowLeftIcon className="size-4" />
				{t("offersTitle")}
			</Button>

			{loading ? (
				<AppLoading compact />
			) : !offer ? (
				<p className="text-sm text-destructive">
					{error || t("commonNotFound")}
				</p>
			) : (
				<>
					<div className="flex flex-wrap items-start justify-between gap-3">
						<h1 className="min-w-0 flex-1 break-words text-2xl font-semibold tracking-tight text-foreground">
							{t("offerDetailTitle")}
						</h1>
						<span
							className={cn(
								"shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold capitalize",
								statusClass(offer.status),
							)}
						>
							{offer.status}
						</span>
					</div>

					{error ? (
						<Alert variant="destructive" className="mt-4">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					) : null}

					<div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.72fr)]">
						<div className="min-w-0 space-y-4">
							<section className="overflow-hidden rounded-2xl border border-border/70 bg-white">
								<div className="flex min-w-0 items-center gap-3 p-4">
									<div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f2f5ef] text-primary">
										{offer.serviceImage ? (
											// eslint-disable-next-line @next/next/no-img-element
											<img
												src={offer.serviceImage}
												alt=""
												className="size-full object-cover"
											/>
										) : (
											<ImageIcon className="size-6 opacity-60" aria-hidden />
										)}
									</div>
									<h2 className="min-w-0 flex-1 break-words text-base font-semibold leading-snug">
										{offer.serviceName || t("providerServiceOffer")}
									</h2>
								</div>
								<dl
									className={cn(
										"grid border-t border-border/70",
										offer.createdAt
											? "grid-cols-1 sm:grid-cols-2"
											: "grid-cols-1",
									)}
								>
									<div className="min-w-0 p-4">
										<dt className="text-xs text-muted-foreground">
											{t("bookingAmount")}
										</dt>
										<dd className="mt-1 break-words text-lg font-semibold tabular-nums text-primary">
											{formatOfferPrice(offer.offeredPrice)}
										</dd>
									</div>
									{offer.createdAt ? (
										<div className="min-w-0 border-t border-border/70 p-4 sm:border-l sm:border-t-0">
											<dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
												<CalendarDaysIcon
													className="size-3.5 shrink-0"
													aria-hidden
												/>
												{t("offerBookedFor")}
											</dt>
											<dd className="mt-1 text-sm font-medium">
												{formatDateTime(offer.createdAt)}
											</dd>
										</div>
									) : null}
								</dl>
							</section>

							{offer.serviceDescription ? (
								<section className="rounded-2xl border border-border/70 bg-white p-4">
									<h2 className="text-sm font-semibold">
										{t("offerDescription")}
									</h2>
									<p className="mt-2 break-words text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
										{offer.serviceDescription}
									</p>
								</section>
							) : null}

							{offer.message ? (
								<section className="rounded-2xl border border-border/70 bg-white p-4">
									<h2 className="text-sm font-semibold">{t("offerMessage")}</h2>
									<p className="mt-2 break-words text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
										{offer.message}
									</p>
								</section>
							) : null}
						</div>

						<section className="h-fit rounded-2xl border border-border/70 bg-white p-4">
							<h2 className="text-sm font-semibold">{t("offerCustomerInfo")}</h2>
							<div className="mt-4 flex items-center gap-3">
								<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
									<UserIcon className="size-5" aria-hidden />
								</span>
								<p className="min-w-0 break-words text-sm font-semibold">
									{offer.customerName || t("customer")}
								</p>
							</div>
							{offer.customerPhone || offer.customerEmail ? (
								<dl className="mt-4 space-y-3 border-t border-border/70 pt-3">
									{offer.customerPhone ? (
										<div>
											<dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
												<PhoneIcon className="size-3.5" aria-hidden />
												{t("phone")}
											</dt>
											<dd className="mt-1 break-words text-sm font-medium tabular-nums">
												{offer.customerPhone}
											</dd>
										</div>
									) : null}
									{offer.customerEmail ? (
										<div>
											<dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
												<MailIcon className="size-3.5" aria-hidden />
												{t("email")}
											</dt>
											<dd className="mt-1 break-all text-sm font-medium">
												{offer.customerEmail}
											</dd>
										</div>
									) : null}
								</dl>
							) : null}
						</section>
					</div>

					{offer.status === "pending" ? (
						<div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-border/70 bg-white p-3">
							<Button
								variant="outline"
								size="lg"
								className="h-11 min-h-11 w-full rounded-xl text-sm"
								disabled={busy}
								onClick={() => void onRespond(false)}
							>
								{t("commonReject")}
							</Button>
							<Button
								size="lg"
								className="h-11 min-h-11 w-full rounded-xl text-sm"
								disabled={busy}
								onClick={() => void onRespond(true)}
							>
								{t("commonAccept")}
							</Button>
						</div>
					) : null}
				</>
			)}
		</div>
	);
}
