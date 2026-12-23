import { trackEvent } from "@/lib/analytics";
import {
	isRecurringPricingType,
	stampRecurringPeriod,
} from "@/lib/recurring";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import {
	mapBookingRow,
	type Booking,
} from "@/services/bookings/types";
import * as backend from "./bookingsBackend";

async function attachServiceNames(bookings: Booking[]): Promise<Booking[]> {
	const ids = [
		...new Set(
			bookings
				.filter((b) => b.serviceId && !b.service?.serviceName)
				.map((b) => b.serviceId!),
		),
	];
	if (!ids.length) return bookings;

	const { data } = await getSupabase()
		.from("service")
		.select("id, serviceName, price, duration, serviceImage")
		.in("id", ids);

	const map = new Map<string, Booking["service"]>();
	for (const row of data ?? []) {
		const r = row as Record<string, unknown>;
		const id = String(r.id ?? "");
		map.set(id, {
			id,
			serviceName: r.serviceName != null ? String(r.serviceName) : null,
			price: r.price != null ? String(r.price) : null,
			duration: r.duration != null ? String(r.duration) : null,
			serviceImage: Array.isArray(r.serviceImage)
				? r.serviceImage.map(String)
				: [],
		});
	}

	return bookings.map((b) => {
		if (b.service?.serviceName || !b.serviceId || !map.has(b.serviceId)) {
			return b;
		}
		return { ...b, service: map.get(b.serviceId)! };
	});
}

export async function fetchCustomerBookings(
	customerId: string,
): Promise<{ bookings: Booking[]; error: string | null }> {
	if (isBackendMode()) return backend.fetchCustomerBookings(customerId);
	if (!customerId) return { bookings: [], error: "Missing customer id" };

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("*")
		.eq("customer_id", customerId)
		.order("createdAt", { ascending: false });

	if (error) {
		console.error("fetchCustomerBookings", error);
		return { bookings: [], error: error.message };
	}

	const bookings = await attachServiceNames(
		(data ?? []).map((row) => mapBookingRow(row as Record<string, unknown>)),
	);
	return { bookings, error: null };
}

export async function fetchCustomerBookingById(
	id: string,
): Promise<{ booking: Booking | null; error: string | null }> {
	if (isBackendMode()) return backend.fetchCustomerBookingById(id);

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("*")
		.eq("id", id)
		.maybeSingle();

	if (error) {
		console.error("fetchCustomerBookingById", error);
		return { booking: null, error: error.message };
	}
	if (!data) return { booking: null, error: "Booking not found" };

	const [booking] = await attachServiceNames([
		mapBookingRow(data as Record<string, unknown>),
	]);
	return { booking, error: null };
}

export type CreateBookingInput = {
	customerId: string;
	providerId: string;
	serviceId: string;
	firstName: string;
	lastName: string;
	phoneNumber: string;
	bookingDate: string;
	startTime: string;
	address: string;
	location?: { lat: number; lng: number } | null;
	description?: string;
	quantity: number;
	price: number;
	paymentType?: string;
	paymentCompleted?: boolean;
	/** Persist coupon snapshot when applied */
	coupon?: Record<string, unknown> | null;
	/** ETB discount+coupon snapshot (informational). */
	discount?: number | null;
	/** Full obligation after discount (mobile `subTotal`). */
	subTotal?: number | null;
	/** Amount charged now / currently paid (mobile `totalAmount`). */
	totalAmount?: number | null;
	postJob?: boolean;
	/** Embedded job service snapshot (mobile serviceDetails). */
	serviceDetails?: Record<string, unknown>[] | null;
	pricingType?: string | null;
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
};

export async function createBookingWithWallet(
	input: CreateBookingInput,
): Promise<{
	ok: boolean;
	bookingId: string | null;
	newBalance: number | null;
	error: string | null;
}> {
	if (isBackendMode()) return backend.createBookingWithWallet(input);

	// Supabase: create paid only after debit succeeds — never leave unpaid Booking.
	const paid = await payBookingWithWalletAfterCreate(input);
	return paid;
}

