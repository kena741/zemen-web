import { apiFetch, apiFetchAllPages } from "@/lib/backend/client";
import { getAccessToken } from "@/lib/auth/tokenStore";
import { hydrateBookingServices } from "@/services/bookings/hydrateServices";
import { mapBookingRow, type Booking } from "@/services/bookings/types";
import type { CreateBookingInput } from "./bookingsApi";

function parseBalance(row: Record<string, unknown>): number | null {
	return typeof row.newBalance === "number"
		? row.newBalance
		: typeof row.new_balance === "number"
			? row.new_balance
			: null;
}

export async function fetchCustomerBookings(
	_customerId: string,
): Promise<{ bookings: Booking[]; error: string | null }> {
	try {
		const rows = await apiFetchAllPages<Record<string, unknown>>(
			"/customers/me/bookings",
			{},
			{ auth: true },
		);
		return {
			bookings: await hydrateBookingServices(
				rows.map((row) => mapBookingRow(row)),
			),
			error: null,
		};
	} catch (e) {
		return {
			bookings: [],
			error: e instanceof Error ? e.message : "Failed to load bookings",
		};
	}
}

export async function fetchCustomerBookingById(
	id: string,
): Promise<{ booking: Booking | null; error: string | null }> {
	try {
		const row = await apiFetch<Record<string, unknown>>(
			`/customers/me/bookings/${id}`,
			{ auth: true },
		);
		const [booking] = await hydrateBookingServices([mapBookingRow(row)]);
		return { booking, error: null };
	} catch (e) {
		return {
			booking: null,
			error: e instanceof Error ? e.message : "Booking not found",
		};
	}
}

export async function createCustomerBooking(
	input: CreateBookingInput,
): Promise<{ bookingId: string | null; error: string | null }> {
	try {
		const row = await apiFetch<Record<string, unknown>>("/bookings", {
			method: "POST",
			auth: true,
			body: {
				providerId: input.providerId,
				serviceId: input.serviceId,
				firstName: input.firstName,
				lastName: input.lastName,
				phoneNumber: input.phoneNumber,
				bookingDate: input.bookingDate,
				startTime: input.startTime,
				quantity: input.quantity ?? 1,
				description: input.description ?? "",
				bookingAddress: input.address
					? { address: input.address, location: input.location ?? null }
					: null,
				paymentType: input.paymentType ?? null,
				price: input.price,
				subTotal: input.subTotal ?? null,
				totalAmount: input.totalAmount ?? null,
				discount:
					input.discount != null ? String(input.discount) : null,
				postJob: input.postJob ?? false,
				serviceDetails: input.serviceDetails ?? null,
				coupon: input.coupon ?? null,
				paymentCompleted: Boolean(input.paymentCompleted),
				paymentStatus: input.paymentCompleted
					? "payment_completed"
					: "pending_payment",
			},
		});
		return {
			bookingId: row.id != null ? String(row.id) : null,
			error: null,
		};
	} catch (e) {
		return {
			bookingId: null,
			error: e instanceof Error ? e.message : "Failed to create booking",
		};
	}
}

export async function createBookingWithWallet(
	input: CreateBookingInput,
): Promise<{
	ok: boolean;
	bookingId: string | null;
	newBalance: number | null;
	error: string | null;
}> {
	let bookingId: string | null = null;
	try {
		const rawCoupon: unknown = input.coupon;
		const couponCode =
			typeof rawCoupon === "string"
				? rawCoupon
				: rawCoupon &&
					  typeof rawCoupon === "object" &&
					  typeof (rawCoupon as Record<string, unknown>).code === "string"
					? String((rawCoupon as Record<string, unknown>).code)
					: null;
		// Scoped create, then pay from wallet (no /bookings/create-with-wallet route).
		const created = await apiFetch<Record<string, unknown>>(
			"/customers/me/bookings",
			{
				method: "POST",
				auth: true,
				body: {
					serviceId: input.serviceId,
					bookingDate: input.bookingDate,
					bookingAddress: {
						address: input.address,
						...(input.location
							? {
									latitude: input.location.lat,
									longitude: input.location.lng,
								}
							: {}),
					},
					description: input.description ?? "",
					quantity: input.quantity ?? 1,
					coupon: couponCode,
					paymentType: "wallet",
				},
			},
		);
		bookingId = created.id != null ? String(created.id) : null;
		if (!bookingId) {
			return {
				ok: false,
				bookingId: null,
				newBalance: null,
				error: "Booking was not created",
			};
		}
		const amount = Number(input.totalAmount ?? 0);
		if (!(amount > 0)) {
			return { ok: true, bookingId, newBalance: null, error: null };
		}
		const row = await apiFetch<Record<string, unknown>>(
			`/customers/me/bookings/${bookingId}/pay-wallet`,
			{
				method: "POST",
				auth: true,
				body: {
					extraPayment: false,
					remainingBalance: false,
					fullObligation: amount,
				},
			},
		);
		return {
			ok: true,
			bookingId,
			newBalance: parseBalance(row),
			error: null,
		};
	} catch (e) {
		return {
			ok: false,
			bookingId,
			newBalance: null,
			error: e instanceof Error ? e.message : "Wallet booking failed",
		};
	}
}

