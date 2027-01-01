import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { loadTelebirrConfig, refundTelebirrOrder } from "@/lib/telebirr";
import {
	customerBookingRefundAmount,
	resolveCustomerCancelRefundAmount,
} from "@/services/customer/bookingRefund";
import { createServerNotification } from "@/services/notifications/serverNotify";
import { sendServerSms } from "@/services/sms/smsServer";
import { adjustWalletBalance } from "@/services/wallet/walletAdjustServer";

function asNumber(value: unknown): number {
	const n = Number(value ?? 0);
	return Number.isFinite(n) ? n : 0;
}

/** Stable UUID so a second refund attempt hits the ledger primary key. */
function claimUuid(seed: string): string {
	const h = createHash("sha256").update(seed).digest("hex");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function isDuplicateTx(error: { code?: string | null; message?: string | null }) {
	return (
		error.code === "23505" ||
		String(error.message ?? "")
			.toLowerCase()
			.includes("duplicate")
	);
}

/**
 * Refund a cancelled/rejected booking to the customer wallet once per booking.
 * The wallet_transaction row with `booking-refund:{id}` is inserted before any
 * gateway or wallet money movement, so only one request can claim the refund.
 */
async function refundTelebirrPayments(params: {
	admin: SupabaseClient;
	bookingId: string;
	amount: number;
	reason: string;
}): Promise<{ refunded: number; error: string | null }> {
	const { admin, bookingId } = params;
	const { data: rows, error } = await admin
		.from("wallet_transaction")
		.select("amount, transactionId, note, paymentType, isCredit, type")
		.eq("type", "customer")
		.eq("isCredit", false)
		.or(`transactionId.eq.${bookingId},note.like.%booking:${bookingId}%`);
	if (error) return { refunded: 0, error: error.message };

	const byRef = new Map<string, number>();
	for (const raw of rows ?? []) {
		const row = raw as Record<string, unknown>;
		const paymentType = String(row.paymentType ?? "").toLowerCase();
		const note = String(row.note ?? "");
		if (!paymentType.includes("telebirr") && !note.includes("Telebirr")) {
			continue;
		}
		const transactionId = String(row.transactionId ?? "").trim();
		const noteRef = /via Telebirr:([A-Za-z0-9]+)/i.exec(note)?.[1];
		const txRef =
			transactionId && transactionId !== bookingId
				? transactionId
				: (noteRef ?? "").trim();
		if (!txRef) continue;
		const amount = asNumber(row.amount);
		if (amount <= 0) continue;
		byRef.set(txRef, (byRef.get(txRef) ?? 0) + amount);
	}
	if (byRef.size === 0) {
		return { refunded: 0, error: "No Telebirr payment reference" };
	}

	const config = await loadTelebirrConfig(admin);
	if (!config) return { refunded: 0, error: "Telebirr not configured" };

	let remaining = params.amount;
	let refunded = 0;
	let lastError: string | null = null;
	let index = 0;
	for (const [txRef, paid] of byRef) {
		if (remaining <= 0.009) break;
		index += 1;
		const part = Math.min(remaining, paid);
		if (part <= 0) continue;
		const result = await refundTelebirrOrder({
			config,
			merchOrderId: txRef,
			refundRequestNo: `br${bookingId.replace(/[^A-Za-z0-9]/g, "")}${index}`,
			amount: part,
			reason: params.reason,
		});
		if (result.ok) {
			refunded += part;
			remaining -= part;
		} else {
			lastError = result.error;
		}
	}
	return {
		refunded: Math.round(refunded * 100) / 100,
		error: lastError,
	};
}

export async function refundBookingToWallet(params: {
	admin: SupabaseClient;
	bookingId: string;
	bookingRow: Record<string, unknown>;
	note?: string;
}): Promise<{
	ok: boolean;
	refunded: number;
	newBalance: number | null;
	method?: "wallet" | "telebirr" | "none";
	alreadyRefunded?: boolean;
	error: string | null;
}> {
	const { admin, bookingId, bookingRow } = params;
	const refundTransactionId = `booking-refund:${bookingId}`;

	const { data: existingRows, error: lookupErr } = await admin
		.from("wallet_transaction")
		.select("id")
		.eq("transactionId", refundTransactionId)
		.eq("type", "customer")
		.eq("isCredit", true)
		.limit(1);
	if (lookupErr) {
		return { ok: false, refunded: 0, newBalance: null, error: lookupErr.message };
	}
	const existingRefund = existingRows?.[0] ?? null;

	const bookingCustomerId = String(
		bookingRow.customer_id ?? bookingRow.customerId ?? "",
	).trim();
	let customer: Record<string, unknown> | null = null;
	if (bookingCustomerId) {
		const { data, error } = await admin
			.from("customer")
			.select("id, user_id, wallet_amount, phone")
			.or(`id.eq.${bookingCustomerId},user_id.eq.${bookingCustomerId}`)
			.maybeSingle();
		if (error) {
			return { ok: false, refunded: 0, newBalance: null, error: error.message };
		}
		customer = (data as Record<string, unknown> | null) ?? null;
	}

	const balance = customer ? asNumber(customer.wallet_amount) : null;
	if (existingRefund) {
		return {
			ok: true,
			refunded: 0,
			newBalance: balance,
			alreadyRefunded: true,
			error: null,
		};
	}

	// Pay-first bookings are stored under the gateway reference with
	// `booking:{id}` in the note; later payments under the booking id.
	const { data: paidRows, error: debitErr } = await admin
		.from("wallet_transaction")
		.select("amount, userId, transactionId, note")
		.eq("type", "customer")
		.eq("isCredit", false)
		.or(`transactionId.eq.${bookingId},note.like.%booking:${bookingId}%`);
	if (debitErr) {
		return { ok: false, refunded: 0, newBalance: null, error: debitErr.message };
	}

	const allDebits = (paidRows ?? []).filter(
		(row) =>
			row.transactionId === bookingId ||
			String(row.note ?? "").includes(`booking:${bookingId}`),
	);
	// Recurring bookings with later cycle payments keep the earlier rule, so
	// cancelling does not also refund the first, already used period.
	const cycleDebits = allDebits.filter((row) => row.transactionId === bookingId);
	const debits =
		bookingRow.currentPeriodEnd && cycleDebits.length > 0
			? cycleDebits
			: allDebits;
	const debitTotal = customerBookingRefundAmount(debits);
	const paymentType = String(bookingRow.paymentType ?? "");
	let escrowAmount: number | null = null;
	if (paymentType.toLowerCase().includes("chapa")) {
		const { data: paymentRow } = await admin
			.from("payments")
			.select("amount")
			.eq("booking_id", bookingId)
			.maybeSingle();
		escrowAmount = asNumber(
			(paymentRow as { amount?: unknown } | null)?.amount,
		);
		if (escrowAmount <= 0) escrowAmount = null;
	}

	const refunded = resolveCustomerCancelRefundAmount({
		paymentCompleted: bookingRow.paymentCompleted,
		paymentType,
		totalAmount: bookingRow.totalAmount,
		subTotal: bookingRow.subTotal,
		debitTotal,
		escrowAmount,
	});
	if (refunded <= 0) {
		return {
			ok: true,
			refunded: 0,
			newBalance: balance,
			error: null,
		};
	}

	const customerId = String(customer?.id ?? "").trim();
	if (!customer || !customerId) {
		return {
			ok: false,
			refunded: 0,
			newBalance: null,
			error: "Customer wallet not found.",
		};
	}

	const txUserId = String(
		debits[0]?.userId ?? customerId ?? bookingCustomerId,
	);
	const orderShort = bookingId.slice(0, 6);
	const note = params.note ?? `Order #${orderShort} cancel refund`;

	// Claim the refund before any gateway refund or wallet credit.
	const claimId = claimUuid(refundTransactionId);
	const { error: claimErr } = await admin.from("wallet_transaction").insert({
		id: claimId,
		userId: txUserId,
		amount: refunded.toFixed(2),
		createdDate: new Date().toISOString(),
		paymentType: paymentType.trim() || "wallet",
		transactionId: refundTransactionId,
		isCredit: true,
		type: "customer",
		note: `${note} (refund processing)`,
	});
	if (claimErr) {
		if (isDuplicateTx(claimErr)) {
			return {
				ok: true,
				refunded: 0,
				newBalance: balance,
				method: "none",
				alreadyRefunded: true,
				error: null,
			};
		}
		return { ok: false, refunded: 0, newBalance: null, error: claimErr.message };
	}

	let telebirrRefunded = 0;
	// A booking's payment type shows only the latest payment, so also check for
	// earlier Telebirr payments when the last one came from the wallet.
	{
		const gateway = await refundTelebirrPayments({
			admin,
			bookingId,
			amount: refunded,
			reason: note,
		});
		telebirrRefunded = gateway.refunded;
		if (
			gateway.error &&
			telebirrRefunded <= 0 &&
			gateway.error !== "No Telebirr payment reference"
		) {
			console.warn("Telebirr refund failed; crediting customer wallet", {
				bookingId,
				error: gateway.error,
			});
		}
	}

	const walletCredit = Math.max(
		0,
		Math.round((refunded - telebirrRefunded) * 100) / 100,
	);
	const method: "wallet" | "telebirr" | "none" =
		walletCredit > 0 ? "wallet" : telebirrRefunded > 0 ? "telebirr" : "none";
	let newBalance = balance;

	if (walletCredit > 0) {
		const adjusted = await adjustWalletBalance(
			admin,
			{ type: "customer", id: customerId },
			walletCredit,
		);
		if (!adjusted.ok) {
			if (telebirrRefunded <= 0) {
				// Release the claim so a later request can retry the wallet credit.
				const { error: releaseErr } = await admin
					.from("wallet_transaction")
					.delete()
					.eq("id", claimId);
				if (releaseErr) {
					console.error("refund claim release failed", {
						bookingId,
						error: releaseErr.message,
					});
				}
			} else {
				await admin.from("wallet_transaction").update({
					amount: telebirrRefunded.toFixed(2),
					paymentType: "telebirr",
					note: `${note} (Telebirr part refunded; wallet credit failed: ${adjusted.error})`,
				}).eq("id", claimId);
			}
			return {
				ok: false,
				refunded: 0,
				newBalance: balance,
				error: "Refund recorded but wallet update failed. Contact support.",
			};
		}
		newBalance = adjusted.balance;
	}

	const ledgerNote =
		telebirrRefunded > 0 && walletCredit <= 0
			? `${note} (refunded to Telebirr)`
			: telebirrRefunded > 0
				? `${note} (${telebirrRefunded.toFixed(2)} ETB to Telebirr, ${walletCredit.toFixed(2)} ETB to wallet)`
				: note;
	const { error: ledgerErr } = await admin
		.from("wallet_transaction")
		.update({
			amount: (walletCredit > 0 ? walletCredit : refunded).toFixed(2),
			paymentType:
				telebirrRefunded > 0 && walletCredit <= 0
					? "telebirr"
					: paymentType.trim() || "wallet",
			note: ledgerNote,
		})
		.eq("id", claimId);
	if (ledgerErr) {
		console.error("refund ledger note update failed", {
			bookingId,
			error: ledgerErr.message,
		});
	}

	const destination =
		telebirrRefunded > 0 && walletCredit > 0
			? `your Telebirr account (${telebirrRefunded.toFixed(2)} ETB) and Zemen wallet (${walletCredit.toFixed(2)} ETB)`
			: method === "telebirr"
				? "your Telebirr account"
				: method === "wallet"
					? "your Zemen wallet"
					: "your account";
	await sendServerSms(
		String(customer.phone ?? ""),
		`Zemen: Order #${orderShort} refund of ${refunded.toFixed(2)} ETB to ${destination}.`,
	);
	await createServerNotification({
		admin,
		customerId,
		bookingId,
		title: "Booking refund",
		description: `Order #${orderShort}: ${refunded.toFixed(2)} ETB was refunded to ${destination}.`,
		type: "refund",
	});

	return { ok: true, refunded, newBalance, method, error: null };
}
