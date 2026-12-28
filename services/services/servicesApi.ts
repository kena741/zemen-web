import { apiFetch, apiFetchAllPages } from "@/lib/backend/client";
import { BOOKING_STATUS } from "@/lib/booking-status";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import {
	canCreateServiceListing,
	countPlanUsageServices,
	fetchFreeServiceCategories,
	fetchProviderTierMax,
	isFreeServiceCategory,
	isOnFreeServicePlan,
} from "@/services/provider/tiersApi";
import {
	SERVICE_CONSTRAINTS,
	generateServiceSlug,
	mapServiceRow,
	type ProviderService,
	type ServiceCategory,
	type ServiceFormInput,
	type ServiceSubCategory,
} from "./types";

/** Bookings that block permanent service deletion. */
const ACTIVE_BOOKING_STATUSES = [
	BOOKING_STATUS.pending,
	BOOKING_STATUS.accepted,
	BOOKING_STATUS.onTheWay,
	BOOKING_STATUS.inProgress,
	BOOKING_STATUS.hold,
	BOOKING_STATUS.pendingExtraPayment,
	BOOKING_STATUS.pendingApproval,
] as const;

export async function fetchProviderServices(
	providerId: string,
): Promise<{ services: ProviderService[]; error: string | null }> {
	if (!providerId) {
		return { services: [], error: "Missing provider id" };
	}

	if (isBackendMode()) {
		try {
			const rows = await apiFetch<
				Record<string, unknown>[] | { items?: Record<string, unknown>[] }
			>("/providers/me/services", {
				auth: true,
				query: { includeArchived: true },
			});
			const list = Array.isArray(rows) ? rows : (rows.items ?? []);
			return {
				services: list.map((row) => mapServiceRow(row)),
				error: null,
			};
		} catch (e) {
			return {
				services: [],
				error: e instanceof Error ? e.message : "Failed to load services",
			};
		}
	}

	let { data, error } = await getSupabase()
		.from("service")
		.select("*")
		.eq("provider_id", providerId)
		.order("createdAt", { ascending: false });

	if (error) {
		console.error("fetchProviderServices provider_id", error);
		({ data, error } = await getSupabase()
			.from("service")
			.select("*")
			.eq("providerId", providerId)
			.order("createdAt", { ascending: false }));
	}

	if (error) {
		console.error("fetchProviderServices", error);
		return { services: [], error: error.message };
	}

	return {
		services: (data ?? []).map((row) =>
			mapServiceRow(row as Record<string, unknown>),
		),
		error: null,
	};
}

