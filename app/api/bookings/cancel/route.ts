import { NextResponse } from "next/server";

import { proxyToBackend } from "@/lib/backend/proxy";
import { isPlatformFeeBooking } from "@/lib/platform-fee";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
} from "@/lib/supabase/admin";
import { refundBookingToWallet } from "@/services/payments/bookingRefundServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
	const cloned = request.clone();
	const body = (await cloned.json().catch(() => ({}))) as {
		bookingId?: string;
		reason?: string;
	};
	const bookingId = body.bookingId?.trim();
	if (bookingId) {
		const proxied = await proxyToBackend(
			`/customers/me/bookings/${bookingId}/cancel`,
			request,
			{ method: "POST", body: { reason: body.reason ?? null } },
		);
		if (proxied) return proxied;
	}

	const auth = await getAuthUserFromRequest(request);
	if (!auth.userId || auth.error) {
		return NextResponse.json(
			{ error: auth.error || "Unauthorized" },
			{ status: 401 },
		);
	}

	try {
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
		// Platform fee policy: a paid booking cannot be cancelled. A booking the
		// provider already rejected can still reach the refund below.
		if (
			(status === "pending" || status === "accepted") &&
			bookingRow.paymentCompleted === true &&
			isPlatformFeeBooking(bookingRow.createdAt)
		) {
			return NextResponse.json(
				{ error: "This booking cannot be cancelled after payment." },
				{ status: 409 },
			);
		}
		if (status === "pending" || status === "accepted") {
			const { data: updated, error: statusError } = await admin
				.from("booked_service")
				.update({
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

		const moneyMoved = refund.refunded > 0 || refund.alreadyRefunded === true;
		const refundStatus: "refunded" | "refund_pending" | null = moneyMoved
			? "refunded"
			: wasPaid
				? "refund_pending"
				: null;
		// Mark the payment as cancelled only when the money is back, so the
		// detail page shows pending refunds until then.
		if (moneyMoved && wasPaid) {
			const { error: refundStatusError } = await admin
				.from("booked_service")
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
