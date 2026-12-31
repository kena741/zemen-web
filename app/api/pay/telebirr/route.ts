import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { parseObjectValue } from "@/lib/chapa";
import { getSiteUrlFromRequest, isBackendMode } from "@/lib/env";
import {
	createTelebirrCheckout,
	generateMerchOrderId,
	loadTelebirrConfig,
	type TelebirrCheckoutMode,
} from "@/lib/telebirr";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
} from "@/lib/supabase/admin";
import { resolveTierProviderId } from "@/services/payments/telebirrServer";

export const runtime = "nodejs";

const MIN_AMOUNT = 1;
const MAX_AMOUNT = 500_000;

interface PayBody {
	amount?: number | string;
	email?: string;
	first_name?: string;
	last_name?: string;
	phone_number?: string;
	purpose?: string;
	return_path?: string;
	provider_id?: string;
	booking_id?: string;
	service_id?: string;
	plan_id?: number;
	to_tier_max?: number;
	from_tier_max?: number;
	user_id?: string;
	account_type?: string;
	/** Client detects SuperApp and sends miniapp | h5. */
	mode?: TelebirrCheckoutMode;
}

function parseAmount(value: number | string | undefined): number | null {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	if (typeof value === "string" && value.trim()) {
		const n = Number.parseFloat(value.trim());
		return Number.isFinite(n) ? n : null;
	}
	return null;
}

function tryGetAdmin(): SupabaseClient | null {
	try {
		return getSupabaseAdmin();
	} catch {
		return null;
	}
}

interface TierOption {
	max_services: number;
	total_price: number;
}

async function loadServiceTiers(admin: SupabaseClient): Promise<TierOption[]> {
	const { data } = await admin
		.from("app_settings")
		.select("data")
		.eq("id", "constant")
		.maybeSingle();
	const root = parseObjectValue(
		(data as { data?: unknown } | null)?.data ?? data,
	);
	const raw = root.service_posting_tiers ?? root.servicePostingTiers;
	if (!Array.isArray(raw)) return [];
	return raw
		.map((item) => {
			const row = (item ?? {}) as Record<string, unknown>;
			return {
				max_services: Math.trunc(Number(row.max_services ?? row.maxServices)),
				total_price: Number(row.total_price ?? row.totalPrice),
			};
		})
		.filter(
			(t) =>
				Number.isFinite(t.max_services) &&
				Number.isFinite(t.total_price) &&
				t.total_price > 0,
		);
}

function tierUpgradeDelta(
	tiers: TierOption[],
	currentTier: number,
	targetTier: number,
): number | null {
	const to = tiers.find((t) => t.max_services === targetTier);
	if (!to) return null;
	if (currentTier === 0) return to.total_price;
	const from = tiers.find((t) => t.max_services === currentTier);
	if (!from) return to.total_price;
	return Math.round((to.total_price - from.total_price) * 100) / 100;
}

