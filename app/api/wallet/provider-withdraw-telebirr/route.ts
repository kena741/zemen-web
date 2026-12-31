import { NextResponse } from "next/server";

import { isBackendMode } from "@/lib/env";
import {
	disburseTelebirrPayout,
	generateMerchOrderId,
	loadTelebirrConfig,
	normalizePayoutMsisdn,
} from "@/lib/telebirr";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
	resolveProviderIdForAuthUser,
} from "@/lib/supabase/admin";
import { createServerNotification } from "@/services/notifications/serverNotify";
import { adjustWalletBalance } from "@/services/wallet/walletAdjustServer";

export const runtime = "nodejs";

function parseAmount(value: unknown): number {
	const n = Number(value ?? 0);
	return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

/** Send a provider wallet payout to a Telebirr phone number. */
export async function POST(req: Request) {
	if (isBackendMode()) {
		return NextResponse.json(
			{ error: "Use the backend wallet withdrawal endpoint" },
			{ status: 400 },
		);
	}
	const auth = await getAuthUserFromRequest(req);
	if (!auth.userId || auth.error) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	let body: { amount?: unknown; phone?: unknown; note?: unknown };
	try {
		body = (await req.json()) as typeof body;
	} catch {
		return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
	}

	const amount = parseAmount(body.amount);
	if (amount <= 0) {
		return NextResponse.json({ error: "Enter a valid amount" }, { status: 400 });
	}
	const phone = normalizePayoutMsisdn(String(body.phone ?? ""));
	if (!/^251\d{9}$/.test(phone)) {
		return NextResponse.json(
			{ error: "Enter a valid Telebirr phone number" },
			{ status: 400 },
		);
	}

	let admin;
	try {
		admin = getSupabaseAdmin();
	} catch (e) {
		return NextResponse.json(
			{ error: e instanceof Error ? e.message : "Admin unavailable" },
			{ status: 500 },
		);
	}

	const providerId = await resolveProviderIdForAuthUser(admin, auth.userId);
	if (!providerId) {
		return NextResponse.json({ error: "Provider not found" }, { status: 404 });
	}

	const { data: provider, error: providerErr } = await admin
		.from("provider")
		.select("id, walletAmount")
		.eq("id", providerId)
		.maybeSingle();
	if (providerErr || !provider) {
		return NextResponse.json(
			{ error: providerErr?.message ?? "Provider not found" },
			{ status: 404 },
		);
	}
	const balance = Number(
		(provider as { walletAmount?: unknown }).walletAmount ?? 0,
	) || 0;

	const { data: pendingRows, error: pendingErr } = await admin
		.from("withdrawal_history")
		.select("amount, paymentMethodId")
		.eq("providerId", providerId)
		.in("paymentStatus", ["pending", "hold", ""]);
	if (pendingErr) {
		return NextResponse.json({ error: pendingErr.message }, { status: 500 });
	}
	const pending = (pendingRows ?? []) as Array<{
		amount?: unknown;
		paymentMethodId?: unknown;
	}>;
	// A pending Telebirr payout means an earlier attempt may still be in flight
	// or has an unknown result. Block new payouts until support resolves it.
	if (
		pending.some(
			(row) => String(row.paymentMethodId ?? "").trim() === "telebirr",
		)
	) {
		return NextResponse.json(
			{ error: "A previous Telebirr payout is still pending. Contact support." },
			{ status: 409 },
		);
	}
	const pendingTotal = pending.reduce(
		(sum, row) => sum + (Number(row.amount ?? 0) || 0),
		0,
	);
	if (amount + pendingTotal > balance) {
		return NextResponse.json(
			{
				error:
					balance <= 0
						? "No wallet balance"
						: `Amount exceeds available wallet balance (${balance.toFixed(2)} ETB)`,
			},
			{ status: 400 },
		);
	}

	const withdrawalId = crypto.randomUUID();
	const now = new Date().toISOString();
	const note = String(body.note ?? "").trim() || null;
	const txId = `withdrawal:${withdrawalId}`;

	const { error: insertErr } = await admin.from("withdrawal_history").insert({
		id: withdrawalId,
		providerId,
		amount: amount.toFixed(2),
		note,
		paymentStatus: "pending",
		paymentMethodId: "telebirr",
		holderName: null,
		bankName: "Telebirr",
		accountNumber: phone,
		swiftCode: null,
		createdDate: now,
	});
	if (insertErr) {
		return NextResponse.json({ error: insertErr.message }, { status: 500 });
	}

	// Write the debit ledger row before moving money so a failed insert never
	// leaves a wallet change without a record.
	const { error: debitErr } = await admin.from("wallet_transaction").insert({
		amount: amount.toFixed(2),
		createdDate: now,
		isCredit: false,
		note: note ? `Telebirr payout (${withdrawalId}) · ${note}` : `Telebirr payout (${withdrawalId})`,
		paymentType: "telebirr",
		transactionId: txId,
		type: "provider",
		userId: providerId,
	});
	if (debitErr) {
		const { error: cleanupErr } = await admin
			.from("withdrawal_history")
			.delete()
			.eq("id", withdrawalId);
		if (cleanupErr) {
			console.error("withdrawal cleanup after debit log failure failed", {
				withdrawalId,
				error: cleanupErr.message,
			});
		}
		return NextResponse.json({ error: debitErr.message }, { status: 500 });
	}

	const debit = await adjustWalletBalance(admin, { type: "provider", id: providerId }, -amount);
	if (!debit.ok) {
		const { error: txCleanupErr } = await admin
			.from("wallet_transaction")
			.delete()
			.eq("transactionId", txId);
		if (txCleanupErr) {
			console.error("withdrawal debit ledger cleanup failed", {
				withdrawalId,
				error: txCleanupErr.message,
			});
		}
		const { error: cleanupErr } = await admin
			.from("withdrawal_history")
			.delete()
			.eq("id", withdrawalId);
		if (cleanupErr) {
			console.error("withdrawal cleanup after debit failure failed", {
				withdrawalId,
				error: cleanupErr.message,
			});
		}
		return NextResponse.json(
			{ error: debit.error ?? "Wallet debit failed" },
			{ status: 400 },
		);
	}

	let payout: {
		ok: boolean;
		paymentOrderId: string | null;
		error: string | null;
		uncertain: boolean;
	};
	try {
		const config = await loadTelebirrConfig(admin);
		if (!config) {
			payout = {
				ok: false,
				paymentOrderId: null,
				error: "Telebirr is not configured",
				uncertain: false,
			};
		} else {
			const result = await disburseTelebirrPayout({
				config,
				payeeMsisdn: phone,
				amount,
				merchOrderId: generateMerchOrderId("payout"),
				title: "Provider payout",
				reason: note ?? "Zemen provider payout",
			});
			payout = {
				ok: result.ok,
				paymentOrderId: result.paymentOrderId,
				error: result.error,
				uncertain: result.uncertain === true,
			};
		}
	} catch (e) {
		payout = {
			ok: false,
			paymentOrderId: null,
			error: e instanceof Error ? e.message : "Telebirr payout failed",
			uncertain: false,
		};
	}

	if (!payout.ok) {
		const reason = payout.error ?? "Telebirr payout failed";
		if (payout.uncertain) {
			// The payout may have been sent. Keep the debit and pending row so
			// the provider cannot withdraw the same money twice.
			console.error("Telebirr payout result unknown", {
				withdrawalId,
				error: reason,
			});
			const { error: noteErr } = await admin
				.from("withdrawal_history")
				.update({
					adminNote: `Payout result unknown (${reason}); check Telebirr before retrying.`,
				})
				.eq("id", withdrawalId);
			if (noteErr) {
				console.error("Telebirr payout unknown note update failed", {
					withdrawalId,
					error: noteErr.message,
				});
			}
			return NextResponse.json(
				{
					error:
						"Payout status is unknown. Contact support before trying again.",
				},
				{ status: 502 },
			);
		}
		const restored = await adjustWalletBalance(admin, { type: "provider", id: providerId }, amount);
		if (!restored.ok) {
			console.error("Telebirr payout failed and wallet rollback failed", {
				withdrawalId,
				error: restored.error,
			});
			const { error: rejectErr } = await admin
				.from("withdrawal_history")
				.update({
					paymentStatus: "rejected",
					rejectionReason: reason,
					adminNote: `Payout failed (${reason}); wallet restore failed. Check wallet manually.`,
				})
				.eq("id", withdrawalId);
			if (rejectErr) {
				console.error("Telebirr payout failure update failed", {
					withdrawalId,
					error: rejectErr.message,
				});
			}
			return NextResponse.json(
				{ error: "Payout failed and wallet rollback failed. Contact support." },
				{ status: 500 },
			);
		}
		const { error: deleteErr } = await admin
			.from("wallet_transaction")
			.delete()
			.eq("transactionId", txId);
		if (deleteErr) {
			// Keep the withdrawal pending so it cannot be refunded a second time.
			console.error("Telebirr payout debit ledger cleanup failed", {
				withdrawalId,
				error: deleteErr.message,
			});
			await admin
				.from("withdrawal_history")
				.update({
					adminNote: `Payout failed (${reason}); wallet restored; debit ledger clean-up failed.`,
				})
				.eq("id", withdrawalId);
			return NextResponse.json(
				{ error: "Payout failed and debit ledger clean-up failed. Contact support." },
				{ status: 500 },
			);
		}
		const { error: rejectErr } = await admin
			.from("withdrawal_history")
			.update({
				paymentStatus: "rejected",
				rejectionReason: reason,
				adminNote: reason,
			})
			.eq("id", withdrawalId);
		if (rejectErr) {
			console.error("Telebirr payout rejection update failed", {
				withdrawalId,
				error: rejectErr.message,
			});
		}
		return NextResponse.json({ error: reason }, { status: 502 });
	}

	const completion = {
		paymentStatus: "completed",
		paymentDate: new Date().toISOString(),
		adminNote: payout.paymentOrderId
			? `Telebirr payout ${payout.paymentOrderId}`
			: "Telebirr payout sent",
	};
	let completeErr: { message: string } | null = null;
	for (let attempt = 0; attempt < 3; attempt++) {
		const { error } = await admin
			.from("withdrawal_history")
			.update(completion)
			.eq("id", withdrawalId);
		completeErr = error ?? null;
		if (!completeErr) break;
	}
	if (completeErr) {
		console.error("Telebirr payout sent but withdrawal update failed", {
			withdrawalId,
			error: completeErr.message,
		});
	}

	await createServerNotification({
		admin,
		providerId,
		title: "Telebirr payout sent",
		description: `Your payout of ETB ${amount.toFixed(2)} was sent to ${phone}.`,
		type: "payment",
	});

	return NextResponse.json({
		ok: true,
		withdrawalId,
		balance: debit.balance,
		paymentOrderId: payout.paymentOrderId,
	});
}
