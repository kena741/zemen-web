import { effectiveBillingPeriodEnd } from "@/lib/recurring";

export interface BookingAddress {
	locality?: string | null;
	address?: string | null;
	landmark?: string | null;
	latitude?: number | null;
	longitude?: number | null;
}

export interface BookingServiceSummary {
	id: string;
	serviceName: string | null;
	price: string | null;
	duration: string | null;
	serviceImage: string[];
	pricingType?: string | null;
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
	categoryName?: string | null;
	subCategoryName?: string | null;
	reviewCount?: number | null;
	reviewSum?: number | null;
}

export interface ExtraCharge {
	id: string | null;
	chargeDetail: string | null;
	extraCharge: string | null;
}

export interface ServiceProof {
	id: string | null;
	bookingId: string | null;
	title: string | null;
	description: string | null;
	image: string[];
}

export interface Booking {
	id: string;
	customerId: string | null;
	providerId: string | null;
	serviceId: string | null;
	handymanId: string | null;
	firstName: string | null;
	lastName: string | null;
	phoneNumber: string | null;
	/** Display names and contact email sent by the backend booking payload. */
	providerName?: string | null;
	providerPhone?: string | null;
	customerName?: string | null;
	email?: string | null;
	bookingDate: string | null;
	startTime: string | null;
	endTime: string | null;
	otp: string | null;
	description: string | null;
	totalAmount: string | null;
	subTotal: string | null;
	/** Stored ETB discount snapshot when present. */
	discount: string | null;
	quantity: string | null;
	reason: string | null;
	status: string | null;
	paymentType: string | null;
	paymentCompleted: boolean;
	/** Raw payment_status column: payment_completed, payment_cancelled, ... */
	paymentStatus: string | null;
	providerMySelf: boolean;
	extraChargeAmount: string | null;
	extraCharge: ExtraCharge | null;
	serviceProof: ServiceProof | null;
	bookingAddress: BookingAddress | null;
	service: BookingServiceSummary | null;
	createdAt: string | null;
	currentPeriodStart: string | null;
	currentPeriodEnd: string | null;
	nextCycleDue: boolean;
}

function asString(value: unknown): string | null {
	if (value == null) return null;
	const s = String(value).trim();
	return s.length ? s : null;
}

function asBool(value: unknown, fallback = false): boolean {
	if (value == null) return fallback;
	return Boolean(value);
}

/** Images arrive as `string[]` (legacy) or `[{ url }]` (staging). */
function parseImages(raw: unknown): string[] {
	const list = Array.isArray(raw) ? raw : raw != null ? [raw] : [];
	return list
		.map((img) => {
			if (typeof img === "string") return img.trim();
			if (img && typeof img === "object") {
				const map = img as Record<string, unknown>;
				return asString(map.url ?? map.publicUrl ?? map.public_url) ?? "";
			}
			return "";
		})
		.filter(Boolean);
}

function parseAddress(raw: unknown): BookingAddress | null {
	if (raw == null) return null;
	let map: Record<string, unknown> | null = null;
	if (typeof raw === "object" && !Array.isArray(raw)) {
		map = raw as Record<string, unknown>;
	} else if (Array.isArray(raw) && raw.length && typeof raw[0] === "object") {
		map = raw[0] as Record<string, unknown>;
	} else if (typeof raw === "string" && raw.trim()) {
		try {
			const parsed = JSON.parse(raw) as unknown;
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
				map = parsed as Record<string, unknown>;
			}
		} catch {
			return { address: raw };
		}
	}
	if (!map) return null;
	const location =
		map.location && typeof map.location === "object" && !Array.isArray(map.location)
			? (map.location as Record<string, unknown>)
			: null;
	const latRaw = map.latitude ?? map.lat ?? location?.latitude ?? location?.lat;
	const lngRaw =
		map.longitude ?? map.lng ?? location?.longitude ?? location?.lng;
	return {
		locality: asString(map.locality ?? map.Locality),
		address: asString(map.address ?? map.Address),
		landmark: asString(map.landmark ?? map.Landmark),
		latitude: latRaw != null ? Number(latRaw) : null,
		longitude: lngRaw != null ? Number(lngRaw) : null,
	};
}