/** Debit first into a temp ref, then create paid booking; refund debit if create fails. */
async function payBookingWithWalletAfterCreate(
	input: CreateBookingInput,
): Promise<{
	ok: boolean;
	bookingId: string | null;
	newBalance: number | null;
	error: string | null;
}> {
	const amount = Number(input.totalAmount ?? 0);
	if (!(amount > 0)) {
		const created = await createCustomerBooking({
			...input,
			paymentCompleted: true,
			paymentType: "wallet",
		});
		return {
			ok: Boolean(created.bookingId),
			bookingId: created.bookingId,
			newBalance: null,
			error: created.error,
		};
	}

	const supabase = getSupabase();
	const { data: customer, error: custErr } = await supabase
		.from("customer")
		.select("id, wallet_amount")
		.eq("id", input.customerId)
		.maybeSingle();
	if (custErr || !customer) {
		return {
			ok: false,
			bookingId: null,
			newBalance: null,
			error: custErr?.message ?? "Customer not found.",
		};
	}
	const balance = Number((customer as { wallet_amount?: unknown }).wallet_amount ?? 0) || 0;
	if (balance < amount) {
		return {
			ok: false,
			bookingId: null,
			newBalance: balance,
			error: "Wallet amount insufficient.",
		};
	}
	const newBalance = Math.round((balance - amount) * 100) / 100;
	const holdRef = `wallet-hold-${crypto.randomUUID()}`;
	const { error: txErr } = await supabase.from("wallet_transaction").insert({
		id: crypto.randomUUID(),
		amount: String(amount),
		createdDate: new Date().toISOString(),
		paymentType: "wallet",
		transactionId: holdRef,
		userId: input.customerId,
		isCredit: false,
		type: "customer",
		note: "Booking wallet hold",
	});
	if (txErr) {
		return { ok: false, bookingId: null, newBalance: null, error: txErr.message };
	}
	const { error: balErr } = await supabase
		.from("customer")
		.update({ wallet_amount: String(newBalance) })
		.eq("id", input.customerId);
	if (balErr) {
		return { ok: false, bookingId: null, newBalance: null, error: balErr.message };
	}

	const created = await createCustomerBooking({
		...input,
		paymentCompleted: true,
		paymentType: "wallet",
	});
	if (!created.bookingId) {
		await supabase.from("wallet_transaction").insert({
			id: crypto.randomUUID(),
			amount: String(amount),
			createdDate: new Date().toISOString(),
			paymentType: "wallet",
			transactionId: holdRef,
			userId: input.customerId,
			isCredit: true,
			type: "customer",
			note: "Booking wallet hold refund",
		});
		await supabase
			.from("customer")
			.update({ wallet_amount: String(balance) })
			.eq("id", input.customerId);
		return {
			ok: false,
			bookingId: null,
			newBalance: balance,
			error: created.error ?? "Failed to create booking",
		};
	}
	await supabase
		.from("wallet_transaction")
		.update({
			transactionId: created.bookingId,
			note: "Service fee paid via wallet",
		})
		.eq("transactionId", holdRef)
		.eq("isCredit", false);
	return {
		ok: true,
		bookingId: created.bookingId,
		newBalance,
		error: null,
	};
}

