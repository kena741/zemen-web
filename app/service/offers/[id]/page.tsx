"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeftIcon } from "lucide-react";

import { ServiceLoading } from "@/components/service/service-loading";
import { useLocale } from "@/lib/i18n";
import {
	fetchCustomerOffers,
	formatOfferPrice,
	type ServiceOffer,
} from "@/services/customer/offersApi";
import { formatDateTime } from "@/services/bookings/types";
import { useAuth } from "@/store/useAuth";

export default function CustomerOfferDetailPage() {
	const { t } = useLocale();
	const params = useParams<{ id: string }>();
	const { user } = useAuth();
	const customerId = user?.id ?? "";
	const [offer, setOffer] = useState<ServiceOffer | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		if (!customerId || !params.id) {
			setLoading(false);
			return;
		}
		setLoading(true);
		const result = await fetchCustomerOffers(customerId);
		setOffer(result.offers.find((item) => item.id === params.id) ?? null);
		setError(result.error);
		setLoading(false);
	}, [customerId, params.id]);

	useEffect(() => {
		void Promise.resolve().then(load);
	}, [load]);

	return (
		<div className="mx-auto max-w-3xl px-4 pt-4 md:px-6 md:pt-8">
			<Link
				href="/service/offers"
				className="mb-4 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
			>
				<ArrowLeftIcon className="size-4" aria-hidden />
				{t("offersTitle")}
			</Link>
			<h1 className="admin-page-title">{t("offerDetailTitle")}</h1>

			{loading ? (
				<div className="mt-5">
					<ServiceLoading compact />
				</div>
			) : !offer ? (
				<p className="mt-5 text-sm text-destructive">
					{error || t("commonNotFound")}
				</p>
			) : (
				<div className="mt-5 space-y-4">
					<section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-black/5">
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<h2 className="break-words text-base font-semibold">
									{offer.serviceName || t("serviceTitle")}
								</h2>
								<p className="mt-1 text-lg font-semibold tabular-nums text-primary">
									{formatOfferPrice(offer.offeredPrice)}
								</p>
							</div>
							<span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize text-foreground">
								{offer.status}
							</span>
						</div>
						{offer.bookingDate || offer.bookingAddress ? (
							<dl className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
								{offer.bookingDate ? (
									<div>
										<dt className="text-xs text-muted-foreground">
											{t("offerBookedFor")}
										</dt>
										<dd className="mt-1 text-sm font-medium">
											{formatDateTime(offer.bookingDate)}
										</dd>
									</div>
								) : null}
								{offer.bookingAddress ? (
									<div>
										<dt className="text-xs text-muted-foreground">
											{t("bookingAddress")}
										</dt>
										<dd className="mt-1 break-words text-sm font-medium">
											{offer.bookingAddress}
										</dd>
									</div>
								) : null}
							</dl>
						) : null}
					</section>

					{offer.serviceDescription ? (
						<section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-black/5">
							<h2 className="text-sm font-semibold">{t("offerDescription")}</h2>
							<p className="mt-2 break-words text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
								{offer.serviceDescription}
							</p>
						</section>
					) : null}

					{offer.message ? (
						<section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-black/5">
							<h2 className="text-sm font-semibold">{t("offerMessage")}</h2>
							<p className="mt-2 break-words text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
								{offer.message}
							</p>
						</section>
					) : null}

					{offer.bookingId ? (
						<Link
							href={`/service/bookings/${offer.bookingId}`}
							className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
						>
							{offer.status === "accepted"
								? t("offersPayView")
								: t("bookingTitle")}
						</Link>
					) : null}
				</div>
			)}
		</div>
	);
}