export function parseService(
	raw: unknown,
	fallbackId: string | null,
	fallback?: { serviceName?: string | null; serviceImage?: string[] },
): BookingServiceSummary | null {
	const fallbackName = fallback?.serviceName ?? null;
	const fallbackImages = fallback?.serviceImage ?? [];

	if (raw == null) {
		return fallbackId || fallbackName || fallbackImages.length
			? {
					id: fallbackId ?? "",
					serviceName: fallbackName,
					price: null,
					duration: null,
					serviceImage: fallbackImages,
				}
			: null;
	}

	let map: Record<string, unknown> | null = null;
	if (typeof raw === "object" && !Array.isArray(raw)) {
		map = raw as Record<string, unknown>;
	} else if (Array.isArray(raw) && raw.length && typeof raw[0] === "object") {
		map = raw[0] as Record<string, unknown>;
	} else if (typeof raw === "string" && raw.trim()) {
		try {
			const parsed = JSON.parse(raw) as unknown;
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
				map = parsed as Record<string, unknown>;
			}
		} catch {
			return null;
		}
	}
	if (!map) return null;

	const images = parseImages(
		map.serviceImage ?? map.service_image ?? map.service_images,
	);

	const categoryRaw = map.categoryModel ?? map.category_model ?? map.category;
	const categoryMap =
		categoryRaw && typeof categoryRaw === "object" && !Array.isArray(categoryRaw)
			? (categoryRaw as Record<string, unknown>)
			: null;
	const subCategoryRaw =
		map.subCategoryModel ?? map.sub_category_model ?? map.subCategory;
	const subCategoryMap =
		subCategoryRaw &&
		typeof subCategoryRaw === "object" &&
		!Array.isArray(subCategoryRaw)
			? (subCategoryRaw as Record<string, unknown>)
			: null;

	const reviewCount = Number(map.reviewCount ?? map.review_count);
	const reviewSum = Number(map.reviewSum ?? map.review_sum);

	return {
		id: asString(map.id) ?? fallbackId ?? "",
		serviceName: asString(map.serviceName ?? map.service_name) ?? fallbackName,
		price: asString(map.price),
		duration: asString(map.duration),
		serviceImage: images.length ? images : fallbackImages,
		pricingType: asString(map.pricing_type ?? map.pricingType),
		billingInterval: asString(map.billing_interval ?? map.billingInterval),
		billingIntervalCount:
			Number(map.billing_interval_count ?? map.billingIntervalCount ?? 1) || 1,
		categoryName:
			asString(categoryMap?.categoryName ?? categoryMap?.category_name) ??
			asString(map.categoryName ?? map.category_name),
		subCategoryName:
			asString(
				subCategoryMap?.subCategoryName ?? subCategoryMap?.sub_category_name,
			) ?? asString(map.subCategoryName ?? map.sub_category_name),
		reviewCount: Number.isFinite(reviewCount) ? reviewCount : null,
		reviewSum: Number.isFinite(reviewSum) ? reviewSum : null,
	};
}

function asObject(raw: unknown): Record<string, unknown> | null {
	if (raw == null) return null;
	if (typeof raw === "object" && !Array.isArray(raw)) {
		return raw as Record<string, unknown>;
	}
	if (typeof raw === "string" && raw.trim()) {
		try {
			const parsed = JSON.parse(raw) as unknown;
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
				return parsed as Record<string, unknown>;
			}
		} catch {
			return null;
		}
	}
	return null;
}

function parseExtraCharge(raw: unknown): ExtraCharge | null {
	const map = asObject(raw);
	if (!map) return null;
	return {
		id: asString(map.id),
		chargeDetail: asString(map.chargeDetail),
		extraCharge: asString(map.extraCharge),
	};
}

