import { PLATFORM_FEE_PERCENT, platformFeeAmount } from "@/lib/platform-fee";
import { isRecurringPricingType, remainingAmount } from "@/lib/recurring";

/** Matches mobile ServiceModel.discountAmount (≤100 = %, else fixed per unit). */
export function serviceDiscountAmount(
	discountRaw: string | null | undefined,
	unitPrice: number,
	quantity: number,
): number {
	const discountValue = Number(String(discountRaw ?? "").trim()) || 0;
	if (discountValue <= 0) return 0;
	const lineSubtotal = quantity * unitPrice;
	if (lineSubtotal <= 0) return 0;
	if (discountValue <= 100) {
		return Math.round(((lineSubtotal * discountValue) / 100) * 100) / 100;
	}
	const fixedTotal = quantity * discountValue;
	return Math.min(fixedTotal, lineSubtotal);
}

export function serviceDiscountIsPercent(
	discountRaw: string | null | undefined,
): boolean {
	const discountValue = Number(String(discountRaw ?? "").trim()) || 0;
	return discountValue > 0 && discountValue <= 100;
}

/**
 * Unit price → optional service discount → coupon → total.
 * Due now is the platform fee on the listed price; the rest goes to the provider.
 * Pass skipDiscount for custom/edited prices (matches mobile isPriceEdited).
 */
export function computeBookingPrice(params: {
	unitPrice: number;
	quantity: number;
	discountRaw?: string | null;
	/** When true (custom price), catalog service discount is not applied. */
	skipDiscount?: boolean;
	couponAmount?: number;
	pricingType?: string | null;
	/** Ignored: the platform fee replaces per-service prepayment. */
	prePayment?: boolean;
	prePaymentPercent?: number | null;
	/** Custom offer / bid: no charge now. */
	deferPayment?: boolean;
}) {
	const quantity = Math.max(1, Math.trunc(params.quantity) || 1);
	const unitPrice = Math.max(0, params.unitPrice);
	const subtotal = unitPrice * quantity;
	const serviceDiscount = params.skipDiscount
		? 0
		: serviceDiscountAmount(params.discountRaw, unitPrice, quantity);
	const afterServiceDiscount = Math.max(0, subtotal - serviceDiscount);
	const couponAmount = Math.max(0, params.couponAmount ?? 0);
	const total = Math.max(0, afterServiceDiscount - couponAmount);
	const isRecurring = isRecurringPricingType(params.pricingType);
	const prePayPercent = PLATFORM_FEE_PERCENT;
	const chargedNow = params.deferPayment
		? 0
		: platformFeeAmount(unitPrice, quantity);
	const remaining = remainingAmount(total, chargedNow);
	const hasPartialPrePayment = chargedNow > 0;

	return {
		subtotal,
		serviceDiscount,
		afterServiceDiscount,
		couponAmount,
		total,
		dueNow: chargedNow,
		remaining,
		prePayPercent,
		hasPartialPrePayment,
		isRecurring,
	};
}
