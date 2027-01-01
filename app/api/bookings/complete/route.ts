import { NextResponse } from "next/server";

import { proxyToBackend } from "@/lib/backend/proxy";
import { isPlatformFeeBooking } from "@/lib/platform-fee";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
} from "@/lib/supabase/admin";
import { createServerNotification } from "@/services/notifications/serverNotify";
import { adjustWalletBalance } from "@/services/wallet/walletAdjustServer";

function asNumber(value: unknown): number {
	const n = Number(value);
	return Number.isFinite(n) ? n : 0;
}

function adminCommissionAmount(
	gross: number,
	rule: Record<string, unknown> | null,
): number {
	if (!rule || rule.active !== true) return 0;
	const value = asNumber(rule.value);
	if (value <= 0) return 0;
	if (rule.isFix === true) return value;
	return Math.round(((gross * value) / 100) * 100) / 100;
}

export async function POST(req: Request) {
	try {
		const cloned = req.clone();
		const body = (await cloned.json().catch(() => ({}))) as {
			bookingId?: string;
		};
		const bookingId = body.bookingId?.trim();
		if (bookingId) {
			const proxied = await proxyToBackend(
				`/customers/me/bookings/${bookingId}/complete`,
				req,
				{ method: "POST", body: {} },
			);
			if (proxied) return proxied;
		}

		const auth = await getAuthUserFromRequest(req);
		if (!auth.userId || auth.error) {
			return NextResponse.json(
				{ error: auth.error || "Unauthorized" },
				{ status: 401 },
			);
		}

		if (!bookingId) {
			return NextResponse.json({ error: "Missing booking id" }, { status: 400 });
		}

		const admin = getSupabaseAdmin();
		const { data: booking, error: bookErr } = await admin
			.from("booked_service")
			.select("*")
			.eq("id", bookingId)
			.maybeSingle();

		if (bookErr || !booking) {
			return NextResponse.json(
				{ error: bookErr?.message || "Booking not found" },
				{ status: 404 },
			);
		}

		const row = booking as Record<string, unknown>;
		const customerId = String(row.customer_id ?? row.customerId ?? "");
		if (customerId !== auth.userId) {
			return NextResponse.json({ error: "Forbidden" }, { status: 403 });
		}

		const status = String(row.status ?? "")
			.trim()
			.toLowerCase();
		if (status === "completed") {
			return NextResponse.json({ ok: true });
		}
		// pending_extra_payment: customer may complete without paying the extra
		if (
			status !== "pending_approval" &&
			status !== "pending_extra_payment"
		) {
			return NextResponse.json(
				{ error: "Booking is not ready to complete" },
				{ status: 400 },
			);
		}

		const paid = Math.max(0, asNumber(row.totalAmount));
		const full = Math.max(0, asNumber(row.subTotal) || paid);
		// Prepaid leftover must be settled before completion (provider credit = paid).
		// Platform fee bookings: the balance is paid to the provider directly.
		const feeBooking = isPlatformFeeBooking(row.createdAt);
		if (!feeBooking && status === "pending_approval" && full - paid >= 0.01) {
			return NextResponse.json(
				{ error: "Pay the remaining balance before completing" },
				{ status: 400 },
			);
		}
		const gross = paid || full;
		// ponytail: unpaid bookings must not mint provider wallet credit
		if (gross > 0 && row.paymentCompleted !== true) {
			return NextResponse.json(
				{ error: "Booking is not paid" },
				{ status: 400 },
			);
		}

		const providerId = String(row.provider_id ?? row.providerId ?? "").trim();
		if (!providerId) {
			return NextResponse.json({ error: "Provider not found" }, { status: 400 });
		}

		const { data: updated, error: statusErr } = await admin
			.from("booked_service")
			.update({ status: "completed" })
			.eq("id", bookingId)
			.in("status", ["pending_approval", "pending_extra_payment"])
			.select("id")
			.maybeSingle();

		if (statusErr) {
			return NextResponse.json({ error: statusErr.message }, { status: 500 });
		}
		if (!updated) {
			const { data: latest } = await admin
				.from("booked_service")
				.select("status")
				.eq("id", bookingId)
				.maybeSingle();
			const latestStatus = String(latest?.status ?? "")
				.trim()
				.toLowerCase();
			if (latestStatus === "completed") {
				return NextResponse.json({ ok: true });
			}
			return NextResponse.json(
				{ error: "Booking is not ready to complete" },
				{ status: 409 },
			);
		}

		const revertStatus = async () => {
			const { data, error } = await admin
				.from("booked_service")
				.update({ status })
				.eq("id", bookingId)
				.eq("status", "completed")
				.select("id")
				.maybeSingle();
			if (error || !data) {
				console.error(
					"complete booking status revert failed",
					error?.message ?? "no updated row",
				);
				return false;
			}
			return true;
		};

		// What the customer paid is the platform fee, so there is no payout.
		if (feeBooking) {
			return NextResponse.json({ ok: true, netProviderPayout: 0 });
		}

		const { data: existingRows, error: existingErr } = await admin
			.from("wallet_transaction")
			.select("id")
			.eq("transactionId", bookingId)
			.eq("type", "provider")
			.eq("isCredit", true)
			.limit(1);
		if (existingErr) {
			const reverted = await revertStatus();
			return NextResponse.json(
				{
					error: reverted
						? existingErr.message
						: "Booking completed but provider payout check failed. Contact support.",
				},
				{ status: 500 },
			);
		}
		if (existingRows?.length) {
			return NextResponse.json({ ok: true });
		}

		let commissionRule =
			row.adminCommission && typeof row.adminCommission === "object"
				? (row.adminCommission as Record<string, unknown>)
				: null;

		if (!commissionRule) {
			const { data: settingsRow } = await admin
				.from("settings")
				.select("*")
				.eq("id", "admin_commission")
				.maybeSingle();
			if (settingsRow) {
				commissionRule = settingsRow as Record<string, unknown>;
			}
		}

		const commission = adminCommissionAmount(gross, commissionRule);
		const payout = Math.max(0, Math.round((gross - commission) * 100) / 100);
		if (payout <= 0) {
			return NextResponse.json({ ok: true });
		}

		const { data: provider } = await admin
			.from("provider")
			.select("id, walletAmount, user_id")
			.eq("id", providerId)
			.maybeSingle();

		if (!provider) {
			return NextResponse.json({ ok: true, warning: "Provider wallet skipped" });
		}

		const providerRow = provider as Record<string, unknown>;
		const txUserId =
			String(providerRow.user_id ?? "").trim() || providerId;

		const orderShort = bookingId.slice(0, 6);
		const txId = crypto.randomUUID();
		// Write the ledger row before moving money so a failed insert never
		// leaves a credit without a record.
		const { error: txErr } = await admin.from("wallet_transaction").insert({
			id: txId,
			userId: txUserId,
			amount: payout.toFixed(2),
			createdDate: new Date().toISOString(),
			paymentType: String(row.paymentType ?? "Wallet"),
			transactionId: bookingId,
			isCredit: true,
			type: "provider",
			note: `Order #${orderShort} completed — total ${gross.toFixed(2)} ETB, platform commission ${commission.toFixed(2)} ETB, net provider payout ${payout.toFixed(2)} ETB`,
		});

		if (txErr) {
			console.error("complete booking provider tx", txErr);
			const reverted = await revertStatus();
			return NextResponse.json(
				{
					error: reverted
						? "Provider payout failed. Try again."
						: "Booking completed but provider payout failed. Contact support.",
				},
				{ status: 500 },
			);
		}

		const adjusted = await adjustWalletBalance(
			admin,
			{ type: "provider", id: providerId },
			payout,
		);
		if (!adjusted.ok) {
			const { error: cleanupErr } = await admin
				.from("wallet_transaction")
				.delete()
				.eq("id", txId);
			console.error("complete booking provider wallet", adjusted.error);
			if (cleanupErr) {
				console.error("complete booking provider ledger cleanup failed", {
					bookingId,
					error: cleanupErr.message,
				});
				return NextResponse.json({
					ok: true,
					warning: "Completed but provider wallet update failed",
				});
			}
			const reverted = await revertStatus();
			return NextResponse.json(
				{
					error: reverted
						? "Provider wallet update failed. Try again."
						: "Booking completed but provider wallet update failed. Contact support.",
				},
				{ status: 500 },
			);
		}

		await createServerNotification({
			admin,
			providerId,
			bookingId,
			title: "Payout received",
			description: `Order #${orderShort} completed: ${gross.toFixed(2)} ETB total, ${commission.toFixed(2)} ETB commission, ${payout.toFixed(2)} ETB added to your wallet.`,
			type: "payout",
		});

		return NextResponse.json({
			ok: true,
			total: gross,
			commission,
			netProviderPayout: payout,
			method: "wallet",
		});
	} catch (e) {
		const message = e instanceof Error ? e.message : "Complete failed";
		return NextResponse.json({ error: message }, { status: 500 });
	}
}
