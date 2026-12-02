import type { SupabaseClient } from "@supabase/supabase-js";

import {
	loadChapaSecretKey,
	resolveChapaWalletCreditAmount,
	verifyChapaTransaction,
} from "@/lib/chapa";
import { invokeEdgeFunction } from "@/lib/edge-functions";

export async function hasWalletTxForRef(
	admin: SupabaseClient,
	txRef: string,
): Promise<boolean> {
	const { data } = await admin
		.from("wallet_transaction")
		.select("id")
		.eq("transactionId", txRef)
		.maybeSingle();
	return Boolean(data);
}

export async function creditWalletTopUp(params: {
	admin: SupabaseClient;
	userId: string;
	amount: string;
	txRef: string;
	accountType: "customer" | "provider";
	note?: string;
}): Promise<{ ok: boolean; error: string | null }> {
	const { admin, userId, amount, txRef, accountType } = params;
	if (await hasWalletTxForRef(admin, txRef)) {
		return { ok: true, error: null };
	}

	const table = accountType === "customer" ? "customer" : "provider";
	const walletCol = accountType === "customer" ? "wallet_amount" : "walletAmount";

	const { data: row } = await admin
		.from(table)
		.select(walletCol)
		.eq("id", userId)
		.maybeSingle();

	const current = Number(
		(row as Record<string, unknown> | null)?.[walletCol] ?? 0,
	) || 0;
	const add = Number(amount) || 0;
	const next = (current + add).toFixed(2);

	const txId = crypto.randomUUID();
	const { error: txErr } = await admin.from("wallet_transaction").insert({
		id: txId,
		userId,
		amount: add.toFixed(2),
		createdDate: new Date().toISOString(),
		paymentType: "chapa",
		transactionId: txRef,
		isCredit: true,
		type: accountType,
		note: params.note ?? "Wallet top up",
	});

	if (txErr) return { ok: false, error: txErr.message };

	const { error: balErr } = await admin
		.from(table)
		.update({ [walletCol]: next })
		.eq("id", userId);

	if (balErr) return { ok: false, error: balErr.message };
	return { ok: true, error: null };
}

