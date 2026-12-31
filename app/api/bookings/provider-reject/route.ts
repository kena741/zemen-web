import { NextResponse } from "next/server";

import { isBackendMode } from "@/lib/env";
import {
	getAuthUserFromRequest,
	getSupabaseAdmin,
	resolveProviderIdForAuthUser,
} from "@/lib/supabase/admin";
import { refundBookingToWallet } from "@/services/payments/bookingRefundServer";

export const runtime = "nodejs";

/** Provider rejects a booking and the customer payment is refunded (item 11). */
export async function POST(request: Request) {
	if (isBackendMode()) {
		return NextResponse.json(
			{ error: "Use the backend booking reject endpoint" },
			{ status: 400 },
		);
	}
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
		const providerId = await resolveProviderIdForAuthUser(admin, auth.userId);
		if (!providerId) {
			return NextResponse.json({ error: "Provider not found" }, { status: 404 });
		}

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
		const bookingProviderId = String(
			bookingRow.provider_id ?? bookingRow.providerId ?? "",
		).trim();
		if (bookingProviderId !== providerId) {
			return NextResponse.json({ error: "Forbidden" }, { status: 403 });
		}

		const status = String(bookingRow.status ?? "")
			.trim()
			.toLowerCase();
		if (status === "pending" || status === "accepted") {
			const { data: updated, error: statusError } = await admin
				.from("booked_service")
				.update({
					status: "rejected",
					reason: body.reason?.trim() || "Rejected by provider",
				})
				.eq("id", bookingId)
				.in("status", ["pending", "accepted"])
				.select("id")
				.maybeSingle();
			if (statusError) {
				return NextResponse.json(
					{ error: statusError.message },
					{ status: 500 },
				);
			}
			if (!updated) {
				return NextResponse.json(
					{ error: "Booking can no longer be rejected." },
					{ status: 409 },
				);
			}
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
				{ error: "Booking can no longer be rejected." },
				{ status: 409 },
			);
		}

		const refund = await refundBookingToWallet({
			admin,
			bookingId,
			bookingRow,
			note: `Order #${bookingId.slice(0, 6)} provider rejection refund`,
		});
		if (!refund.ok) {
			return NextResponse.json({ error: refund.error }, { status: 500 });
		}

		return NextResponse.json({
			ok: true,
			refunded: refund.refunded,
			newBalance: refund.newBalance,
			method: refund.method ?? "wallet",
		});
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Provider reject failed";
		console.error("provider reject booking", error);
		return NextResponse.json({ error: message }, { status: 500 });
	}
}