export async function createCustomerBooking(
	input: CreateBookingInput,
): Promise<{ bookingId: string | null; error: string | null }> {
	if (isBackendMode()) return backend.createCustomerBooking(input);

	const id = crypto.randomUUID();
	const otp = String(Math.floor(100000 + Math.random() * 900000));
	const lineGross = input.price * input.quantity;
	const discount = Number(input.discount ?? 0) || 0;
	// Mobile contract: subTotal = full after discount; totalAmount = due-now / paid.
	const subTotal =
		input.subTotal != null
			? Number(input.subTotal)
			: Math.max(0, lineGross - discount);
	const totalAmount =
		input.totalAmount != null ? Number(input.totalAmount) : subTotal;
	const now = new Date().toISOString();

	const isPostJob = Boolean(input.postJob);
	const payload: Record<string, unknown> = {
		id,
		customer_id: input.customerId,
		provider_id: input.providerId,
		// Mobile nulls service_id for post-job bookings (snapshot lives in serviceDetails).
		service_id: isPostJob ? null : input.serviceId,
		firstName: input.firstName,
		lastName: input.lastName,
		phoneNumber: input.phoneNumber,
		bookingDate: input.bookingDate,
		startTime: input.startTime,
		status: "pending",
		quantity: input.quantity,
		subTotal,
		totalAmount,
		paymentType:
			input.paymentType?.trim() ||
			(input.paymentCompleted ? "cash" : ""),
		paymentCompleted: Boolean(input.paymentCompleted),
		description: input.description?.trim() || "",
		otp,
		bookingAddress: {
			address: input.address,
			...(input.location
				? { latitude: input.location.lat, longitude: input.location.lng }
				: {}),
		},
		createdAt: now,
		providerMySelf: false,
		postJob: isPostJob,
		postJobPayment: isPostJob,
	};
	if (input.serviceDetails?.length) {
		payload.serviceDetails = input.serviceDetails;
	}
	if (input.coupon) payload.coupon = input.coupon;
	if (discount > 0) payload.discount = String(discount);

	if (isRecurringPricingType(input.pricingType)) {
		const period = stampRecurringPeriod({
			billingInterval: input.billingInterval,
			billingIntervalCount: input.billingIntervalCount,
		});
		payload.currentPeriodStart = period.currentPeriodStart;
		payload.currentPeriodEnd = period.currentPeriodEnd;
		payload.nextCycleDue = period.nextCycleDue;
	}

	const { error } = await getSupabase().from("booked_service").insert(payload);
	if (error) {
		console.error("createCustomerBooking", error);
		return { bookingId: null, error: error.message };
	}
	trackEvent("booking_created", { value: totalAmount, currency: "ETB" });
	return { bookingId: id, error: null };
}

export async function payBookingWithWallet(params: {
	bookingId: string;
	customerId: string;
	amount: number;
	nextCycle?: boolean;
	/** After paying an extra charge, move booking to pending_approval. */
	extraPayment?: boolean;
	/** Partial escrow top-up: bump totalAmount to full obligation (mobile markRemaining). */
	remainingBalance?: boolean;
	fullObligation?: number;
	billingInterval?: string | null;
	billingIntervalCount?: number | null;
}): Promise<{ ok: boolean; newBalance: number | null; error: string | null }> {
	const amount = Number(params.amount);
	if (Number.isNaN(amount) || amount < 0) {
		return { ok: false, newBalance: null, error: "Invalid amount." };
	}

	if (isBackendMode()) {
		return backend.payBookingWithWallet({
			bookingId: params.bookingId,
			amount,
			extraPayment: params.extraPayment,
			remainingBalance: params.remainingBalance,
			fullObligation: params.fullObligation,
		});
	}

	const supabase = getSupabase();
	let customerId = params.customerId;
	let { data: customer, error: custErr } = await supabase
		.from("customer")
		.select("id, wallet_amount")
		.eq("id", customerId)
		.maybeSingle();

	if (!customer) {
		const byUser = await supabase
			.from("customer")
			.select("id, wallet_amount")
			.eq("user_id", customerId)
			.maybeSingle();
		customer = byUser.data;
		custErr = byUser.error;
		if (customer) customerId = String((customer as { id: string }).id);
	}

	if (custErr || !customer) {
		return {
			ok: false,
			newBalance: null,
			error: custErr?.message ?? "Customer not found.",
		};
	}

	const row = customer as Record<string, unknown>;
	const balance = Number(row.wallet_amount ?? 0) || 0;
	if (amount > 0 && balance < amount) {
		return {
			ok: false,
			newBalance: balance,
			error: "Wallet amount insufficient.",
		};
	}

	const newBalance = Math.round((balance - amount) * 100) / 100;
	const txId = crypto.randomUUID();
	const { error: txErr } = await supabase.from("wallet_transaction").insert({
		id: txId,
		amount: String(amount),
		createdDate: new Date().toISOString(),
		paymentType: "wallet",
		transactionId: params.bookingId,
		note: "Service fee debited",
		type: "customer",
		userId: customerId,
		isCredit: false,
	});

	if (txErr) {
		console.error("payBookingWithWallet tx", txErr);
		return { ok: false, newBalance: null, error: txErr.message };
	}

	const { error: walletErr } = await supabase
		.from("customer")
		.update({
			wallet_amount: String(newBalance),
		})
		.eq("id", customerId);

	if (walletErr) {
		console.error("payBookingWithWallet wallet", walletErr);
		return {
			ok: false,
			newBalance: null,
			error: "Payment recorded but wallet update failed. Contact support.",
		};
	}

	if (params.nextCycle) {
		const { advanceRecurringBookingPeriodClient } = await import(
			"@/services/customer/recurringBookingsApi"
		);
		const advanced = await advanceRecurringBookingPeriodClient({
			bookingId: params.bookingId,
			billingInterval: params.billingInterval,
			billingIntervalCount: params.billingIntervalCount,
		});
		if (!advanced.ok) {
			return { ok: false, newBalance, error: advanced.error };
		}
		await supabase
			.from("booked_service")
			.update({ paymentType: "wallet" })
			.eq("id", params.bookingId);
	} else {
		const bookUpdate: Record<string, unknown> = {
			paymentCompleted: true,
			paymentType: "wallet",
		};
		if (params.extraPayment) {
			bookUpdate.status = "pending_approval";
		} else if (params.remainingBalance) {
			const full =
				params.fullObligation != null && params.fullObligation > 0
					? params.fullObligation
					: amount;
			// Keep subTotal as full obligation; bump paid to full.
			bookUpdate.totalAmount = String(Math.round(full * 100) / 100);
		} else {
			// Initial prepaid/full pay: persist charged amount.
			bookUpdate.totalAmount = String(Math.round(amount * 100) / 100);
		}
		const { error: bookErr } = await supabase
			.from("booked_service")
			.update(bookUpdate)
			.eq("id", params.bookingId);

		if (bookErr) {
			return { ok: false, newBalance: newBalance, error: bookErr.message };
		}
	}

	return { ok: true, newBalance, error: null };
}

