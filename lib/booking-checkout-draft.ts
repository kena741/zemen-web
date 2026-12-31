/** Client Checkout Draft for Initial Payment (not a Booking). See CONTEXT.md / ADR 0001. */

export type BookingCheckoutDraft = {
	customerId: string;
	providerId: string;
	serviceId: string;
	firstName: string;
	lastName: string;
	phoneNumber: string;
	bookingDate: string;
	startTime: string;
	address: string;
	location?: { lat: number; lng: number } | null;
	description?: string;
	quantity: number;
	price: number;
	paymentType?: string;
	coupon?: Record<string, unknown> | null;
	discount?: number | null;
	subTotal?: number | null;
	totalAmount?: number | null;
	postJob?: boolean;
	serviceDetails?: Record<string, unknown>[] | null;
	pricingType?: string | null;
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
};

export function isBookingCheckoutDraft(
	value: unknown,
): value is BookingCheckoutDraft {
	if (!value || typeof value !== "object") return false;
	const d = value as Record<string, unknown>;
	return (
		typeof d.customerId === "string" &&
		typeof d.providerId === "string" &&
		typeof d.serviceId === "string" &&
		typeof d.firstName === "string" &&
		typeof d.lastName === "string" &&
		typeof d.bookingDate === "string" &&
		typeof d.startTime === "string" &&
		typeof d.address === "string" &&
		typeof d.quantity === "number" &&
		typeof d.price === "number"
	);
}