export async function fetchServiceById(
	id: string,
): Promise<{ service: ProviderService | null; error: string | null }> {
	if (!id) return { service: null, error: "Missing service id" };

	if (isBackendMode()) {
		try {
			const row = await apiFetch<Record<string, unknown>>(
				`/providers/me/services/${id}`,
				{ auth: true },
			);
			return { service: mapServiceRow(row), error: null };
		} catch (e) {
			return {
				service: null,
				error: e instanceof Error ? e.message : "Service not found",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("service")
		.select("*")
		.eq("id", id)
		.maybeSingle();

	if (error) {
		console.error("fetchServiceById", error);
		return { service: null, error: error.message };
	}
	if (!data) return { service: null, error: "Service not found" };
	return {
		service: mapServiceRow(data as Record<string, unknown>),
		error: null,
	};
}

export async function setServiceActive(params: {
	serviceId: string;
	active: boolean;
}): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			await apiFetch(`/providers/me/services/${params.serviceId}`, {
				method: "PATCH",
				auth: true,
				body: {
					status: params.active,
					active: params.active,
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

	const payload = params.active
		? { status: true, isArchived: false }
		: { status: false, isArchived: false };

	let { data, error } = await getSupabase()
		.from("service")
		.update(payload)
		.eq("id", params.serviceId)
		.select("id")
		.maybeSingle();

	if (error) {
		const fallback = await getSupabase()
			.from("service")
			.update({ status: params.active })
			.eq("id", params.serviceId)
			.select("id")
			.maybeSingle();
		data = fallback.data;
		error = fallback.error;
	}

	if (error) {
		console.error("setServiceActive", error);
		return { ok: false, error: error.message };
	}
	if (!data) {
		return {
			ok: false,
			error: "Update failed. You may not have permission to change this service.",
		};
	}
	return { ok: true, error: null };
}

export async function fetchCategories(): Promise<{
	categories: ServiceCategory[];
	error: string | null;
}> {
	if (isBackendMode()) {
		const { fetchCategories: fetchCatalogCategories } = await import(
			"@/services/catalog/backend"
		);
		return fetchCatalogCategories();
	}

	const { data, error } = await getSupabase()
		.from("category")
		.select("*")
		.eq("active", true)
		.order("categoryName", { ascending: true });

	if (error) {
		console.error("fetchCategories", error);
		return { categories: [], error: error.message };
	}

	return {
		categories: (data ?? []).map((row) => {
			const r = row as Record<string, unknown>;
			return {
				id: String(r.id ?? ""),
				categoryName: String(r.categoryName ?? "Category"),
				image: r.image != null ? String(r.image) : null,
				active: r.active !== false,
			};
		}),
		error: null,
	};
}

export async function fetchSubCategories(
	categoryId: string,
): Promise<{ subCategories: ServiceSubCategory[]; error: string | null }> {
	if (!categoryId) return { subCategories: [], error: null };

	if (isBackendMode()) {
		const { fetchSubCategories: fetchCatalogSubs } = await import(
			"@/services/catalog/backend"
		);
		return fetchCatalogSubs(categoryId);
	}

	const { data, error } = await getSupabase()
		.from("sub_category")
		.select("*")
		.eq("categoryId", categoryId)
		.order("subCategoryName", { ascending: true });

	if (error) {
		console.error("fetchSubCategories", error);
		return { subCategories: [], error: error.message };
	}

	return {
		subCategories: (data ?? []).map((row) => {
			const r = row as Record<string, unknown>;
			return {
				id: String(r.id ?? ""),
				categoryId: String(r.categoryId ?? categoryId),
				subCategoryName: String(r.subCategoryName ?? "Subcategory"),
			};
		}),
		error: null,
	};
}

export async function uploadServiceImages(params: {
	authUserId: string;
	files: File[];
}): Promise<{ urls: string[]; error: string | null }> {
	const { isBackendMode } = await import("@/lib/env");
	if (isBackendMode()) {
		const { apiFetch } = await import("@/lib/backend/client");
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
						query: { folder: `serviceImages/${params.authUserId}` },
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

	for (const file of params.files) {
		const safeName = file.name.replace(/[^\w.\-]+/g, "_");
		const path = `serviceImages/${params.authUserId}/${Date.now()}_${safeName}`;
		const { error } = await supabase.storage
			.from(SERVICE_CONSTRAINTS.storageBucket)
			.upload(path, file, {
				upsert: true,
				contentType: file.type,
				cacheControl: "31536000",
			});

		if (error) {
			console.error("uploadServiceImages", error);
			return { urls, error: error.message };
		}

		const { data } = supabase.storage
			.from(SERVICE_CONSTRAINTS.storageBucket)
			.getPublicUrl(path);
		urls.push(data.publicUrl);
	}

	return { urls, error: null };
}

function validateServiceForm(input: ServiceFormInput): string | null {
	const name = input.serviceName.trim();
	if (!name) return "Service name is required.";
	if (!input.categoryId) return "Select a category.";
	if (!input.subCategoryId) return "Select a subcategory.";
	if (!input.address.trim()) return "Address is required.";

	const price = Number(input.price);
	if (!input.price.trim() || Number.isNaN(price)) {
		return "Enter a valid price.";
	}
	if (price < SERVICE_CONSTRAINTS.minPrice) {
		return `Price must be at least ${SERVICE_CONSTRAINTS.minPrice} ETB.`;
	}

	const discount = input.discount.trim();
	if (discount) {
		const d = Number(discount);
		if (
			Number.isNaN(d) ||
			d < SERVICE_CONSTRAINTS.minDiscount ||
			d > SERVICE_CONSTRAINTS.maxDiscount
		) {
			return `Discount must be between ${SERVICE_CONSTRAINTS.minDiscount} and ${SERVICE_CONSTRAINTS.maxDiscount}.`;
		}
	}

	if (input.prePayment && input.prePaymentPercent != null) {
		const pct = Number(input.prePaymentPercent);
		if (
			Number.isNaN(pct) ||
			pct < SERVICE_CONSTRAINTS.minPrePaymentPercent ||
			pct > SERVICE_CONSTRAINTS.maxPrePaymentPercent
		) {
			return `Pre-payment must be between ${SERVICE_CONSTRAINTS.minPrePaymentPercent}% and ${SERVICE_CONSTRAINTS.maxPrePaymentPercent}%.`;
		}
	}

	const desc = input.description.trim();
	if (desc.length < SERVICE_CONSTRAINTS.minDescription) {
		return `Description must be at least ${SERVICE_CONSTRAINTS.minDescription} characters.`;
	}
	if (input.description.length > SERVICE_CONSTRAINTS.maxDescription) {
		return `Description must be at most ${SERVICE_CONSTRAINTS.maxDescription} characters.`;
	}

	const imageCount = input.existingImages.length + input.newFiles.length;
	if (imageCount < 1) return "Add at least one service image.";
	if (imageCount > SERVICE_CONSTRAINTS.maxImages) {
		return `Maximum ${SERVICE_CONSTRAINTS.maxImages} images allowed.`;
	}

	return null;
}

export async function upsertService(params: {
	authUserId: string;
	input: ServiceFormInput;
	isEdit: boolean;
}): Promise<{ serviceId: string | null; error: string | null }> {
	const validation = validateServiceForm(params.input);
	if (validation) return { serviceId: null, error: validation };

	// Free categories never consume plan slots; non-free need paid tier capacity.
	if (!params.isEdit) {
		const [tierMax, freeCats] = await Promise.all([
			fetchProviderTierMax(params.input.providerId),
			fetchFreeServiceCategories(),
		]);
		const categoryIsFree = isFreeServiceCategory(
			params.input.categoryId,
			params.input.categoryName,
			freeCats,
		);
		if (!categoryIsFree) {
			const listed = await fetchProviderServices(params.input.providerId);
			if (listed.error) {
				return { serviceId: null, error: listed.error };
			}
			const planUsage = countPlanUsageServices(
				listed.services.map((s) => ({
					archived: s.archived,
					categoryId: s.categoryId,
					categoryName: s.categoryName,
				})),
				freeCats,
			);
			if (
				!canCreateServiceListing({
					tierMax,
					planUsageCount: planUsage,
					categoryIsFree: false,
				})
			) {
				return {
					serviceId: null,
					error: isOnFreeServicePlan(tierMax)
						? "This category requires a listing plan. Free categories can still be posted, or upgrade to add more."
						: "Service limit reached. Upgrade your listing plan to add more.",
				};
			}
		}
	}

	const upload = await uploadServiceImages({
		authUserId: params.authUserId,
		files: params.input.newFiles,
	});
	if (upload.error) return { serviceId: null, error: upload.error };

	const serviceImages = [...params.input.existingImages, ...upload.urls];
	const id = params.input.id?.trim() || crypto.randomUUID();
	const lat = params.input.latitude ?? 0;
	const lng = params.input.longitude ?? 0;

	if (isBackendMode()) {
		const body: Record<string, unknown> = {
			serviceName: params.input.serviceName.trim(),
			categoryId: params.input.categoryId,
			subCategoryId: params.input.subCategoryId,
			type: "fixed",
			serviceLocationMode: "onsite",
			price: Number(params.input.price),
			address: params.input.address.trim(),
			discount: params.input.discount.trim() || "0",
			description: params.input.description.trim(),
			duration: "00:00",
			prePayment: params.input.prePayment ?? true,
			prePaymentPercent:
				params.input.prePaymentPercent != null
					? Number(params.input.prePaymentPercent)
					: 100,
			allows_custom_offer: Boolean(params.input.allowsCustomOffer),
			serviceImage: serviceImages.map((url, index) => ({
				url,
				sort_order: index,
				is_primary: index === 0,
			})),
			location: { latitude: lat, longitude: lng },
			pricing_type: params.input.pricingType ?? "ONE_TIME",
			billing_interval: params.input.billingInterval ?? "MONTH",
			billing_interval_count: params.input.billingIntervalCount ?? 1,
		};
		// The API spec names these in camelCase; snake_case alone is not in it.
		const recurring = params.input.pricingType === "RECURRING";
		body.allowsCustomOffer = body.allows_custom_offer;
		body.pricingType = body.pricing_type;
		body.billingInterval = recurring ? body.billing_interval : null;
		body.billingIntervalCount = recurring ? body.billing_interval_count : null;
		try {
			if (params.isEdit) {
				body.status = params.input.status;
				// An edited service goes back to admin review.
				body.approved = false;
				const row = await apiFetch<Record<string, unknown>>(
					`/providers/me/services/${id}`,
					{ method: "PATCH", auth: true, body },
				);
				return {
					serviceId: row.id != null ? String(row.id) : id,
					error: null,
				};
			}
			const row = await apiFetch<Record<string, unknown>>(
				"/providers/me/services",
				{ method: "POST", auth: true, body },
			);
			return {
				serviceId: row.id != null ? String(row.id) : id,
				error: null,
			};
		} catch (e) {
			return {
				serviceId: null,
				error: e instanceof Error ? e.message : "Failed to save service",
			};
		}
	}

	const slug =
		params.input.slug ||
		generateServiceSlug(
			params.input.serviceName,
			params.input.categoryId,
			params.input.subCategoryId,
		);

	const payload: Record<string, unknown> = {
		id,
		slug,
		provider_id: params.input.providerId,
		serviceName: params.input.serviceName.trim(),
		categoryId: params.input.categoryId,
		subCategoryId: params.input.subCategoryId,
		type: "Fixed",
		serviceLocationMode: "onsite",
		status: params.input.status,
		price: Number(params.input.price),
		address: params.input.address.trim(),
		discount: params.input.discount.trim() || "0",
		description: params.input.description.trim(),
		duration: "00:00",
		feature: params.input.feature ?? false,
		prePayment: params.input.prePayment ?? true,
		prePaymentPercent:
			params.input.prePaymentPercent != null
				? Number(params.input.prePaymentPercent)
				: 100,
		allows_custom_offer: Boolean(params.input.allowsCustomOffer),
		createdAt: params.input.createdAt || new Date().toISOString(),
		serviceImage: serviceImages,
		likedUser: params.input.likedUser ?? [],
		reviewSum: Number(params.input.reviewSum ?? 0) || 0,
		reviewCount: Number(params.input.reviewCount ?? 0) || 0,
		location: { latitude: lat, longitude: lng },
		position: {
			geohash: "",
			geopoint: { latitude: lat, longitude: lng },
		},
		categoryModel: {
			id: params.input.categoryId,
			categoryName: params.input.categoryName,
			image: "",
			active: true,
			// ponytail: approval doc lives in existing JSON column, no schema change.
			...(params.input.approvalDocument
				? {
						approvalDocument: params.input.approvalDocument,
						approvalConfirmed: true,
					}
				: {}),
		},
		subCategoryModel: {
			id: params.input.subCategoryId,
			categoryId: params.input.categoryId,
			subCategoryName: params.input.subCategoryName,
		},
		pricing_type: params.input.pricingType ?? "ONE_TIME",
		billing_interval: params.input.billingInterval ?? "MONTH",
		billing_interval_count: params.input.billingIntervalCount ?? 1,
	};

	if (params.isEdit) {
		payload.approved = false;
	}

	const { error } = await getSupabase().from("service").upsert(payload);
	if (error) {
		console.error("upsertService", error);
		return { serviceId: null, error: error.message };
	}

	return { serviceId: id, error: null };
}

export async function deleteService(
	serviceId: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		return setServiceActive({ serviceId, active: false });
	}

	const { data, error } = await getSupabase()
		.from("service")
		.update({ status: false, isArchived: true })
		.eq("id", serviceId)
		.select("id")
		.maybeSingle();

	if (error) {
		const fallback = await getSupabase()
			.from("service")
			.update({ status: false })
			.eq("id", serviceId)
			.select("id")
			.maybeSingle();
		if (fallback.error || !fallback.data) {
			console.error("deleteService", error);
			return {
				ok: false,
				error: fallback.error?.message ?? error.message,
			};
		}
		// ponytail: isArchived update failed — soft-delete via status=false
		return { ok: true, error: null };
	}
	if (!data) {
		return {
			ok: false,
			error: "Archive failed. You may not have permission to change this service.",
		};
	}
	return { ok: true, error: null };
}

export async function serviceHasActiveBookings(
	serviceId: string,
): Promise<{ hasActive: boolean; error: string | null }> {
	if (!serviceId) return { hasActive: false, error: "Missing service id" };

	if (isBackendMode()) {
				try {
			const rows = await apiFetchAllPages<Record<string, unknown>>(
					"/providers/me/bookings",
				{},
				{ auth: true },
			);
			const active = new Set<string>(ACTIVE_BOOKING_STATUSES);
			const hasActive = rows.some((row) => {
				const sid = String(row.serviceId ?? row.service_id ?? "");
				const status = String(row.status ?? "").toLowerCase();
				return sid === serviceId && active.has(status);
			});
			return { hasActive, error: null };
		} catch (e) {
			return {
				hasActive: false,
				error: e instanceof Error ? e.message : "Failed to check bookings",
			};
		}
	}

	const supabase = getSupabase();
	let { count, error } = await supabase
		.from("booked_service")
		.select("id", { count: "exact", head: true })
		.eq("service_id", serviceId)
		.in("status", [...ACTIVE_BOOKING_STATUSES]);

	if (error) {
		({ count, error } = await supabase
			.from("booked_service")
			.select("id", { count: "exact", head: true })
			.eq("serviceId", serviceId)
			.in("status", [...ACTIVE_BOOKING_STATUSES]));
	}

	if (error) {
		console.error("serviceHasActiveBookings", error);
		return { hasActive: false, error: error.message };
	}

	return { hasActive: (count ?? 0) > 0, error: null };
}

export async function hardDeleteService(
	serviceId: string,
): Promise<{
	ok: boolean;
	error: string | null;
	hasActiveBooking?: boolean;
}> {
	if (!serviceId) {
		return { ok: false, error: "Missing service id" };
	}

	const active = await serviceHasActiveBookings(serviceId);
	if (active.error) {
		return { ok: false, error: active.error };
	}
	if (active.hasActive) {
		return {
			ok: false,
			error: "Unable to delete. There is an active booking.",
			hasActiveBooking: true,
		};
	}

	if (isBackendMode()) {
		try {
			await apiFetch(`/providers/me/services/${serviceId}`, {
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

	const { data, error } = await getSupabase()
		.from("service")
		.delete()
		.eq("id", serviceId)
		.select("id")
		.maybeSingle();

	if (error) {
		console.error("hardDeleteService", error);
		return { ok: false, error: error.message };
	}
	if (!data) {
		return {
			ok: false,
			error:
				"Delete failed. You may not have permission to remove this service.",
		};
	}
	return { ok: true, error: null };
}

function parseFeaturedFee(map: Record<string, unknown>): number {
	const primary = String(
		map.provider_service_featured_request_fee_amount ?? "",
	).trim();
	const fallback = String(map.featured_price ?? "").trim();
	const parsed = Number(primary || fallback);
	return !Number.isNaN(parsed) && parsed > 0 ? parsed : 0;
}

export async function getFeaturedRequestFee(): Promise<{
	fee: number;
	error: string | null;
}> {
	if (isBackendMode()) {
		try {
			const row = await apiFetch<Record<string, unknown>>(
				"/config/settings/constant",
			);
			const raw =
				row.data && typeof row.data === "object"
					? (row.data as Record<string, unknown>)
					: row;
			return { fee: parseFeaturedFee(raw), error: null };
		} catch (e) {
			return {
				fee: 0,
				error: e instanceof Error ? e.message : "Failed to load fee",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("app_settings")
		.select("data")
		.eq("id", "constant")
		.maybeSingle();

	if (error) {
		console.error("getFeaturedRequestFee", error);
		return { fee: 0, error: error.message };
	}

	const rawData = data?.data;
	if (!rawData || typeof rawData !== "object") return { fee: 0, error: null };
	return {
		fee: parseFeaturedFee(rawData as Record<string, unknown>),
		error: null,
	};
}

export async function requestServiceFeatured(
	serviceId: string,
): Promise<{
	ok: boolean;
	error: string | null;
	fee: number;
	requiresPayment?: boolean;
}> {
	const feeRes = await getFeaturedRequestFee();
	if (feeRes.fee > 0) {
		return {
			ok: true,
			fee: feeRes.fee,
			requiresPayment: true,
			error: null,
		};
	}

	if (isBackendMode()) {
		// ponytail: BE has request_featured in service layer but no public route yet;
		// paid featured flow covers staging. Free request needs BE endpoint.
		return {
			ok: false,
			fee: 0,
			error: "Featured request requires a configured fee on this environment.",
		};
	}

	const { data, error } = await getSupabase()
		.from("service")
		.update({
			feature_requested_at: new Date().toISOString(),
			feature_requested_status: "pending",
		})
		.eq("id", serviceId)
		.select("id")
		.maybeSingle();

	if (error) {
		console.error("requestServiceFeatured", error);
		return { ok: false, error: error.message, fee: 0 };
	}
	if (!data) {
		return {
			ok: false,
			fee: 0,
			error: "Could not submit featured request.",
		};
	}
	return { ok: true, error: null, fee: 0 };
}
