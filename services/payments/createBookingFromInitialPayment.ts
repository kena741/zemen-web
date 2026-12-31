import type { SupabaseClient } from "@supabase/supabase-js";

import type { BookingCheckoutDraft } from "@/lib/booking-checkout-draft";
import {
	isRecurringPricingType,
	stampRecurringPeriod,
} from "@/lib/recurring";

/**
 * After gateway verify succeeds: create a paid Booking once per tx_ref.
 * Idempotent via wallet_transaction.transactionId = tx_ref.
 */
export async function createBookingFromInitialPayment(params: {
	admin: SupabaseClient;
	txRef: string;
	gateway: "telebirr" | "chapa";
	draft: BookingCheckoutDraft;
	authUserId: string;
	paidAmount: number;
}): Promise<{ ok: boolean; bookingId: string | null; error: string | null }> {
	const { admin, txRef, gateway, draft, authUserId, paidAmount } = params;

	const { data: existingTx } = await admin
		.from("wallet_transaction")
		.select("id, note")
		.eq("transactionId", txRef)
		.eq("type", "customer")
		.eq("isCredit", false)
		.maybeSingle();

	if (existingTx) {
		const note = String(
			(existingTx as { note?: string }).note ?? "",
		);
		const m = /booking:([0-9a-f-]{36})/i.exec(note);
		if (m?.[1]) {
			return { ok: true, bookingId: m[1], error: null };
		}
		return {
			ok: false,
			bookingId: null,
			error: "Payment reference already used",
		};
	}

	if (draft.customerId !== authUserId) {
		const { data: customer } = await admin
			.from("customer")
			.select("id, user_id")
			.eq("id", draft.customerId)
			.maybeSingle();
		const custUserId = String(
			(customer as { user_id?: string } | null)?.user_id ?? "",
		).trim();
		if (custUserId !== authUserId && draft.customerId !== authUserId) {
			return { ok: false, bookingId: null, error: "Forbidden" };
		}
	}

	const bookingId = crypto.randomUUID();
	const otp = String(Math.floor(100000 + Math.random() * 900000));
	const now = new Date().toISOString();
	const lineGross = draft.price * draft.quantity;
	const discount = Number(draft.discount ?? 0) || 0;
	const subTotal =
		draft.subTotal != null
			? Number(draft.subTotal)
			: Math.max(0, lineGross - discount);
	const totalAmount =
		Number.isFinite(paidAmount) && paidAmount > 0
			? paidAmount
			: draft.totalAmount != null
				? Number(draft.totalAmount)
				: subTotal;
	const isPostJob = Boolean(draft.postJob);

	const payload: Record<string, unknown> = {
		id: bookingId,
		customer_id: draft.customerId,
		provider_id: draft.providerId,
		service_id: isPostJob ? null : draft.serviceId,
		firstName: draft.firstName,
		lastName: draft.lastName,
		phoneNumber: draft.phoneNumber ?? "",
		bookingDate: draft.bookingDate,
		startTime: draft.startTime,
		status: "pending",
		quantity: draft.quantity,
		subTotal,
		totalAmount,
		paymentType: draft.paymentType?.trim() || gateway,
		paymentCompleted: true,
		description: draft.description?.trim() || "",
		otp,
		bookingAddress: {
			address: draft.address,
			...(draft.location
				? { latitude: draft.location.lat, longitude: draft.location.lng }
				: {}),
		},
		createdAt: now,
		providerMySelf: false,
		postJob: isPostJob,
		postJobPayment: isPostJob,
	};
	if (draft.serviceDetails?.length) {
		payload.serviceDetails = draft.serviceDetails;
	}
	if (draft.coupon) payload.coupon = draft.coupon;
	if (discount > 0) payload.discount = String(discount);

	if (isRecurringPricingType(draft.pricingType)) {
		const period = stampRecurringPeriod({
			billingInterval: draft.billingInterval,
			billingIntervalCount: draft.billingIntervalCount,
		});
		payload.currentPeriodStart = period.currentPeriodStart;
		payload.currentPeriodEnd = period.currentPeriodEnd;
		payload.nextCycleDue = period.nextCycleDue;
	}

	const { error: insertErr } = await admin
		.from("booked_service")
		.insert(payload);
	if (insertErr) {
		return { ok: false, bookingId: null, error: insertErr.message };
	}

	const note = `booking:${bookingId} Service fee paid via ${gateway === "chapa" ? "Chapa" : "Telebirr"}`;
	const { error: txErr } = await admin.from("wallet_transaction").insert({
		id: crypto.randomUUID(),
		userId: draft.customerId,
		amount: totalAmount.toFixed(2),
		createdDate: now,
		paymentType: gateway,
		transactionId: txRef,
		isCredit: false,
		type: "customer",
		note,
	});
	if (txErr) {
		await admin.from("booked_service").delete().eq("id", bookingId);
		return { ok: false, bookingId: null, error: txErr.message };
	}

	return { ok: true, bookingId, error: null };
}
