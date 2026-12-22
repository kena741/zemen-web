import { NextResponse } from "next/server";

import {
	finalizeBookingChapaPayment,
	verifyAndCreditWallet as verifyAndCreditWalletChapa,
	verifyFeaturedRequestPayment as verifyFeaturedRequestPaymentChapa,
	verifyProviderActivation as verifyProviderActivationChapa,
	verifyServiceTierPayment as verifyServiceTierPaymentChapa,
} from "@/services/payments/chapaServer";
import {
	finalizeBookingTelebirrPayment,
	verifyAndCreditWallet as verifyAndCreditWalletTelebirr,
	verifyFeaturedRequestPayment as verifyFeaturedRequestPaymentTelebirr,
	verifyProviderActivation as verifyProviderActivationTelebirr,
	resolveTierProviderId,
	verifyServiceTierPayment as verifyServiceTierPaymentTelebirr,
	verifyTelebirrPaid,
} from "@/services/payments/telebirrServer";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
	resolveProviderIdForAuthUser,
} from "@/lib/supabase/admin";
import { isBookingCheckoutDraft } from "@/lib/booking-checkout-draft";
import { loadChapaSecretKey, verifyChapaTransaction } from "@/lib/chapa";
import { sanitizeMerchOrderId } from "@/lib/telebirr";
import { advanceRecurringBookingPeriod } from "@/services/customer/recurringBookingsApi";
import { createBookingFromInitialPayment } from "@/services/payments/createBookingFromInitialPayment";

export const runtime = "nodejs";

interface VerifyBody {
	tx_ref?: string;
	purpose?: string;
	amount?: string;
	gateway?: "chapa" | "telebirr";
	accountType?: "customer" | "provider";
	providerId?: string;
	bookingId?: string;
	serviceId?: string;
	fromTierMax?: number;
	toTierMax?: number;
	userId?: string;
	nextCycle?: boolean;
	remainingBalance?: boolean;
	extraPayment?: boolean;
	billingInterval?: string;
	billingIntervalCount?: number;
	bookingDraft?: Record<string, unknown>;
}

async function sleep(ms: number) {
	await new Promise((r) => setTimeout(r, ms));
}

