import { isUpcomingBooking } from "@/lib/booking-status";
import { apiFetch, apiFetchAllPages } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import { fetchProviderServices } from "@/services/services/servicesApi";
import { hydrateBookingServices } from "./hydrateServices";
import {
	mapBookingRow,
	type Booking,
	type BookingServiceSummary,
} from "./types";

async function fetchServicesByIds(
	ids: string[],
): Promise<Map<string, BookingServiceSummary>> {
	const unique = [...new Set(ids.filter(Boolean))];
	const map = new Map<string, BookingServiceSummary>();
	if (!unique.length) return map;

	const { data, error } = await getSupabase()
		.from("service")
		.select("id, serviceName, price, duration, serviceImage, categoryModel, subCategoryModel")
		.in("id", unique);

	if (error) {
		console.error("fetchServicesByIds", error);
		return map;
	}

	for (const row of data ?? []) {
		const r = row as Record<string, unknown>;
		const id = String(r.id ?? "");
		if (!id) continue;
		const categoryModel =
			r.categoryModel && typeof r.categoryModel === "object"
				? (r.categoryModel as Record<string, unknown>)
				: null;
		const subCategoryModel =
			r.subCategoryModel && typeof r.subCategoryModel === "object"
				? (r.subCategoryModel as Record<string, unknown>)
				: null;
		map.set(id, {
			id,
			serviceName: r.serviceName != null ? String(r.serviceName) : null,
			price: r.price != null ? String(r.price) : null,
			duration: r.duration != null ? String(r.duration) : null,
			serviceImage: Array.isArray(r.serviceImage)
				? r.serviceImage.map(String)
				: [],
			categoryName:
				categoryModel?.categoryName != null
					? String(categoryModel.categoryName)
					: null,
			subCategoryName:
				subCategoryModel?.subCategoryName != null
					? String(subCategoryModel.subCategoryName)
					: null,
		});
	}
	return map;
}

function attachServices(
	bookings: Booking[],
	services: Map<string, BookingServiceSummary>,
): Booking[] {
	return bookings.map((b) => {
		if (b.service?.serviceName) return b;
		const sid = b.serviceId;
		if (!sid || !services.has(sid)) return b;
		return { ...b, service: services.get(sid)! };
	});
}

