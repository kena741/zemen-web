import { NextResponse } from "next/server";

import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
} from "@/lib/supabase/admin";
import { refundBookingToWallet } from "@/services/payments/bookingRefundServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
	const auth = await getAuthUserFromRequest(request);
	if (!auth.userId || auth.error) {
		return NextResponse.json(
			{ error: auth.error || "Unauthorized" },
			{ status: 401 },
		);
	}

	try {
		const body = (await request.json()) as {
			bookingId?: string;
			reason?: string;
		};
		const bookingId = body.bookingId?.trim();
		if (!bookingId) {
			return NextResponse.json({ error: "Missing booking id" }, { status: 400 });
		}

		const admin = getSupabaseAdmin();
		const { data: booking, error: bookingError } = await admin
			.from("booked_service")
			.select("*")
			.eq("id", bookingId)
			.maybeSingle();
		if (bookingError || !booking) {
			return NextResponse.json(
				{ error: bookingError?.message || "Booking not found" },
				{ status: bookingError ? 500 : 404 },
			);
		}

		const bookingRow = booking as Record<string, unknown>;
		const bookingCustomerId = String(
			bookingRow.customer_id ?? bookingRow.customerId ?? "",
		).trim();
		const { data: customerRow, error: customerError } = await admin
			.from("customer")
			.select("id, user_id, wallet_amount")
			.or(`id.eq.${auth.userId},user_id.eq.${auth.userId}`)
			.maybeSingle();
		if (customerError) {
			return NextResponse.json({ error: customerError.message }, { status: 500 });
		}
		const customer = customerRow as Record<string, unknown> | null;
		const customerId = String(customer?.id ?? "").trim();
		const customerUserId = String(customer?.user_id ?? "").trim();
		if (
			!bookingCustomerId ||
			(bookingCustomerId !== auth.userId &&
				bookingCustomerId !== customerId &&
				bookingCustomerId !== customerUserId)
		) {
			return NextResponse.json({ error: "Forbidden" }, { status: 403 });
		}

		const status = String(bookingRow.status ?? "")
			.trim()
			.toLowerCase();
		if (status === "pending" || status === "accepted") {
			const { data: updated, error: statusError } = await admin
				.from("booked_service")
				.update({
					// public.status has no "cancelled" value, so a customer cancel uses
					// the existing terminal value rejected.
					status: "rejected",
					reason: body.reason?.trim() || "Cancelled by customer",
				})
				.eq("id", bookingId)
				.in("status", ["pending", "accepted"])
				.select("id")
				.maybeSingle();
			if (statusError) {
				return NextResponse.json({ error: statusError.message }, { status: 500 });
			}
			if (!updated) {
				const { data: latest, error: latestError } = await admin
					.from("booked_service")
					.select("status")
					.eq("id", bookingId)
					.maybeSingle();
				if (latestError) {
					return NextResponse.json({ error: latestError.message }, { status: 500 });
				}
				const latestStatus = String(latest?.status ?? "")
					.trim()
					.toLowerCase();
				if (
					latestStatus !== "rejected" &&
					latestStatus !== "cancelled" &&
					latestStatus !== "canceled"
				) {
					return NextResponse.json(
						{ error: "Booking can no longer be cancelled." },
						{ status: 409 },
					);
				}
			}

			// Drop linked custom-price offer so it does not stay pending.
			await admin
				.from("service_offer")
				.update({
					status: "cancelled",
					updated_at: new Date().toISOString(),
				})
				.eq("booking_id", bookingId)
				.in("status", ["pending", "accepted"]);
		} else if (
			status !== "rejected" &&
			status !== "cancelled" &&
			status !== "canceled"
		) {
			return NextResponse.json(
				{ error: "Booking can no longer be cancelled." },
				{ status: 409 },
			);
		}

		// A paid booking keeps payment_completed until the money is back, so the
		// detail page can show the refund as pending.
		const wasPaid = bookingRow.paymentCompleted === true;

		const refund = await refundBookingToWallet({
			admin,
			bookingId,
			bookingRow,
			note: `Order #${bookingId.slice(0, 6)} cancel refund`,
		});
		if (!refund.ok) {
			return NextResponse.json(
				{ error: refund.error },
				{ status: refund.error === "Customer wallet not found." ? 404 : 500 },
			);
		}

		// Record the refund state on the booking. A paid booking that refunded 0
		// ETB needs a retry, so it stays pending until the money moves.
		const refundStatus: "refunded" | "refund_pending" | null =
			refund.refunded > 0 || refund.alreadyRefunded
				? "refunded"
				: wasPaid
					? "refund_pending"
					: null;
		if (refundStatus) {
			const { error: refundStatusError } = await admin
				.from("booked_service")
				// public.payment_status_enum has no refund value; payment_cancelled
				// marks a booking whose payment went back to the customer.
				.update({ payment_status: "payment_cancelled" })
				.eq("id", bookingId);
			if (refundStatusError) {
				console.error("cancel refund status update", refundStatusError);
			}
		}

		return NextResponse.json({
			ok: true,
			refunded: refund.refunded,
			newBalance: refund.newBalance,
			method: refund.method ?? "wallet",
			refundStatus,
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : "Cancel failed";
		console.error("cancel customer booking", error);
		return NextResponse.json({ error: message }, { status: 500 });
	}
}