function parseServiceProof(raw: unknown): ServiceProof | null {
	const map = asObject(raw);
	if (!map) return null;
	const images = Array.isArray(map.image)
		? map.image.map(String).filter(Boolean)
		: map.image != null
			? [String(map.image)].filter(Boolean)
			: [];
	return {
		id: asString(map.id),
		bookingId: asString(map.bookingId ?? map.booking_id),
		title: asString(map.title),
		description: asString(map.description),
		image: images,
	};
}

export function mapBookingRow(row: Record<string, unknown>): Booking {
	const serviceId = asString(row.serviceId ?? row.service_id);
	return {
		id: String(row.id ?? ""),
		customerId: asString(row.customerId ?? row.customer_id),
		providerId: asString(row.providerId ?? row.provider_id),
		serviceId,
		handymanId: asString(row.handymanId ?? row.handyman_id),
		firstName: asString(row.firstName),
		lastName: asString(row.lastName),
		phoneNumber: asString(row.phoneNumber),
		providerName: asString(
			row.providerName ??
				row.provider_name ??
				(row.provider as Record<string, unknown> | null)?.name ??
				(row.provider as Record<string, unknown> | null)?.providerName,
		),
		providerPhone: asString(
			row.providerPhone ??
				row.provider_phone ??
				row.providerPhoneNumber ??
				row.provider_phone_number ??
				(row.provider as Record<string, unknown> | null)?.phoneNumber ??
				(row.provider as Record<string, unknown> | null)?.phone_number ??
				(row.provider as Record<string, unknown> | null)?.phone,
		),
		customerName: asString(row.customerName ?? row.customer_name),
		email: asString(row.email),
		bookingDate: asString(row.bookingDate),
		startTime: asString(row.startTime),
		endTime: asString(row.endTime),
		otp: asString(row.otp),
		description: asString(row.description),
		totalAmount: asString(row.totalAmount),
		subTotal: asString(row.subTotal),
		discount: asString(row.discount),
		quantity: asString(row.quantity),
		reason: asString(row.reason),
		status: asString(row.status),
		paymentType: asString(row.paymentType),
		paymentCompleted: asBool(row.paymentCompleted),
		paymentStatus: asString(row.payment_status ?? row.paymentStatus),
		providerMySelf: asBool(row.providerMySelf),
		extraChargeAmount: asString(row.extraChargeAmount),
		extraCharge: parseExtraCharge(row.extraChargeModel ?? row.extraCharge),
		serviceProof: parseServiceProof(
			row.serviceProof ?? row.service_proof ?? row.serviceProofModel,
		),
		bookingAddress: parseAddress(row.bookingAddress),
		service: parseService(
			row.serviceDetails ?? row.service_details ?? row.service,
			serviceId,
			{
				serviceName: asString(row.serviceName ?? row.service_name),
				serviceImage: parseImages(row.serviceImage ?? row.service_image),
			},
		),
		createdAt: asString(row.createdAt),
		currentPeriodStart: asString(
			row.currentPeriodStart ?? row.current_period_start,
		),
		currentPeriodEnd: asString(row.currentPeriodEnd ?? row.current_period_end),
		nextCycleDue: asBool(row.nextCycleDue ?? row.next_cycle_due),
	};
}

export function bookingCurrentPeriodEnd(
	booking: Pick<
		Booking,
		"currentPeriodStart" | "currentPeriodEnd" | "createdAt" | "service"
	>,
): string | null {
	return effectiveBillingPeriodEnd({
		currentPeriodStart: booking.currentPeriodStart,
		createdAt: booking.createdAt,
		currentPeriodEnd: booking.currentPeriodEnd,
		billingInterval: booking.service?.billingInterval,
		billingIntervalCount: booking.service?.billingIntervalCount,
	});
}

export function customerDisplayName(booking: Booking): string {
	const parts = [booking.firstName, booking.lastName]
		.map((p) => p?.trim())
		.filter(Boolean);
	if (parts.length) return parts.join(" ");
	return booking.customerName?.trim() || "Customer";
}

export function formatAmount(
	amount: string | number | null | undefined,
): string {
	if (amount == null || amount === "") return "—";
	const n = Number(amount);
	if (Number.isNaN(n)) return String(amount);
	return `ETB ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
	if (!iso) return "—";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return d.toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
}
