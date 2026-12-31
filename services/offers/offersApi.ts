import { apiFetch, apiFetchAllPages } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import { formatAmount } from "@/services/bookings/types";
import { fetchProviderServices } from "@/services/services/servicesApi";

export type ServiceOffer = {
	id: string;
	serviceId: string | null;
	customerId: string | null;
	providerId: string | null;
	offeredPrice: number | null;
	message: string | null;
	serviceDescription: string | null;
	bookingDate: string | null;
	bookingAddress: string | null;
	status: string;
	bookingId: string | null;
	serviceName: string | null;
	serviceImage: string | null;
	customerName: string | null;
	customerPhone: string | null;
	customerEmail: string | null;
	createdAt: string | null;
};

function asNullableString(value: unknown): string | null {
	if (value == null) return null;
	const s = String(value).trim();
	return s.length ? s : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
	if (Array.isArray(value)) {
		return value.find(
			(item): item is Record<string, unknown> =>
				item != null && typeof item === "object" && !Array.isArray(item),
		) ?? null;
	}
	return value != null && typeof value === "object"
		? (value as Record<string, unknown>)
		: null;
}

function imageUrl(value: unknown): string | null {
	if (typeof value === "string") return asNullableString(value);
	if (Array.isArray(value)) {
		for (const item of value) {
			const url = imageUrl(item);
			if (url) return url;
		}
		return null;
	}
	if (value && typeof value === "object") {
		const row = value as Record<string, unknown>;
		return imageUrl(
			row.url ??
				row.publicUrl ??
				row.public_url ??
				row.imageUrl ??
				row.image_url,
		);
	}
	return null;
}

export function offerServiceImage(...values: unknown[]): string | null {
	for (const value of values) {
		const url = imageUrl(value);
		if (url) return url;
	}
	return null;
}

function bookingAddressText(value: unknown): string | null {
	if (typeof value === "string") return asNullableString(value);
	const row = asRecord(value);
	if (!row) return null;
	return [
		row.address ?? row.Address,
		row.locality ?? row.Locality,
		row.landmark ?? row.Landmark,
	]
		.map(asNullableString)
		.filter(Boolean)
		.join(", ") || null;
}

function customerDisplayName(row: Record<string, unknown>): string | null {
	const full = asNullableString(row.fullName ?? row.full_name);
	if (full) return full;
	const first = asNullableString(row.first_name ?? row.firstName) ?? "";
	const last = asNullableString(row.last_name ?? row.lastName) ?? "";
	const joined = [first, last].filter(Boolean).join(" ").trim();
	if (joined) return joined;
	return asNullableString(row.user_name ?? row.userName);
}

export function mapOffer(row: Record<string, unknown>): ServiceOffer {
	const service = asRecord(
		row.service ?? row.serviceModel ?? row.service_model,
	);
	return {
		id: String(row.id ?? ""),
		serviceId:
			row.service_id != null
				? String(row.service_id)
				: row.serviceId != null
					? String(row.serviceId)
					: null,
		customerId:
			row.customer_id != null
				? String(row.customer_id)
				: row.customerId != null
					? String(row.customerId)
					: null,
		providerId:
			row.provider_id != null
				? String(row.provider_id)
				: row.providerId != null
					? String(row.providerId)
					: null,
		offeredPrice:
			row.offered_price != null
				? Number(row.offered_price)
				: row.offeredPrice != null
					? Number(row.offeredPrice)
					: null,
		message: asNullableString(row.message),
		serviceDescription: asNullableString(
			row.service_description ?? row.serviceDescription,
		),
		bookingDate: asNullableString(row.bookingDate ?? row.booking_date),
		bookingAddress: bookingAddressText(
			row.bookingAddress ?? row.booking_address,
		),
		status: String(row.status ?? "pending"),
		bookingId:
			row.booking_id != null
				? String(row.booking_id)
				: row.bookingId != null
					? String(row.bookingId)
					: null,
		serviceName:
			row.serviceName != null
				? String(row.serviceName)
				: row.service_name != null
					? String(row.service_name)
					: asNullableString(
							service?.serviceName ?? service?.service_name,
						),
		serviceImage: offerServiceImage(
			row.serviceImage,
			row.service_image,
			service?.serviceImage,
			service?.service_image,
		),
		customerName:
			row.customerName != null
				? String(row.customerName)
				: row.customer_name != null
					? String(row.customer_name)
					: null,
		customerPhone: asNullableString(
			row.customerPhone ?? row.customer_phone ?? row.phoneNumber,
		),
		customerEmail: asNullableString(
			row.customerEmail ?? row.customer_email ?? row.email,
		),
		createdAt:
			row.created_at != null
				? String(row.created_at)
				: row.createdAt != null
					? String(row.createdAt)
					: null,
	};
}

async function hydrateProviderOfferServices(
	offers: ServiceOffer[],
	providerId: string | null,
): Promise<void> {
	if (!providerId || !offers.some((offer) => offer.serviceId)) return;
	const { services, error } = await fetchProviderServices(providerId);
	if (error) {
		console.error("fetchProviderOffers service hydration", error);
		return;
	}
	const byId = new Map(services.map((service) => [service.id, service]));
	for (const offer of offers) {
		const service = offer.serviceId ? byId.get(offer.serviceId) : null;
		if (!service) continue;
		offer.serviceName ||= service.serviceName;
		offer.serviceImage ||= service.serviceImage[0] ?? null;
	}
}

