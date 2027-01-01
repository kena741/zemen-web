/**
 * Platform service fee policy: the customer pays 10% of the listed price
 * (price x quantity, before discounts and coupons) to Zemen, then pays the
 * provider directly. The fee is not refunded and a paid booking cannot be
 * cancelled by the customer.
 */
export const PLATFORM_FEE_PERCENT = 10;

/**
 * Bookings created before this moment keep the old terms (escrow, cancel with
 * refund, remaining balance in app). Set it to the real deploy time.
 */
export const PLATFORM_FEE_POLICY_START = "2027-01-01T00:00:00+03:00";

export function platformFeeAmount(unitPrice: number, quantity = 1): number {
	const listed = Math.max(0, unitPrice) * Math.max(1, Math.trunc(quantity) || 1);
	return Math.round(listed * PLATFORM_FEE_PERCENT) / 100;
}

export function isPlatformFeeBooking(createdAt: unknown): boolean {
	const created = Date.parse(String(createdAt ?? ""));
	return (
		Number.isFinite(created) &&
		created >= Date.parse(PLATFORM_FEE_POLICY_START)
	);
}