export async function POST(request: Request) {
	const auth = await getAuthUserFromRequest(request);
	if (!auth.userId) {
		return NextResponse.json(
			{ error: auth.error ?? "Unauthorized" },
			{ status: 401 },
		);
	}

	try {
		const body = (await request.json()) as VerifyBody;
		const purpose = (body.purpose ?? "wallet").trim();
		const amount = (body.amount ?? "0").trim();
		const gateway = body.gateway === "chapa" ? "chapa" : "telebirr";
		const rawTxRef = (body.tx_ref ?? "").trim();
		const txRef =
			gateway === "telebirr" ? sanitizeMerchOrderId(rawTxRef) : rawTxRef;
		if (!txRef) {
			return NextResponse.json(
				{ error: "tx_ref is required" },
				{ status: 400 },
			);
		}

		const admin = getSupabaseAdmin();

		const maxAttempts = 3;
		let lastError: string | null = "Verification failed";
		let pending = false;

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			if (attempt > 1) await sleep(2000);

			let result: { ok: boolean; pending?: boolean; error: string | null };

			switch (purpose) {
				case "wallet": {
					const accountType = body.accountType ?? "customer";
					const userId =
						body.userId?.trim() ||
						(accountType === "provider"
							? (await resolveProviderIdForAuthUser(admin, auth.userId)) ||
								auth.userId
							: auth.userId);
					result =
						gateway === "chapa"
							? await verifyAndCreditWalletChapa({
									admin,
									txRef,
									fallbackAmount: amount,
									userId,
									accountType,
								})
							: await verifyAndCreditWalletTelebirr({
									admin,
									txRef,
									fallbackAmount: amount,
									userId,
									accountType,
								});
					break;
				}
				case "activation": {
					const providerId =
						body.providerId?.trim() ||
						(await resolveProviderIdForAuthUser(admin, auth.userId));
					if (!providerId) {
						return NextResponse.json(
							{ error: "Provider not found" },
							{ status: 404 },
						);
					}
					result =
						gateway === "chapa"
							? await verifyProviderActivationChapa({
									txRef,
									providerId,
									amount,
								})
							: await verifyProviderActivationTelebirr({
									admin,
									txRef,
									providerId,
									amount,
								});
					break;
				}
				case "booking": {
					const bookingId = (body.bookingId ?? "").trim();
					const draft = isBookingCheckoutDraft(body.bookingDraft)
						? body.bookingDraft
						: null;

					if (!bookingId && draft) {
						let paidAmount = Number(amount) || 0;
						if (gateway === "telebirr") {
							const verified = await verifyTelebirrPaid({
								admin,
								txRef,
								fallbackAmount: amount,
							});
							if (!verified.ok) {
								result = {
									ok: false,
									pending: verified.pending,
									error: verified.error,
								};
								break;
							}
							paidAmount = Number(verified.amount) || paidAmount;
						} else {
							const secret = await loadChapaSecretKey(admin);
							if (!secret) {
								result = { ok: false, error: "Chapa is not configured" };
								break;
							}
							const verified = await verifyChapaTransaction(secret, txRef);
							if (!verified.ok) {
								result = {
									ok: false,
									pending: verified.pending,
									error: verified.error,
								};
								break;
							}
							paidAmount =
								Number(verified.data?.amount ?? amount) || paidAmount;
						}
						const created = await createBookingFromInitialPayment({
							admin,
							txRef,
							gateway,
							draft,
							authUserId: auth.userId,
							paidAmount,
						});
						if (!created.ok || !created.bookingId) {
							result = {
								ok: false,
								error: created.error ?? "Failed to create booking",
							};
							break;
						}
						return NextResponse.json({
							status: "success",
							purpose,
							gateway,
							tx_ref: txRef,
							bookingId: created.bookingId,
						});
					}

					if (!bookingId) {
						return NextResponse.json(
							{ error: "bookingId or bookingDraft is required" },
							{ status: 400 },
						);
					}
					const { data: booking, error: bookingError } = await admin
						.from("booked_service")
						.select("customer_id, customer_user_id")
						.eq("id", bookingId)
						.maybeSingle();
					if (bookingError) {
						return NextResponse.json(
							{ error: bookingError.message },
							{ status: 500 },
						);
					}
					if (!booking) {
						return NextResponse.json(
							{ error: "Booking not found" },
							{ status: 404 },
						);
					}
					const bookingRow = booking as Record<string, unknown>;
					const bookingCustomerId = String(
						bookingRow.customer_id ?? "",
					).trim();
					const bookingCustomerUserId = String(
						bookingRow.customer_user_id ?? "",
					).trim();
					let ownsBooking =
						bookingCustomerId === auth.userId ||
						bookingCustomerUserId === auth.userId;
					if (!ownsBooking && bookingCustomerId) {
						const { data: customer } = await admin
							.from("customer")
							.select("id, user_id")
							.eq("id", bookingCustomerId)
							.maybeSingle();
						const custUserId = String(
							(customer as { user_id?: string } | null)?.user_id ?? "",
						).trim();
						ownsBooking = custUserId === auth.userId;
					}
					if (!ownsBooking) {
						return NextResponse.json({ error: "Forbidden" }, { status: 403 });
					}
					result =
						gateway === "chapa"
							? await finalizeBookingChapaPayment({
									admin,
									txRef,
									bookingId,
									fallbackAmount: amount,
									remainingBalance: body.remainingBalance === true,
									extraPayment: body.extraPayment === true,
								})
							: await finalizeBookingTelebirrPayment({
									admin,
									txRef,
									bookingId,
									fallbackAmount: amount,
									remainingBalance: body.remainingBalance === true,
									extraPayment: body.extraPayment === true,
									nextCycle: body.nextCycle === true,
								});
					if (result.ok && body.nextCycle) {
						const advanced = await advanceRecurringBookingPeriod({
							admin,
							bookingId,
							billingInterval: body.billingInterval,
							billingIntervalCount: body.billingIntervalCount,
						});
						if (!advanced.ok) result = advanced;
					}
					break;
				}
				case "tier": {
					const providerId = await resolveTierProviderId(
						admin,
						auth.userId,
						body.providerId?.trim(),
					);
					if (!providerId) {
						return NextResponse.json(
							{ error: "Provider not found" },
							{ status: 404 },
						);
					}
					result =
						gateway === "chapa"
							? await verifyServiceTierPaymentChapa({
									txRef,
									providerId,
									userId: auth.userId,
									fromTierMax: Number(body.fromTierMax ?? 0),
									toTierMax: Number(body.toTierMax ?? 0),
									amount,
								})
							: await verifyServiceTierPaymentTelebirr({
									admin,
									txRef,
									providerId,
									userId: auth.userId,
									fromTierMax: Number(body.fromTierMax ?? 0),
									toTierMax: Number(body.toTierMax ?? 0),
									amount,
								});
					break;
				}
				case "featured": {
					const providerId =
						body.providerId?.trim() ||
						(await resolveProviderIdForAuthUser(admin, auth.userId));
					const serviceId = (body.serviceId ?? "").trim();
					if (!providerId || !serviceId) {
						return NextResponse.json(
							{ error: "providerId and serviceId are required" },
							{ status: 400 },
						);
					}
					result =
						gateway === "chapa"
							? await verifyFeaturedRequestPaymentChapa({
									txRef,
									providerId,
									userId: auth.userId,
									amount,
									serviceId,
								})
							: await verifyFeaturedRequestPaymentTelebirr({
									admin,
									txRef,
									providerId,
									userId: auth.userId,
									amount,
									serviceId,
								});
					break;
				}
				default:
					return NextResponse.json(
						{ error: "Unknown payment purpose" },
						{ status: 400 },
					);
			}

			if (result.ok) {
				return NextResponse.json({
					status: "success",
					purpose,
					gateway,
					tx_ref: txRef,
				});
			}

			lastError = result.error;
			pending = Boolean(result.pending);
			if (!result.pending) break;
		}

		return NextResponse.json(
			{ status: pending ? "pending" : "failed", error: lastError, tx_ref: txRef },
			{ status: pending ? 202 : 402 },
		);
	} catch (error: unknown) {
		const message =
			error instanceof Error ? error.message : "Unexpected error";
		return NextResponse.json({ error: message }, { status: 500 });
	}
}