export async function fetchProviderOffers(
	providerId: string,
	authUserId?: string,
): Promise<{ offers: ServiceOffer[]; error: string | null }> {
	if (!providerId && !authUserId) {
		return { offers: [], error: "Missing provider id" };
	}

	if (isBackendMode()) {
		try {
			const rows = await apiFetchAllPages<Record<string, unknown>>(
					"/providers/me/offers",
				{},
				{ auth: true },
			);
			const offers = rows.map((r) => mapOffer(r));
			await hydrateProviderOfferServices(
				offers,
				providerId || authUserId || offers[0]?.providerId || null,
			);
			return { offers, error: null };
		} catch (e) {
			return {
				offers: [],
				error: e instanceof Error ? e.message : "Failed to load offers",
			};
		}
	}

	const ids = [...new Set([providerId, authUserId].filter(Boolean))] as string[];

	const { data, error } = await getSupabase()
		.from("service_offer")
		.select("*")
		.in("provider_id", ids)
		.order("created_at", { ascending: false });

	if (error) {
		// try camelCase column
		const retry = await getSupabase()
			.from("service_offer")
			.select("*")
			.in("providerId", ids)
			.order("createdAt", { ascending: false });
		if (retry.error) {
			console.error("fetchProviderOffers", error);
			return { offers: [], error: error.message };
		}
		return {
			offers: (retry.data ?? []).map((r) =>
				mapOffer(r as Record<string, unknown>),
			),
			error: null,
		};
	}

	const offers = (data ?? []).map((r) =>
		mapOffer(r as Record<string, unknown>),
	);

	// Hydrate service names / images
	const serviceIds = [
		...new Set(offers.map((o) => o.serviceId).filter(Boolean)),
	] as string[];
	if (serviceIds.length) {
		const { data: services } = await getSupabase()
			.from("service")
			.select("id, serviceName, serviceImage")
			.in("id", serviceIds);
		const byId = new Map<string, Record<string, unknown>>();
		for (const s of services ?? []) {
			byId.set(String((s as { id: string }).id), s as Record<string, unknown>);
		}
		for (const o of offers) {
			if (!o.serviceId || !byId.has(o.serviceId)) continue;
			const s = byId.get(o.serviceId)!;
			if (!o.serviceName && s.serviceName != null) {
				o.serviceName = String(s.serviceName);
			}
			o.serviceImage ||= offerServiceImage(
				s.serviceImage,
				s.service_image,
			);
		}
	}

	return { offers, error: null };
}

export async function fetchOfferById(
	offerId: string,
): Promise<{ offer: ServiceOffer | null; error: string | null }> {
	if (!offerId) return { offer: null, error: "Missing offer id" };

	if (isBackendMode()) {
		try {
			const row = await apiFetch<Record<string, unknown>>(
				`/offers/${offerId}`,
				{ auth: true },
			);
			const offer = mapOffer(row);
			await hydrateProviderOfferServices([offer], offer.providerId);
			return { offer, error: null };
		} catch (e) {
			return {
				offer: null,
				error: e instanceof Error ? e.message : "Offer not found",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("service_offer")
		.select("*")
		.eq("id", offerId)
		.maybeSingle();

	if (error) {
		console.error("fetchOfferById", error);
		return { offer: null, error: error.message };
	}
	if (!data) return { offer: null, error: null };

	const offer = mapOffer(data as Record<string, unknown>);
	if (offer.serviceId) {
		const { data: service } = await getSupabase()
			.from("service")
			.select("id, serviceName, serviceImage")
			.eq("id", offer.serviceId)
			.maybeSingle();
		if (service) {
			const s = service as Record<string, unknown>;
			if (!offer.serviceName && s.serviceName != null) {
				offer.serviceName = String(s.serviceName);
			}
			if (
				!offer.serviceImage &&
				(s.serviceImage != null || s.service_image != null)
			) {
				offer.serviceImage = offerServiceImage(
					s.serviceImage,
					s.service_image,
				);
			}
		}
	}
	if (offer.customerId) {
		let customerRow: Record<string, unknown> | null = null;
		const byId = await getSupabase()
			.from("customer")
			.select("*")
			.eq("id", offer.customerId)
			.maybeSingle();
		if (byId.data) {
			customerRow = byId.data as Record<string, unknown>;
		} else {
			const byUser = await getSupabase()
				.from("customer")
				.select("*")
				.eq("user_id", offer.customerId)
				.maybeSingle();
			if (byUser.data) customerRow = byUser.data as Record<string, unknown>;
		}
		if (customerRow) {
			offer.customerName =
				offer.customerName || customerDisplayName(customerRow);
			const phone = asNullableString(
				customerRow.phone ??
					customerRow.phoneNumber ??
					customerRow.phone_number,
			);
			const code = asNullableString(
				customerRow.countryCode ?? customerRow.country_code,
			);
			offer.customerPhone =
				offer.customerPhone ||
				(phone && code ? `${code} ${phone}` : phone);
			offer.customerEmail =
				offer.customerEmail || asNullableString(customerRow.email);
		}
	}
	return { offer, error: null };
}

export async function respondToOffer(params: {
	offerId: string;
	accept: boolean;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			const action = params.accept ? "accept" : "reject";
			await apiFetch(`/providers/me/offers/${params.offerId}/${action}`, {
				method: "POST",
				auth: true,
				body: {},
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Update failed",
			};
		}
	}

	const { error } = await getSupabase()
		.from("service_offer")
		.update({
			status: params.accept ? "accepted" : "rejected",
			updated_at: new Date().toISOString(),
		})
		.eq("id", params.offerId)
		.eq("status", "pending");

	if (error) {
		console.error("respondToOffer", error);
		return { ok: false, error: error.message };
	}
	return { ok: true, error: null };
}

export function formatOfferPrice(price: number | null): string {
	if (price == null || Number.isNaN(price)) return "—";
	return formatAmount(String(price));
}
