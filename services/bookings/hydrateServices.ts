import { apiFetch } from "@/lib/backend/client";
import { isRecurringPricingType } from "@/lib/recurring";
import {
	parseService,
	type Booking,
	type BookingServiceSummary,
} from "@/services/bookings/types";

/** Hydrate missing catalog metadata, including recurring billing details. */
export function needsServiceInfo(service: BookingServiceSummary | null): boolean {
	if (!service) return true;
	return (
		!service.serviceName ||
		service.serviceImage.length === 0 ||
		!service.pricingType ||
		(isRecurringPricingType(service.pricingType) && !service.billingInterval)
	);
}

export function mergeService(
	current: BookingServiceSummary | null,
	id: string,
	fetched: BookingServiceSummary | null,
): BookingServiceSummary | null {
	if (!fetched) return current;
	const images = current?.serviceImage.length
		? current.serviceImage
		: fetched.serviceImage;
	return {
		id: current?.id || id,
		serviceName: current?.serviceName ?? fetched.serviceName,
		price: current?.price ?? fetched.price,
		duration: current?.duration ?? fetched.duration,
		serviceImage: images,
		pricingType: current?.pricingType ?? fetched.pricingType,
		billingInterval: current?.billingInterval ?? fetched.billingInterval,
		billingIntervalCount:
			current?.billingIntervalCount ?? fetched.billingIntervalCount,
		categoryName: current?.categoryName ?? fetched.categoryName,
		subCategoryName: current?.subCategoryName ?? fetched.subCategoryName,
		reviewCount: current?.reviewCount ?? fetched.reviewCount,
		reviewSum: current?.reviewSum ?? fetched.reviewSum,
	};
}

export async function hydrateBookingServices(
	bookings: Booking[],
): Promise<Booking[]> {
	const ids = [
		...new Set(
			bookings
				.filter(
					(b) =>
						b.serviceId &&
						(needsServiceInfo(b.service) ||
							// A booking with a billing period needs its interval, or it reads as monthly.
							(Boolean(b.currentPeriodEnd || b.nextCycleDue) &&
								!b.service?.billingInterval)),
				)
				.map((b) => b.serviceId!),
		),
	];
	if (!ids.length) return bookings;

	const fetched = new Map<string, BookingServiceSummary | null>();
	await Promise.all(
		ids.map(async (id) => {
			try {
				const row = await apiFetch<Record<string, unknown>>(
					`/catalog/services/${id}`,
				);
				fetched.set(id, parseService(row, id));
			} catch {
				fetched.set(id, null);
			}
		}),
	);

	return bookings.map((booking) => {
		const id = booking.serviceId;
		if (!id) return booking;
		const service = mergeService(booking.service, id, fetched.get(id) ?? null);
		return service === booking.service ? booking : { ...booking, service };
	});
}