export async function payBookingWithWallet(params: {
	bookingId: string;
	amount: number;
	extraPayment?: boolean;
	remainingBalance?: boolean;
	fullObligation?: number;
}): Promise<{ ok: boolean; newBalance: number | null; error: string | null }> {
	try {
		const row = await apiFetch<Record<string, unknown>>(
			`/customers/me/bookings/${params.bookingId}/pay-wallet`,
			{
				method: "POST",
				auth: true,
				body: {
					extraPayment: params.extraPayment ?? false,
					remainingBalance: params.remainingBalance ?? false,
					fullObligation: params.fullObligation ?? null,
				},
			},
		);
		return { ok: true, newBalance: parseBalance(row), error: null };
	} catch (e) {
		return {
			ok: false,
			newBalance: null,
			error: e instanceof Error ? e.message : "Wallet payment failed",
		};
	}
}

export async function cancelCustomerBooking(
	bookingId: string,
	reason?: string,
): Promise<{
	ok: boolean;
	newBalance: number | null;
	refunded: number;
	error: string | null;
}> {
	try {
		const row = await apiFetch<Record<string, unknown>>(
			`/customers/me/bookings/${bookingId}/cancel`,
			{
				method: "POST",
				auth: true,
				body: { reason: reason ?? null },
			},
		);
		return {
			ok: true,
			newBalance: parseBalance(row),
			refunded: Number(row.refunded ?? 0) || 0,
			error: null,
		};
	} catch (e) {
		return {
			ok: false,
			newBalance: null,
			refunded: 0,
			error: e instanceof Error ? e.message : "Cancel failed",
		};
	}
}

export async function completeCustomerBooking(
	bookingId: string,
): Promise<{ ok: boolean; error: string | null }> {
	try {
		await apiFetch(`/customers/me/bookings/${bookingId}/complete`, {
			method: "POST",
			auth: true,
			body: {},
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Complete failed",
		};
	}
}

export async function fetchCustomerJobRequests(
	_customerId: string,
): Promise<{ jobs: Record<string, unknown>[]; error: string | null }> {
	try {
		const rows = await apiFetchAllPages<Record<string, unknown>>(
			"/customers/me/jobs",
			{},
			{ auth: true },
		);
		return { jobs: rows, error: null };
	} catch (e) {
		return {
			jobs: [],
			error: e instanceof Error ? e.message : "Failed to load jobs",
		};
	}
}

export async function fetchCustomerJobRequestById(
	id: string,
): Promise<{ job: Record<string, unknown> | null; error: string | null }> {
	try {
		const row = await apiFetch<Record<string, unknown>>(
			`/customers/me/jobs/${id}`,
			{ auth: true },
		);
		return { job: row, error: null };
	} catch (e) {
		return {
			job: null,
			error: e instanceof Error ? e.message : "Job not found",
		};
	}
}

export async function createJobRequest(params: {
	customerId: string;
	title?: string;
	description?: string;
	categoryId?: string;
	[key: string]: unknown;
}): Promise<{ ok: boolean; error: string | null }> {
	try {
		// Scoped create accepts only these fields (no customerId/categoryId).
		const allowed = [
			"title",
			"description",
			"price",
			"status",
			"handymanId",
			"serviceId",
			"serviceModelList",
			"bidPrice",
		] as const;
		const body: Record<string, unknown> = {};
		for (const key of allowed) {
			if (params[key] !== undefined) body[key] = params[key];
		}
		await apiFetch("/customers/me/jobs", {
			method: "POST",
			auth: true,
			body,
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Failed to create job",
		};
	}
}

export async function deleteJobRequest(
	id: string,
): Promise<{ ok: boolean; error: string | null }> {
	try {
		await apiFetch(`/customers/me/jobs/${id}`, {
			method: "DELETE",
			auth: true,
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Delete failed",
		};
	}

}

export async function updateJobRequest(
	id: string,
	patch: { title: string; description: string; price: string | null },
): Promise<{ ok: boolean; error: string | null }> {
	try {
		await apiFetch(`/customers/me/jobs/${id}`, {
			method: "PATCH",
			auth: true,
			body: patch,
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Update failed",
		};
	}
}

export async function closeJobRequest(
	id: string,
): Promise<{ ok: boolean; error: string | null }> {
	try {
		await apiFetch(`/customers/me/jobs/${id}/close`, {
			method: "POST",
			auth: true,
			body: {},
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Close failed",
		};
	}
}

/** Bearer for Next routes that still exist in hybrid mode. */
export function backendAccessToken(): string | null {
	return getAccessToken();
}