export async function POST(request: Request) {
	let mode: TelebirrCheckoutMode = "h5";
	let amountLog: number | null = null;
	let purposeLog = "wallet";
	let txRefLog: string | null = null;

	try {
		const body = (await request.json()) as PayBody;
		const amount = parseAmount(body.amount);
		amountLog = amount;
		if (amount == null || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
			console.warn("[telebirr] invalid amount", { amount: body.amount });
			return NextResponse.json(
				{
					error: `Amount must be between ETB ${MIN_AMOUNT} and ${MAX_AMOUNT.toLocaleString()}`,
				},
				{ status: 400 },
			);
		}

		// Backend mode: load from TELEBIRR_* env (no Supabase payment settings).
		const admin = isBackendMode() ? null : tryGetAdmin();
		const config = await loadTelebirrConfig(admin ?? undefined);
		if (!config) {
			console.error("[telebirr] not configured");
			return NextResponse.json(
				{ error: "Telebirr is not configured" },
				{ status: 500 },
			);
		}

		const appBaseUrl = getSiteUrlFromRequest(request);
		const txRef = generateMerchOrderId("web");
		txRefLog = txRef;
		const purpose = (body.purpose ?? "wallet").trim();
		purposeLog = purpose;
		const returnPath =
			(body.return_path ?? "/pay/done").trim() || "/pay/done";
		const returnUrl = new URL(
			returnPath.startsWith("http")
				? returnPath
				: `${appBaseUrl}${returnPath.startsWith("/") ? "" : "/"}${returnPath}`,
		);
		returnUrl.searchParams.set("tx_ref", txRef);
		returnUrl.searchParams.set("purpose", purpose);
		returnUrl.searchParams.set("amount", amount.toFixed(2));
		const uid = (body.user_id ?? "").trim();
		if (uid) returnUrl.searchParams.set("uid", uid);
		const account =
			body.account_type === "provider" ? "provider" : "customer";
		if (purpose === "wallet") {
			returnUrl.searchParams.set("account", account);
		}

		mode = body.mode === "miniapp" ? "miniapp" : "h5";

		if (purpose === "tier") {
			if (!admin) {
				return NextResponse.json(
					{ error: "SUPABASE_SERVICE_ROLE_KEY is required for plan payments" },
					{ status: 500 },
				);
			}
			const auth = await getAuthUserFromRequest(request);
			if (!auth.userId) {
				return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
			}
			const providerId = await resolveTierProviderId(
				admin,
				auth.userId,
				body.provider_id,
			);
			if (!providerId) {
				return NextResponse.json(
					{ error: "Provider not found" },
					{ status: 403 },
				);
			}
			const { data: provider, error: providerErr } = await admin
				.from("provider")
				.select("id, user_id, service_tier_max")
				.eq("id", providerId)
				.maybeSingle();
			if (providerErr) {
				return NextResponse.json({ error: providerErr.message }, { status: 500 });
			}
			if (!provider) {
				return NextResponse.json(
					{ error: "Provider not found" },
					{ status: 404 },
				);
			}
			const providerRow = provider as Record<string, unknown>;
			const currentTier = Number(providerRow.service_tier_max ?? 0) || 0;
			const targetTier = Number(body.to_tier_max);
			if (!Number.isInteger(targetTier) || targetTier === 0) {
				return NextResponse.json(
					{ error: "A valid plan is required" },
					{ status: 400 },
				);
			}
			if (currentTier < 0 || (targetTier >= 0 && currentTier >= targetTier)) {
				return NextResponse.json(
					{ error: "You are already on this plan or a higher plan." },
					{ status: 409 },
				);
			}
			const tiers = await loadServiceTiers(admin);
			const expectedAmount = tierUpgradeDelta(tiers, currentTier, targetTier);
			if (expectedAmount == null) {
				return NextResponse.json(
					{ error: "This plan is not available" },
					{ status: 400 },
				);
			}
			if (expectedAmount <= 0) {
				return NextResponse.json(
					{ error: "You are already on this plan." },
					{ status: 409 },
				);
			}
			if (Math.abs(expectedAmount - amount) > 0.009) {
				return NextResponse.json(
					{
						error: "Plan amount is out of date. Reload the page and try again.",
					},
					{ status: 400 },
				);
			}
			// Record the order context so notify and verify can fulfill it without the browser.
			const { error: orderErr } = await admin
				.from("service_tier_payment")
				.insert({
					provider_id: providerId,
					user_id: String(providerRow.user_id ?? "").trim() || auth.userId,
					from_tier_max: currentTier,
					to_tier_max: targetTier,
					amount: Number(expectedAmount.toFixed(2)),
					tx_ref: txRef,
					chapa_status: "pending",
					created_at: new Date().toISOString(),
				});
			if (orderErr) {
				console.error("[telebirr] tier order insert failed", {
					tx_ref: txRef,
					error: orderErr.message,
				});
				return NextResponse.json(
					{ error: "Could not start plan payment. Try again." },
					{ status: 500 },
				);
			}
		}

		console.info("[telebirr] create order", {
			mode,
			purpose,
			amount: amount.toFixed(2),
			tx_ref: txRef,
			merch_code: config.merchantCode,
			merchant_app_id: config.merchantAppId,
			base_url: config.baseUrl,
		});

		// Item 8: show a clear payment reason, not generic Buy Goods.
		const titleByPurpose: Record<string, string> = {
			booking: "Payment for Service",
			tier: "Service Subscription Plan",
			wallet: "Wallet Deposit",
			featured: "Featured Service Payment",
			activation: "Provider Account Activation",
		};
		const paymentTitle = titleByPurpose[purpose] ?? "Payment for Service";

		const checkout = await createTelebirrCheckout({
			config,
			title: paymentTitle,
			amount,
			merchOrderId: txRef,
			redirectUrl: returnUrl.toString(),
			mode,
		});

		if (
			!isBackendMode() &&
			purpose === "activation" &&
			body.provider_id?.trim()
		) {
			if (!admin) {
				console.error("[telebirr] activation missing service role");
				return NextResponse.json(
					{
						error:
							"SUPABASE_SERVICE_ROLE_KEY is required for activation payments",
					},
					{ status: 500 },
				);
			}
			await admin
				.from("provider")
				.update({ activation_tx_ref: checkout.merchOrderId })
				.eq("id", body.provider_id.trim());
		}

		console.info("[telebirr] create order ok", {
			mode,
			tx_ref: checkout.merchOrderId,
			prepay_id: checkout.prepayId,
			has_raw_request: Boolean(checkout.rawRequest),
			raw_request_len: checkout.rawRequest.length,
			raw_request_prefix: checkout.rawRequest.slice(0, 64),
			has_checkout_url: Boolean(checkout.checkoutUrl),
		});

		return NextResponse.json({
			status: "success",
			checkout_url: checkout.checkoutUrl,
			raw_request: checkout.rawRequest,
			tx_ref: checkout.merchOrderId,
			prepay_id: checkout.prepayId,
			merchant_app_id: checkout.merchantAppId,
			merch_code: checkout.merchCode,
			amount: amount.toFixed(2),
			mode,
		});
	} catch (error: unknown) {
		const message =
			error instanceof Error ? error.message : "Unexpected error";
		console.error("[telebirr] create order failed", {
			mode,
			purpose: purposeLog,
			amount: amountLog,
			tx_ref: txRefLog,
			error: message,
		});
		return NextResponse.json({ error: message }, { status: 500 });
	}
}