export async function acceptJobBid(params: {
	jobId: string;
	providerId: string;
	bidPrice: string;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			await (
				await import("@/lib/backend/client")
			).apiFetch(`/customers/me/jobs/${params.jobId}/accept-bid`, {
				method: "POST",
				auth: true,
				body: {
					providerId: params.providerId,
					bidPrice: params.bidPrice,
				},
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Failed to accept bid",
			};
		}
	}

	const { error } = await getSupabase()
		.from("job_request")
		.update({
			accepted: true,
			providerId: params.providerId,
			bidPrice: params.bidPrice,
		})
		.eq("id", params.jobId);

	if (error) {
		console.error("acceptJobBid", error);
		return { ok: false, error: error.message };
	}
	return { ok: true, error: null };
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
	if (isBackendMode()) return backend.cancelCustomerBooking(bookingId, reason);

	const { data, error: sessionError } = await getSupabase().auth.getSession();
	if (sessionError) {
		return {
			ok: false,
			newBalance: null,
			refunded: 0,
			error: sessionError.message,
		};
	}
	const token = data.session?.access_token;
	if (!token) {
		return {
			ok: false,
			newBalance: null,
			refunded: 0,
			error: "You must be signed in.",
		};
	}

	const res = await fetch("/api/bookings/cancel", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({ bookingId, reason }),
	});
	const json = (await res.json()) as {
		ok?: boolean;
		newBalance?: number;
		refunded?: number;
		error?: string;
	};
	if (!res.ok || !json.ok) {
		return {
			ok: false,
			newBalance: null,
			refunded: 0,
			error: json.error || "Failed to cancel booking.",
		};
	}
	return {
		ok: true,
		newBalance:
			typeof json.newBalance === "number" ? json.newBalance : null,
		refunded: Number(json.refunded ?? 0) || 0,
		error: null,
	};
}

export async function completeCustomerBooking(
	bookingId: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) return backend.completeCustomerBooking(bookingId);

	const { data } = await getSupabase().auth.getSession();
	const token = data.session?.access_token;
	if (!token) return { ok: false, error: "You must be signed in." };

	const res = await fetch("/api/bookings/complete", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({ bookingId }),
	});
	const json = (await res.json()) as { ok?: boolean; error?: string };
	if (!res.ok || !json.ok) {
		return { ok: false, error: json.error || "Failed to complete booking." };
	}
	return { ok: true, error: null };
}

