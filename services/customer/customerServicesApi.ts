import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

export interface CustomerServiceDetail {
	id: string;
	customerServiceId: string;
	serviceName: string;
	description: string;
	price: number;
	categoryId: string | null;
	subCategoryId: string | null;
	serviceImages: string[];
}

type SavedServicesPayload = {
	customerId?: string;
	serviceDetailsList?: Record<string, unknown>[];
};

function mapSavedDetail(
	row: Record<string, unknown>,
	customerServiceId = "",
): CustomerServiceDetail {
	const imagesRaw = row.serviceImage ?? row.service_image ?? row.service_images;
	const images = Array.isArray(imagesRaw) ? imagesRaw.map(String) : [];
	return {
		id: String(row.id ?? ""),
		customerServiceId,
		serviceName: String(row.serviceName ?? row.service_name ?? ""),
		description: String(row.description ?? ""),
		price: Number(row.price ?? 0) || 0,
		categoryId:
			row.categoryId != null
				? String(row.categoryId)
				: row.category_id != null
					? String(row.category_id)
					: null,
		subCategoryId:
			row.subCategoryId != null
				? String(row.subCategoryId)
				: row.sub_category_id != null
					? String(row.sub_category_id)
					: null,
		serviceImages: images,
	};
}

async function ensureCustomerServiceParent(
	customerId: string,
): Promise<{ parentId: string | null; error: string | null }> {
	const { data: existing } = await getSupabase()
		.from("customers_service")
		.select("id")
		.eq("customer_id", customerId)
		.limit(1)
		.maybeSingle();

	if (existing?.id) return { parentId: String(existing.id), error: null };

	const { data: inserted, error } = await getSupabase()
		.from("customers_service")
		.insert({ customer_id: customerId })
		.select("id")
		.single();

	if (error || !inserted) {
		return {
			parentId: null,
			error: error?.message ?? "Could not create service list",
		};
	}
	return { parentId: String(inserted.id), error: null };
}

export async function fetchCustomerServiceDetails(
	customerId: string,
): Promise<{ services: CustomerServiceDetail[]; error: string | null }> {
	if (isBackendMode()) {
		try {
			const payload = await apiFetch<SavedServicesPayload>(
				"/customers/me/service-details",
				{ auth: true },
			);
			const list = payload.serviceDetailsList ?? [];
			return {
				services: list.map((row) =>
					mapSavedDetail(row, String(payload.customerId ?? customerId)),
				),
				error: null,
			};
		} catch (e) {
			return {
				services: [],
				error: e instanceof Error ? e.message : "Failed to load services",
			};
		}
	}

	const parent = await ensureCustomerServiceParent(customerId);
	if (!parent.parentId) return { services: [], error: parent.error };

	const { data, error } = await getSupabase()
		.from("customer_service_details")
		.select("*")
		.eq("customer_service_id", parent.parentId)
		.order("create_at", { ascending: false });

	if (error) return { services: [], error: error.message };

	const services = (data ?? []).map((row) => {
		const r = row as Record<string, unknown>;
		const images = Array.isArray(r.service_images)
			? r.service_images.map(String)
			: [];
		return {
			id: String(r.id ?? ""),
			customerServiceId: String(r.customer_service_id ?? parent.parentId),
			serviceName: String(r.service_name ?? ""),
			description: String(r.description ?? ""),
			price: Number(r.price ?? 0) || 0,
			categoryId: r.category_id != null ? String(r.category_id) : null,
			subCategoryId: r.sub_category_id != null ? String(r.sub_category_id) : null,
			serviceImages: images,
		};
	});

	return { services, error: null };
}

export async function upsertCustomerServiceDetail(params: {
	customerId: string;
	id?: string;
	serviceName: string;
	description: string;
	price: number;
	categoryId?: string;
	subCategoryId?: string;
	serviceImages?: string[];
}): Promise<{ id: string | null; error: string | null }> {
	if (isBackendMode()) {
		try {
			const current = await fetchCustomerServiceDetails(params.customerId);
			if (current.error) return { id: null, error: current.error };
			const id = params.id?.trim() || crypto.randomUUID();
			const next = current.services.filter((s) => s.id !== id);
			next.unshift({
				id,
				customerServiceId: params.customerId,
				serviceName: params.serviceName.trim(),
				description: params.description.trim(),
				price: params.price,
				categoryId: params.categoryId ?? null,
				subCategoryId: params.subCategoryId ?? null,
				serviceImages: params.serviceImages ?? [],
			});
			await apiFetch("/customers/me/service-details", {
				method: "PUT",
				auth: true,
				body: {
					serviceDetailsList: next.map((s) => ({
						id: s.id,
						serviceName: s.serviceName,
						description: s.description,
						price: s.price,
						serviceImage: s.serviceImages,
						categoryId: s.categoryId,
						subCategoryId: s.subCategoryId,
					})),
				},
			});
			return { id, error: null };
		} catch (e) {
			return {
				id: null,
				error: e instanceof Error ? e.message : "Failed to save service",
			};
		}
	}

	const parent = await ensureCustomerServiceParent(params.customerId);
	if (!parent.parentId) return { id: null, error: parent.error };

	const id = params.id?.trim() || crypto.randomUUID();
	const row: Record<string, unknown> = {
		id,
		customer_service_id: parent.parentId,
		service_name: params.serviceName.trim(),
		description: params.description.trim(),
		price: params.price,
		service_images: params.serviceImages ?? [],
		create_at: new Date().toISOString(),
	};
	if (params.categoryId) row.category_id = params.categoryId;
	if (params.subCategoryId) row.sub_category_id = params.subCategoryId;

	const { error } = await getSupabase()
		.from("customer_service_details")
		.upsert(row);

	if (error) return { id: null, error: error.message };
	return { id, error: null };
}

export async function deleteCustomerServiceDetail(
	id: string,
): Promise<{ ok: boolean; error: string | null }> {
	if (isBackendMode()) {
		try {
			await apiFetch(`/customers/me/service-details/${id}`, {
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

	const { error } = await getSupabase()
		.from("customer_service_details")
		.delete()
		.eq("id", id);
	if (error) return { ok: false, error: error.message };
	return { ok: true, error: null };
}

export async function uploadCustomerServiceImage(params: {
	customerId: string;
	file: File;
}): Promise<{ url: string | null; error: string | null }> {
	if (isBackendMode()) {
		const form = new FormData();
		form.append("file", params.file);
		try {
			const uploaded = await apiFetch<{ url?: string; publicUrl?: string }>(
				"/storage/upload",
				{
					method: "POST",
					auth: true,
					formData: form,
					query: { folder: `customer-services/${params.customerId}` },
				},
			);
			const url = uploaded.url ?? uploaded.publicUrl;
			if (!url) return { url: null, error: "Upload returned no URL" };
			return { url: String(url), error: null };
		} catch (e) {
			return {
				url: null,
				error: e instanceof Error ? e.message : "Upload failed",
			};
		}
	}

	const ext = params.file.name.split(".").pop() || "jpg";
	const path = `customer-services/${params.customerId}/${Date.now()}.${ext}`;
	const { error } = await getSupabase()
		.storage.from("betegnabucket")
		.upload(path, params.file, {
			upsert: true,
			cacheControl: "31536000",
		});
	if (error) return { url: null, error: error.message };

	const { data } = getSupabase().storage.from("betegnabucket").getPublicUrl(path);
	return { url: data.publicUrl, error: null };
}
