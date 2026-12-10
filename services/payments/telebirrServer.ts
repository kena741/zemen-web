import type { SupabaseClient } from "@supabase/supabase-js";

import {
	loadTelebirrConfig,
	queryTelebirrOrderStatus,
} from "@/lib/telebirr";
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

	const current =
		Number((row as Record<string, unknown> | null)?.[walletCol] ?? 0) || 0;
	const add = Number(amount) || 0;
	const next = (current + add).toFixed(2);

	const txId = crypto.randomUUID();
	const { error: txErr } = await admin.from("wallet_transaction").insert({
		id: txId,
		userId,
		amount: add.toFixed(2),
		createdDate: new Date().toISOString(),
		paymentType: "telebirr",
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

export async function verifyTelebirrPaid(params: {
	admin: SupabaseClient;
	txRef: string;
	fallbackAmount: string;
}): Promise<
	| { ok: true; amount: string }
	| { ok: false; pending?: boolean; error: string }
> {
	const config = await loadTelebirrConfig(params.admin);
	if (!config) return { ok: false, error: "Telebirr is not configured" };

	try {
		const status = await queryTelebirrOrderStatus({
			config,
			merchOrderId: params.txRef,
		});

		if (status.paid) {
			const amount =
				status.amount && Number(status.amount) > 0
					? Number(status.amount).toFixed(2)
					: Number(params.fallbackAmount).toFixed(2);
			return { ok: true, amount };
		}

		if (status.failed) {
			return {
				ok: false,
				error: `Telebirr status is ${status.tradeStatus || "failed"}`,
			};
		}

		return {
			ok: false,
			pending: true,
			error: `Telebirr status is ${status.tradeStatus || "pending"}`,
		};
	} catch (error: unknown) {
		const message =
			error instanceof Error ? error.message : "Telebirr verify failed";
		const pending =
			message.toLowerCase().includes("unavailable") ||
			message.toLowerCase().includes("timeout");
		return { ok: false, pending, error: message };
	}
}

export async function verifyAndCreditWallet(params: {
	admin: SupabaseClient;
	txRef: string;
	fallbackAmount: string;
	userId: string;
	accountType: "customer" | "provider";
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const verified = await verifyTelebirrPaid(params);
	if (!verified.ok) {
		return {
			ok: false,
			pending: verified.pending,
			error: verified.error,
		};
	}

	return creditWalletTopUp({
		admin: params.admin,
		userId: params.userId,
		amount: verified.amount,
		txRef: params.txRef,
		accountType: params.accountType,
	});
}

export async function verifyProviderActivation(params: {
	admin: SupabaseClient;
	txRef: string;
	providerId: string;
	amount: string;
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const verified = await verifyTelebirrPaid({
		admin: params.admin,
		txRef: params.txRef,
		fallbackAmount: params.amount,
	});
	if (!verified.ok) {
		return {
			ok: false,
			pending: verified.pending,
			error: verified.error,
		};
	}

	const { data, error } = await invokeEdgeFunction<{
		success?: boolean;
		message?: string;
	}>("verify-chapa-activation", {
		txRef: params.txRef,
		providerId: params.providerId,
		amount: verified.amount,
		paymentProvider: "telebirr",
		skipGatewayVerify: true,
	});

	if (!error && data?.success !== false) {
		return { ok: true, error: null };
	}

	// Local fallback when edge still expects Chapa verify.
	const { error: updateErr } = await params.admin
		.from("provider")
		.update({
			activation_tx_ref: params.txRef,
			isActive: true,
			is_active: true,
		})
		.eq("id", params.providerId);

	if (updateErr) {
		return {
			ok: false,
			error: error || data?.message || updateErr.message,
		};
	}
	return { ok: true, error: null };
}

async function applyPaidTelebirrServiceTier(params: {
	admin: SupabaseClient;
	txRef: string;
	providerId: string;
	userId: string;
	fromTierMax: number;
	toTierMax: number;
	amount: string;
}): Promise<{ ok: boolean; error: string | null }> {
	const { admin, txRef, providerId, toTierMax } = params;
	const amount = Number(params.amount);
	if (!Number.isFinite(amount) || amount <= 0) {
		return { ok: false, error: "Invalid tier payment amount" };
	}
	const amountStr = amount.toFixed(2);
	const now = new Date().toISOString();

	const { data: existingPayment } = await admin
		.from("service_tier_payment")
		.select("id, to_tier_max")
		.eq("tx_ref", txRef)
		.maybeSingle();

	const { data: provider, error: providerErr } = await admin
		.from("provider")
		.select("id, user_id, service_tier_max, service_tier_tx_ref, walletAmount")
		.eq("id", providerId)
		.maybeSingle();
	if (providerErr) return { ok: false, error: providerErr.message };
	if (!provider) return { ok: false, error: "Provider not found" };

	const fromTierMax =
		Number.isFinite(params.fromTierMax) && params.fromTierMax >= 0
			? params.fromTierMax
			: Number(provider.service_tier_max ?? 0) || 0;
	const userId =
		params.userId.trim() ||
		String(provider.user_id ?? providerId).trim() ||
		providerId;

	if (!existingPayment) {
		const { error: tierErr } = await admin.from("service_tier_payment").insert({
			provider_id: providerId,
			user_id: userId,
			from_tier_max: fromTierMax,
			to_tier_max: toTierMax,
			amount: Number(amountStr),
			tx_ref: txRef,
			chapa_status: "success",
			created_at: now,
		});
		if (
			tierErr &&
			tierErr.code !== "23505" &&
			!tierErr.message.toLowerCase().includes("duplicate")
		) {
			return { ok: false, error: tierErr.message };
		}
	}

	const { data: existingWalletTx } = await admin
		.from("wallet_transaction")
		.select("id")
		.eq("transactionId", txRef)
		.maybeSingle();

	let nextWallet = String(provider.walletAmount ?? "0");
	if (!existingWalletTx) {
		const currentWallet = Number(provider.walletAmount ?? 0) || 0;
		nextWallet = (currentWallet + amount).toFixed(2);
		const { error: walletTxErr } = await admin.from("wallet_transaction").insert({
			id: crypto.randomUUID(),
			amount: amountStr,
			createdDate: now,
			paymentType: "telebirr",
			transactionId: txRef,
			userId: providerId,
			isCredit: true,
			type: "provider",
			note:
				fromTierMax === 0
					? "Service listing plan activation (Telebirr)"
					: "Service listing plan upgrade (Telebirr)",
		});
		if (walletTxErr) return { ok: false, error: walletTxErr.message };
	}

	const providerUpdate: Record<string, unknown> = {
		service_tier_max: toTierMax,
		service_tier_paid_at: now,
		service_tier_tx_ref: txRef,
	};
	if (!existingWalletTx) providerUpdate.walletAmount = nextWallet;
	if (toTierMax >= 1) {
		providerUpdate.activation_paid = true;
		providerUpdate.activation_paid_at = now;
		providerUpdate.activation_tx_ref = txRef;
		providerUpdate.active = true;
	}

	const { error: updateErr } = await admin
		.from("provider")
		.update(providerUpdate)
		.eq("id", providerId);
	if (updateErr) return { ok: false, error: updateErr.message };
	return { ok: true, error: null };
}

export async function verifyServiceTierPayment(params: {
	admin: SupabaseClient;
	txRef: string;
	providerId: string;
	userId: string;
	fromTierMax: number;
	toTierMax: number;
	amount: string;
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const verified = await verifyTelebirrPaid({
		admin: params.admin,
		txRef: params.txRef,
		fallbackAmount: params.amount,
	});
	if (!verified.ok) {
		return {
			ok: false,
			pending: verified.pending,
			error: verified.error,
		};
	}

	// ponytail: edge verify-service-tier-payment is Chapa-only (targetTierMax + Chapa verify);
	// write the audit/activation rows here after Telebirr confirm.
	return applyPaidTelebirrServiceTier({
		admin: params.admin,
		txRef: params.txRef,
		providerId: params.providerId,
		userId: params.userId,
		fromTierMax: params.fromTierMax,
		toTierMax: params.toTierMax,
		amount: verified.amount,
	});
}

export async function finalizeBookingTelebirrPayment(params: {
	admin: SupabaseClient;
	txRef: string;
	bookingId: string;
	fallbackAmount: string;
	remainingBalance?: boolean;
	extraPayment?: boolean;
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const verified = await verifyTelebirrPaid({
		admin: params.admin,
		txRef: params.txRef,
		fallbackAmount: params.fallbackAmount,
	});
	if (!verified.ok) {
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
	const paidAmount = Number(params.fallbackAmount);
	const isTopUp =
		params.remainingBalance === true || params.extraPayment === true;
	if (row.paymentCompleted === true && !isTopUp) {
		return { ok: true, error: null };
	}

	if (customerId && Number.isFinite(paidAmount) && paidAmount > 0) {
		const note = params.remainingBalance
			? `Remaining balance via Telebirr:${params.txRef}`
			: params.extraPayment
				? `Extra charge via Telebirr:${params.txRef}`
				: "Service fee paid via Telebirr";
		const { data: existingPayment } = await params.admin
			.from("wallet_transaction")
			.select("id")
			.eq("transactionId", params.bookingId)
			.eq("type", "customer")
			.eq("paymentType", "telebirr")
			.eq("isCredit", false)
			.eq("note", note)
			.maybeSingle();
		if (!existingPayment) {
			let shouldInsert = true;
			if (!isTopUp) {
				const { data: anyPrior } = await params.admin
					.from("wallet_transaction")
					.select("id")
					.eq("transactionId", params.bookingId)
					.eq("type", "customer")
					.eq("paymentType", "telebirr")
					.eq("isCredit", false)
					.maybeSingle();
				if (anyPrior) shouldInsert = false;
			}
			if (shouldInsert) {
				const { error: paymentError } = await params.admin
					.from("wallet_transaction")
					.insert({
						id: crypto.randomUUID(),
						userId: customerId,
						amount: paidAmount.toFixed(2),
						createdDate: new Date().toISOString(),
						paymentType: "telebirr",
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
	}

	const bookUpdate: Record<string, unknown> = {
		paymentCompleted: true,
		paymentType: "telebirr",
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
	admin: SupabaseClient;
	txRef: string;
	providerId: string;
	userId: string;
	amount: string;
	serviceId: string;
}): Promise<{ ok: boolean; pending?: boolean; error: string | null }> {
	const verified = await verifyTelebirrPaid({
		admin: params.admin,
		txRef: params.txRef,
		fallbackAmount: params.amount,
	});
	if (!verified.ok) {
		return {
			ok: false,
			pending: verified.pending,
			error: verified.error,
		};
	}

	const { data, error } = await invokeEdgeFunction<{
		success?: boolean;
		message?: string;
	}>("verify-featured-request-payment", {
		txRef: params.txRef,
		providerId: params.providerId,
		userId: params.userId,
		amount: verified.amount,
		serviceId: params.serviceId,
		paymentProvider: "telebirr",
		skipGatewayVerify: true,
	});

	if (!error && data?.success !== false) {
		return { ok: true, error: null };
	}

	const { error: updateErr } = await params.admin
		.from("service")
		.update({
			feature_requested_at: new Date().toISOString(),
			feature_requested_status: "pending",
		})
		.eq("id", params.serviceId);

	if (updateErr) {
		return {
			ok: false,
			error: error || data?.message || updateErr.message,
		};
	}
	return { ok: true, error: null };
}