export async function fetchCustomerJobRequests(
	customerId: string,
): Promise<{ jobs: Record<string, unknown>[]; error: string | null }> {
	if (isBackendMode()) return backend.fetchCustomerJobRequests(customerId);

	const supabase = getSupabase();

	const primary = await supabase
		.from("job_request")
		.select("*")
		.eq("customerId", customerId)
		.order("createdAt", { ascending: false });

	if (!primary.error) {
		return { jobs: (primary.data ?? []) as Record<string, unknown>[], error: null };
	}

	const retry = await supabase
		.from("job_request")
		.select("*")
		.eq("customer_id", customerId)
		.order("createdAt", { ascending: false });

	if (retry.error) {
		console.error("fetchCustomerJobRequests", primary.error);
		return { jobs: [], error: primary.error.message };
	}
	return { jobs: (retry.data ?? []) as Record<string, unknown>[], error: null };
}

export async function fetchCustomerJobRequestById(
	id: string,
): Promise<{ job: Record<string, unknown> | null; error: string | null }> {
	if (isBackendMode()) return backend.fetchCustomerJobRequestById(id);

	const { data, error } = await getSupabase()
		.from("job_request")
		.select("*")
		.eq("id", id)
		.maybeSingle();
	if (error) return { job: null, error: error.message };
	if (!data) return { job: null, error: "Job not found" };
	return { job: data as Record<string, unknown>, error: null };
}

export async function createJobRequest(params: {
	customerId: string;
	title: string;
	description: string;
	price?: string;
	serviceModelList?: Array<Record<string, unknown>>;
}): Promise<{ id: string | null; error: string | null }> {
	if (isBackendMode()) {
		try {
			const row = await (
				await import("@/lib/backend/client")
			).apiFetch<Record<string, unknown>>("/customers/me/jobs", {
				method: "POST",
				auth: true,
				body: {
					title: params.title.trim(),
					description: params.description.trim(),
					price: params.price?.trim() || null,
					serviceModelList: params.serviceModelList ?? [],
					status: "accepted",
				},
			});
			return {
				id: row.id != null ? String(row.id) : null,
				error: null,
			};
		} catch (e) {
			return {
				id: null,
				error: e instanceof Error ? e.message : "Failed to create job",
			};
		}
	}

	const id = crypto.randomUUID();
	const payload: Record<string, unknown> = {
		id,
		customerId: params.customerId,
		title: params.title.trim(),
		description: params.description.trim(),
		price: params.price?.trim() || null,
		accepted: false,
		is_paid: false,
		// Mobile sets status accepted so providers see open jobs
		status: "accepted",
		createdAt: new Date().toISOString(),
		bidList: [],
	};
	if (params.serviceModelList?.length) {
		payload.serviceModelList = params.serviceModelList;
	}

	const { error } = await getSupabase().from("job_request").insert(payload);
	if (error) {
		console.error("createJobRequest", error);
		return { id: null, error: error.message };
	}
	return { id, error: null };
}

export async function deleteJobRequest(
	id: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) return backend.deleteJobRequest(id);

	const { error } = await getSupabase().from("job_request").delete().eq("id", id);
	if (error) {
		console.error("deleteJobRequest", error);
		return { ok: false, error: error.message };
	}

	return { ok: true, error: null };
}

export async function updateJobRequest(
	id: string,
	patch: { title: string; description: string; price: string | null },
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) return backend.updateJobRequest(id, patch);

	const { error } = await getSupabase()
		.from("job_request")
		.update({
			title: patch.title,
			description: patch.description,
			price: patch.price,
		})
		.eq("id", id);
	if (error) {
		console.error("updateJobRequest", error);
		return { ok: false, error: error.message };
	}
	return { ok: true, error: null };
}

export async function closeJobRequest(
	id: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) return backend.closeJobRequest(id);

	const { error } = await getSupabase()
		.from("job_request")
		.update({ status: "rejected", accepted: false })
		.eq("id", id);
	if (error) {
		console.error("closeJobRequest", error);
		return { ok: false, error: error.message };
	}
	return { ok: true, error: null };
}