export async function verifyAndCreditWallet(params: {
	admin: SupabaseClient;
	txRef: string;
	fallbackAmount: string;
	userId: string;
	accountType: "customer" | "provider";
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const secret = await loadChapaSecretKey(params.admin);
	if (!secret) return { ok: false, error: "Chapa is not configured" };

	const verified = await verifyChapaTransaction(secret, params.txRef);
	if (!verified.ok) {
		return { ok: false, pending: verified.pending, error: verified.error };
	}

	const creditAmount = resolveChapaWalletCreditAmount(
		verified.data,
		params.fallbackAmount,
	);
	return creditWalletTopUp({
		admin: params.admin,
		userId: params.userId,
		amount: creditAmount,
		txRef: params.txRef,
		accountType: params.accountType,
	});
}

export async function verifyProviderActivation(params: {
	txRef: string;
	providerId: string;
	amount: string;
}): Promise<{ ok: boolean; error: string | null }> {
	const { data, error } = await invokeEdgeFunction<{
		success?: boolean;
		message?: string;
	}>("verify-chapa-activation", {
		txRef: params.txRef,
		providerId: params.providerId,
		amount: params.amount,
	});

	if (error) return { ok: false, error };
	if (data?.success === false) {
		return { ok: false, error: data.message || "Activation verify failed" };
	}
	return { ok: true, error: null };
}

export async function verifyServiceTierPayment(params: {
	txRef: string;
	providerId: string;
	userId: string;
	fromTierMax: number;
	toTierMax: number;
	amount: string;
}): Promise<{ ok: boolean; error: string | null }> {
	const { data, error } = await invokeEdgeFunction<{
		success?: boolean;
		message?: string;
	}>("verify-service-tier-payment", {
		txRef: params.txRef,
		providerId: params.providerId,
		userId: params.userId,
		fromTierMax: params.fromTierMax,
		toTierMax: params.toTierMax,
		amount: params.amount,
	});

	if (error) return { ok: false, error };
	if (data?.success === false) {
		return { ok: false, error: data.message || "Tier payment verify failed" };
	}
	return { ok: true, error: null };
}

export async function finalizeBookingChapaPayment(params: {
	admin: SupabaseClient;
	txRef: string;
	bookingId: string;
	fallbackAmount: string;
	remainingBalance?: boolean;
	extraPayment?: boolean;
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const secret = await loadChapaSecretKey(params.admin);
	if (!secret) return { ok: false, error: "Chapa is not configured" };

	const verified = await verifyChapaTransaction(secret, params.txRef);
	if (!verified.ok) {
		if (verified.failed) {
			const { data: booking, error: bookingError } = await params.admin
				.from("booked_service")
				.select("paymentCompleted, paymentType, status")
				.eq("id", params.bookingId)
				.maybeSingle();

			if (bookingError) {
				return {
					ok: false,
					error: `${verified.error}; failed to check booking status: ${bookingError.message}`,
				};
			}

			const row = booking as Record<string, unknown> | null;
			if (
				row?.status === "pending" &&
				row.paymentCompleted === false &&
				String(row.paymentType ?? "").toLowerCase() === "chapa"
			) {
				const { error: rejectError } = await params.admin
					.from("booked_service")
					.update({ status: "rejected", reason: "Payment failed" })
					.eq("id", params.bookingId)
					.eq("status", "pending")
					.eq("paymentCompleted", false)
					.eq("paymentType", "chapa");

				if (rejectError) {
					return {
						ok: false,
						error: `${verified.error}; failed to reject unpaid booking: ${rejectError.message}`,
					};
				}
			}
		}
		return {
			ok: false,
			pending: verified.pending,
			error: verified.error,
		};
	}

	const { data: booking, error: bookingError } = await params.admin
		.from("booked_service")
		.select(
			"id, customer_id, paymentCompleted, totalAmount, subTotal, status",
		)
		.eq("id", params.bookingId)
		.maybeSingle();

	if (bookingError) return { ok: false, error: bookingError.message };
	if (!booking) return { ok: false, error: "Booking not found" };

	const row = booking as Record<string, unknown>;
	const customerId = String(row.customer_id ?? "").trim();
	const paidAmount = Number(verified.data.amount ?? params.fallbackAmount);
	if (!customerId || !Number.isFinite(paidAmount) || paidAmount <= 0) {
		return { ok: false, error: "Unable to record booking payment." };
	}

	const isTopUp = params.remainingBalance === true || params.extraPayment === true;
	if (row.paymentCompleted === true && !isTopUp) {
		return { ok: true, error: null };
	}

	const note = params.remainingBalance
		? `Remaining balance via Chapa:${params.txRef}`
		: params.extraPayment
			? `Extra charge via Chapa:${params.txRef}`
			: "Service fee paid via Chapa";

	const { data: existingPayment, error: paymentLookupError } = await params.admin
		.from("wallet_transaction")
		.select("id")
		.eq("transactionId", params.bookingId)
		.eq("type", "customer")
		.eq("paymentType", "chapa")
		.eq("isCredit", false)
		.eq("note", note)
		.maybeSingle();
	if (paymentLookupError) {
		return { ok: false, error: paymentLookupError.message };
	}
	if (!existingPayment) {
		// Initial pay: also skip if any prior Chapa debit exists for this booking.
		if (!isTopUp) {
			const { data: anyPrior } = await params.admin
				.from("wallet_transaction")
				.select("id")
				.eq("transactionId", params.bookingId)
				.eq("type", "customer")
				.eq("paymentType", "chapa")
				.eq("isCredit", false)
				.maybeSingle();
			if (!anyPrior) {
				const { error: paymentError } = await params.admin
					.from("wallet_transaction")
					.insert({
						id: crypto.randomUUID(),
						userId: customerId,
						amount: paidAmount.toFixed(2),
						createdDate: new Date().toISOString(),
						paymentType: "chapa",
						transactionId: params.bookingId,
						isCredit: false,
						type: "customer",
						note,
					});
				if (paymentError) {
					return { ok: false, error: paymentError.message };
				}
			}
		} else {
			const { error: paymentError } = await params.admin
				.from("wallet_transaction")
				.insert({
					id: crypto.randomUUID(),
					userId: customerId,
					amount: paidAmount.toFixed(2),
					createdDate: new Date().toISOString(),
					paymentType: "chapa",
					transactionId: params.bookingId,
					isCredit: false,
					type: "customer",
					note,
				});
			if (paymentError) {
				return { ok: false, error: paymentError.message };
			}
		}
	}

	const bookUpdate: Record<string, unknown> = {
		paymentCompleted: true,
		paymentType: "chapa",
	};
	if (params.extraPayment) {
		bookUpdate.status = "pending_approval";
	} else if (params.remainingBalance) {
		const full = Math.max(
			0,
			Number(row.subTotal) || Number(row.totalAmount) || paidAmount,
		);
		bookUpdate.totalAmount = String(Math.round(full * 100) / 100);
	} else {
		bookUpdate.totalAmount = paidAmount.toFixed(2);
	}

	const { error } = await params.admin
		.from("booked_service")
		.update(bookUpdate)
		.eq("id", params.bookingId);

	if (error) return { ok: false, error: error.message };
	return { ok: true, error: null };
}

export async function verifyFeaturedRequestPayment(params: {
	txRef: string;
	providerId: string;
	userId: string;
	amount: string;
	serviceId: string;
}): Promise<{ ok: boolean; error: string | null }> {
	const { data, error } = await invokeEdgeFunction<{
		success?: boolean;
		message?: string;
	}>("verify-featured-request-payment", {
		txRef: params.txRef,
		providerId: params.providerId,
		userId: params.userId,
		amount: params.amount,
		serviceId: params.serviceId,
	});

	if (error) return { ok: false, error };
	if (data?.success === false) {
		return { ok: false, error: data.message || "Featured payment verify failed" };
	}
	return { ok: true, error: null };
}