export async function fetchProviderBookings(
	providerId: string,
): Promise<{ bookings: Booking[]; error: string | null }> {
	if (!providerId) {
		return { bookings: [], error: "Missing provider id" };
	}

	if (isBackendMode()) {
		try {
			const rows = await apiFetchAllPages<Record<string, unknown>>(
					"/providers/me/bookings",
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

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("*")
		.eq("provider_id", providerId)
		.order("createdAt", { ascending: false });

	if (error) {
		console.error("fetchProviderBookings", error);
		return { bookings: [], error: error.message };
	}

	const bookings = (data ?? []).map((row) =>
		mapBookingRow(row as Record<string, unknown>),
	);
	const missingIds = bookings
		.filter((b) => b.serviceId && !b.service?.serviceName)
		.map((b) => b.serviceId!);
	const services = await fetchServicesByIds(missingIds);

	return { bookings: attachServices(bookings, services), error: null };
}

export async function fetchBookingById(
	id: string,
): Promise<{ booking: Booking | null; error: string | null }> {
	if (!id) return { booking: null, error: "Missing booking id" };

	if (isBackendMode()) {
		try {
			const row = await apiFetch<Record<string, unknown>>(`/bookings/${id}`, {
				auth: true,
			});
			const [booking] = await hydrateBookingServices([mapBookingRow(row)]);
			return { booking, error: null };
		} catch (e) {
			return {
				booking: null,
				error: e instanceof Error ? e.message : "Booking not found",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("*")
		.eq("id", id)
		.maybeSingle();

	if (error) {
		console.error("fetchBookingById", error);
		return { booking: null, error: error.message };
	}
	if (!data) return { booking: null, error: "Booking not found" };

	let booking = mapBookingRow(data as Record<string, unknown>);
	if (booking.serviceId && !booking.service?.serviceName) {
		const services = await fetchServicesByIds([booking.serviceId]);
		booking = attachServices([booking], services)[0];
	}
	return { booking, error: null };
}

export async function updateBookingStatus(params: {
	bookingId: string;
	status: string;
	reason?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	const payload: Record<string, unknown> = { status: params.status };
	if (params.reason != null) payload.reason = params.reason;

	if (isBackendMode()) {
		try {
			await apiFetch(`/providers/me/bookings/${params.bookingId}/status`, {
				method: "POST",
				auth: true,
				body: payload,
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Update failed",
			};
		}

	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.update(payload)
		.eq("id", params.bookingId)
		.select("id")
		.maybeSingle();

	if (error) {
		console.error("updateBookingStatus", error);
		return { ok: false, error: error.message };
	}
	if (!data) {
		return {
			ok: false,
			error: "Update failed. You may not have permission to change this booking.",
		};
	}
	return { ok: true, error: null };
}

export async function declineBooking(params: {
	bookingId: string;
	reason?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			await apiFetch(`/providers/me/bookings/${params.bookingId}/decline`, {
				method: "POST",
				auth: true,
				body: { reason: params.reason ?? null },
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Decline failed",
			};
		}
	}

	const { error } = await getSupabase()
		.from("booked_service")
		.update({
			status: "rejected",
			reason: params.reason ?? null,
		})
		.eq("id", params.bookingId);
	if (error) return { ok: false, error: error.message };
	return { ok: true, error: null };
}

export async function refundBookingOnDecline(
	bookingId: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (!isBackendMode()) return { ok: true, error: null };
	try {
		await apiFetch(`/providers/me/bookings/${bookingId}/refund-on-decline`, {
			method: "POST",
			auth: true,
			body: {},
		});
		return { ok: true, error: null };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Refund failed",
		};
	}
}

export async function verifyBookingOtp(params: {
	bookingId: string;
	otp: string;
	expectedOtp?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			const row = await apiFetch<{ valid?: boolean }>(
				`/providers/me/bookings/${params.bookingId}/verify-otp`,
				{
					method: "POST",
					auth: true,
					body: { otp: params.otp },
				},
			);
			return {
				ok: row.valid === true,
				error: row.valid === true ? null : "Invalid OTP",
			};
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "OTP verification failed",
			};
		}
	}

	return {
		ok: params.otp.trim() === (params.expectedOtp ?? "").trim(),
		error: null,
	};
}

export async function assignBookingWorker(params: {
	bookingId: string;
	providerMySelf: boolean;
	handymanId?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	const payload: Record<string, unknown> = {
		status: "accepted",
		providerMySelf: params.providerMySelf,
		// DB column is snake_case (mobile writes handyman_id)
		handyman_id: params.providerMySelf ? null : (params.handymanId ?? null),
	};

	if (isBackendMode()) {
		try {
			if (!params.providerMySelf && params.handymanId) {
				await apiFetch(`/providers/me/bookings/${params.bookingId}/assign-handyman`, {
					method: "POST",
					auth: true,
					body: { handymanId: params.handymanId },
				});
			} else {
				await apiFetch(`/providers/me/bookings/${params.bookingId}/accept`, {
					method: "POST",
					auth: true,
				});
			}
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Assign failed",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.update(payload)
		.eq("id", params.bookingId)
		.select("id")
		.maybeSingle();

	if (error) {
		console.error("assignBookingWorker", error);
		return { ok: false, error: error.message };
	}
	if (!data) {
		return { ok: false, error: "Assign failed. Check permissions." };
	}
	return { ok: true, error: null };
}

export async function updateBookingFields(params: {
	bookingId: string;
	fields: Record<string, unknown>;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			// ponytail: no generic PATCH; upsert via setOrder (POST /bookings) needs providerId
			const current = await apiFetch<Record<string, unknown>>(
				`/bookings/${params.bookingId}`,
				{ auth: true },
			);
			const providerId = current.providerId ?? current.provider_id;
			if (!providerId) {
				return { ok: false, error: "Booking is missing providerId" };
			}
			await apiFetch(`/bookings`, {
				method: "POST",
				auth: true,
				body: {
					id: params.bookingId,
					providerId: String(providerId),
					...params.fields,
				},
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Update failed",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.update(params.fields)
		.eq("id", params.bookingId)
		.select("id")
		.maybeSingle();

	if (error) {
		console.error("updateBookingFields", error);
		return { ok: false, error: error.message };
	}
	if (!data) {
		return { ok: false, error: "Update failed. Check permissions." };
	}
	return { ok: true, error: null };
}

export async function saveBookingExtraCharge(params: {
	bookingId: string;
	detail: string;
	amount: string;
	existingId?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	const amountNum = Number(params.amount);
	if (!params.detail.trim()) {
		return { ok: false, error: "Enter a charge detail." };
	}
	if (Number.isNaN(amountNum) || amountNum < 1) {
		return { ok: false, error: "Amount must be at least 1 ETB." };
	}
	const model = {
		id: params.existingId || crypto.randomUUID(),
		chargeDetail: params.detail.trim(),
		extraCharge: String(amountNum),
	};
	return updateBookingFields({
		bookingId: params.bookingId,
		fields: {
			extraChargeModel: model,
			extraChargeAmount: String(amountNum),
		},
	});
}

export async function saveBookingServiceProof(params: {
	bookingId: string;
	title: string;
	description: string;
	imageUrls: string[];
	existingId?: string | null;
}): Promise<{ ok: boolean; error: string | null }> {
	const title = params.title.trim();
	const description = params.description.trim();
	if (title.length < 3) {
		return { ok: false, error: "Proof title must be at least 3 characters." };
	}
	if (description.length < 10) {
		return {
			ok: false,
			error: "Proof description must be at least 10 characters.",
		};
	}
	const proof = {
		id: params.existingId || crypto.randomUUID(),
		bookingId: params.bookingId,
		title,
		description,
		image: params.imageUrls.slice(0, 5),
	};
	if (isBackendMode()) {
		try {
			await apiFetch(`/providers/me/bookings/${params.bookingId}/service-proof`, {
				method: "POST",
				auth: true,
				body: { serviceProof: proof },
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Update failed",
			};
		}
	}

	return updateBookingFields({
		bookingId: params.bookingId,
		fields: { service_proof: proof },
	});
}

export async function uploadProofImages(params: {
	authUserId: string;
	files: File[];
}): Promise<{ urls: string[]; error: string | null }> {
	if (isBackendMode()) {
		const urls: string[] = [];
		for (const file of params.files) {
			const form = new FormData();
			form.append("file", file);
			try {
				const res = await apiFetch<{ url?: string; publicUrl?: string }>(
					"/storage/upload",
					{
						method: "POST",
						auth: true,
						formData: form,
						query: { folder: `serviceProof/${params.authUserId}` },
					},
				);
				const url = res.url ?? res.publicUrl;
				if (!url) return { urls, error: "Upload returned no URL" };
				urls.push(String(url));
			} catch (e) {
				return {
					urls,
					error: e instanceof Error ? e.message : "Upload failed",
				};
			}
		}
		return { urls, error: null };
	}

	const urls: string[] = [];
	const supabase = getSupabase();
	const bucket = "betegnabucket";

	for (const file of params.files) {
		const safeName = file.name.replace(/[^\w.\-]+/g, "_");
		const path = `serviceProof/${params.authUserId}/${Date.now()}_${safeName}`;
		const { error } = await supabase.storage
			.from(bucket)
			.upload(path, file, {
				upsert: true,
				contentType: file.type,
				cacheControl: "31536000",
			});
		if (error) {
			console.error("uploadProofImages", error);
			return { urls, error: error.message };
		}
		const { data } = supabase.storage.from(bucket).getPublicUrl(path);
		urls.push(data.publicUrl);
	}
	return { urls, error: null };
}

export async function fetchDashboardSnapshot(providerId: string): Promise<{
	pending: number;
	upcoming: Booking[];
	totalBookings: number;
	activeServices: number;
	completedThisMonth: number;
	revenueThisMonth: number;
	error: string | null;
}> {
	const empty = {
		pending: 0,
		upcoming: [] as Booking[],
		totalBookings: 0,
		activeServices: 0,
		completedThisMonth: 0,
		revenueThisMonth: 0,
		error: null as string | null,
	};

	if (!providerId) return { ...empty, error: "Missing provider id" };

	if (isBackendMode()) {
		const [bookingsRes, servicesRes] = await Promise.all([
			fetchProviderBookings(providerId),
			fetchProviderServices(providerId),
		]);
		if (bookingsRes.error) return { ...empty, error: bookingsRes.error };
		if (servicesRes.error) return { ...empty, error: servicesRes.error };
		const { bookings } = bookingsRes;
		const pending = bookings.filter((b) =>
			["pending", "placed", "requested"].includes(
				String(b.status ?? "").toLowerCase(),
			),
		).length;
		const upcoming = bookings
			.filter((b) => {
				const s = String(b.status ?? "").toLowerCase();
				return s === "accepted" || s === "inprogress" || s === "in_progress";
			})
			.slice(0, 8);
		const now = new Date();
		const month = now.getMonth();
		const year = now.getFullYear();
		let completedThisMonth = 0;
		let revenueThisMonth = 0;
		for (const b of bookings) {
			if (String(b.status ?? "").toLowerCase() !== "completed") continue;
			const created = b.createdAt ? new Date(b.createdAt) : null;
			if (!created || created.getMonth() !== month || created.getFullYear() !== year)
				continue;
			completedThisMonth += 1;
			revenueThisMonth += Number(b.totalAmount ?? 0) || 0;
		}
		return {
			pending,
			upcoming,
			totalBookings: bookings.length,
			activeServices: servicesRes.services.length,
			completedThisMonth,
			revenueThisMonth,
			error: null,
		};
	}

	const now = new Date();
	const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
	const nextMonth = new Date(
		now.getFullYear(),
		now.getMonth() + 1,
		1,
	).toISOString();

	const [bookingsRes, countRes, servicesRes, completedRes] = await Promise.all([
		getSupabase()
			.from("booked_service")
			.select("*")
			.eq("provider_id", providerId)
			.order("bookingDate", { ascending: true })
			.limit(200),
		getSupabase()
			.from("booked_service")
			.select("id", { count: "exact", head: true })
			.eq("provider_id", providerId),
		// Total Service = active + inactive (same as mobile serviceList.length).
		getSupabase()
			.from("service")
			.select("id", { count: "exact", head: true })
			.eq("provider_id", providerId),
		getSupabase()
			.from("booked_service")
			.select("totalAmount, createdAt, status")
			.eq("provider_id", providerId)
			.eq("status", "completed")
			.gte("createdAt", monthStart)
			.lt("createdAt", nextMonth),
	]);

	if (bookingsRes.error) {
		console.error("dashboard bookings", bookingsRes.error);
		return { ...empty, error: bookingsRes.error.message };
	}

	const bookings = (bookingsRes.data ?? []).map((row) =>
		mapBookingRow(row as Record<string, unknown>),
	);
	const pending = bookings.filter((b) => b.status === "pending").length;
	const nowMs = Date.now();
	// Upcoming: pending bookings scheduled for today or later
	const upcoming = bookings
		.filter((b) =>
			isUpcomingBooking({
				status: b.status,
				bookingDate: b.bookingDate,
				startTime: b.startTime,
				nowMs,
			}),
		)
		.slice(0, 8);

	const missingIds = upcoming
		.filter((b) => b.serviceId && !b.service?.serviceName)
		.map((b) => b.serviceId!);
	const servicesMap = await fetchServicesByIds(missingIds);
	const upcomingHydrated = attachServices(upcoming, servicesMap);

	const totalBookings = countRes.count ?? bookings.length;
	// activeServices field kept for cache shape; value = all services (active + inactive).
	const activeServices = servicesRes.count ?? 0;

	const completedRows = completedRes.data ?? [];
	let revenueThisMonth = 0;
	for (const row of completedRows) {
		const amt = Number((row as { totalAmount?: unknown }).totalAmount ?? 0);
		if (!Number.isNaN(amt)) revenueThisMonth += amt;
	}

	return {
		pending,
		upcoming: upcomingHydrated,
		totalBookings,
		activeServices,
		completedThisMonth: completedRows.length,
		revenueThisMonth,
		error:
			servicesRes.error?.message ??
			completedRes.error?.message ??
			countRes.error?.message ??
			null,
	};
}

export const MONTH_LABELS = [
	"JAN",
	"FEB",
	"MAR",
	"APR",
	"MAY",
	"JUN",
	"JUL",
	"AUG",
	"SEP",
	"OCT",
	"NOV",
	"DEC",
] as const;

export type RevenueChartPoint = {
	month: string;
	monthIndex: number;
	revenue: number;
};

function bookingEarningDate(booking: Booking): Date | null {
	const raw = booking.endTime ?? booking.createdAt ?? booking.bookingDate;
	if (!raw) return null;
	const d = new Date(raw);
	return Number.isNaN(d.getTime()) ? null : d;
}

function bookingEarningAmount(booking: Booking): number {
	const sub = Number(booking.subTotal ?? "");
	if (!Number.isNaN(sub) && booking.subTotal) return sub;
	const total = Number(booking.totalAmount ?? "");
	return Number.isNaN(total) ? 0 : total;
}

export async function fetchProviderCompletedPayments(
	providerId: string,
	authUserId?: string,
): Promise<{ bookings: Booking[]; todayTotal: number; error: string | null }> {
	if (!providerId) {
		return { bookings: [], todayTotal: 0, error: "Missing provider id" };
	}

	const hidden = new Set(["pending", "rejected", "cancelled", "canceled"]);

	if (isBackendMode()) {
		const { bookings: all, error } = await fetchProviderBookings(providerId);
		if (error) return { bookings: [], todayTotal: 0, error };
		const bookings = all.filter(
			(b) => !hidden.has((b.status ?? "").trim().toLowerCase()),
		);
		void authUserId;
		const start = new Date();
		start.setHours(0, 0, 0, 0);
		let todayTotal = 0;
		for (const b of bookings) {
			const date = bookingEarningDate(b);
			if (!date || date < start) continue;
			if (String(b.status ?? "").toLowerCase() !== "completed") continue;
			todayTotal += bookingEarningAmount(b);
		}
		return {
			bookings,
			todayTotal: Math.round(todayTotal * 100) / 100,
			error: null,
		};
	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("*")
		.eq("provider_id", providerId)
		.order("createdAt", { ascending: false });

	if (error) {
		console.error("fetchProviderCompletedPayments", error);
		return { bookings: [], todayTotal: 0, error: error.message };
	}

	let bookings = (data ?? [])
		.map((row) => mapBookingRow(row as Record<string, unknown>))
		.filter((b) => !hidden.has((b.status ?? "").trim().toLowerCase()));
	const missingIds = bookings
		.filter((b) => b.serviceId && !b.service?.serviceName)
		.map((b) => b.serviceId!);
	const services = await fetchServicesByIds(missingIds);
	bookings = attachServices(bookings, services);

	// Mobile: today's earning = provider wallet credits created today
	const ids = [...new Set([providerId, authUserId].filter(Boolean))] as string[];
	let todayTotal = 0;
	if (ids.length) {
		const start = new Date();
		start.setHours(0, 0, 0, 0);
		const { data: txs } = await getSupabase()
			.from("wallet_transaction")
			.select("amount, isCredit, createdDate, type, userId")
			.in("userId", ids)
			.eq("type", "provider")
			.eq("isCredit", true)
			.gte("createdDate", start.toISOString());
		for (const row of txs ?? []) {
			const r = row as Record<string, unknown>;
			todayTotal += Number(r.amount ?? 0) || 0;
		}
	}

	return {
		bookings,
		todayTotal: Math.round(todayTotal * 100) / 100,
		error: null,
	};
}

function aggregateYearlyRevenue(
	bookings: Booking[],
	year: number,
): {
	points: RevenueChartPoint[];
	yearTotal: number;
	currentMonthRevenue: number;
} {
	const monthlyTotals = Array.from({ length: 12 }, () => 0);
	for (const booking of bookings) {
		if (String(booking.status ?? "").toLowerCase() !== "completed") continue;
		const date = bookingEarningDate(booking);
		if (!date || date.getFullYear() !== year) continue;
		monthlyTotals[date.getMonth()] += bookingEarningAmount(booking);
	}
	const points = MONTH_LABELS.map((month, i) => ({
		month,
		monthIndex: i,
		revenue: Math.round(monthlyTotals[i]! * 100) / 100,
	}));
	const yearTotal = points.reduce((sum, p) => sum + p.revenue, 0);
	const currentMonthRevenue = points[new Date().getMonth()]?.revenue ?? 0;
	return { points, yearTotal, currentMonthRevenue };
}

/** Completed bookings aggregated by calendar month for the current year (Flutter home chart). */
export async function fetchYearlyRevenueChart(
	providerId: string,
	year = new Date().getFullYear(),
): Promise<{
	points: RevenueChartPoint[];
	yearTotal: number;
	currentMonthRevenue: number;
	error: string | null;
}> {
	const emptyPoints: RevenueChartPoint[] = MONTH_LABELS.map((month, i) => ({
		month,
		monthIndex: i,
		revenue: 0,
	}));

	if (!providerId) {
		return {
			points: emptyPoints,
			yearTotal: 0,
			currentMonthRevenue: 0,
			error: "Missing provider id",
		};
	}

	if (isBackendMode()) {
		try {
			const rows = await apiFetch<
				Array<{ month?: number; totalEarnings?: number }>
			>("/providers/me/bookings/earnings/monthly", {
				auth: true,
				query: { year },
			});
			const monthlyTotals = Array.from({ length: 12 }, () => 0);
			for (const row of rows ?? []) {
				const month = Number(row.month);
				if (month >= 1 && month <= 12) {
					monthlyTotals[month - 1] += Number(row.totalEarnings ?? 0) || 0;
				}
			}
			const points = MONTH_LABELS.map((month, i) => ({
				month,
				monthIndex: i,
				revenue: Math.round(monthlyTotals[i]! * 100) / 100,
			}));
			const yearTotal = points.reduce((sum, p) => sum + p.revenue, 0);
			const currentMonthRevenue = points[new Date().getMonth()]?.revenue ?? 0;
			return { points, yearTotal, currentMonthRevenue, error: null };
		} catch (e) {
			return {
				points: emptyPoints,
				yearTotal: 0,
				currentMonthRevenue: 0,
				error: e instanceof Error ? e.message : "Failed to load earnings",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("booked_service")
		.select("status, subTotal, totalAmount, endTime, createdAt, bookingDate")
		.eq("provider_id", providerId)
		.eq("status", "completed");

	if (error) {
		console.error("fetchYearlyRevenueChart", error);
		return {
			points: emptyPoints,
			yearTotal: 0,
			currentMonthRevenue: 0,
			error: error.message,
		};
	}

	const bookings = (data ?? []).map((row) =>
		mapBookingRow(row as Record<string, unknown>),
	);
	return { ...aggregateYearlyRevenue(bookings, year), error: null };
}

