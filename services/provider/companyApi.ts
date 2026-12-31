import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

export interface ProviderCompany {
	id: string | null;
	companyName: string;
	name: string;
	headquarters: string;
	website: string;
	profileBio: string;
	industry: string;
	companySize: string;
	founded: string;
	bannerImage: string | null;
}

function str(...values: unknown[]): string {
	for (const v of values) {
		if (v != null && String(v).trim()) return String(v);
	}
	return "";
}

export async function fetchProviderCompany(): Promise<{
	company: ProviderCompany | null;
	error: string | null;
}> {
	if (!isBackendMode()) return { company: null, error: null };
	try {
		const row = await apiFetch<Record<string, unknown> | null>(
			"/providers/me/company",
			{ auth: true },
		);
		if (!row || typeof row !== "object") {
			return { company: null, error: null };
		}
		return {
			company: {
				id: row.id != null ? String(row.id) : null,
				// `companyName` is canonical; older rows only carry `name`.
				companyName: str(row.companyName, row.company_name, row.name),
				name: str(row.name),
				headquarters: str(row.headquarters),
				website: str(row.website),
				profileBio: str(row.profileBio, row.profile_bio),
				industry: str(row.industry),
				companySize: str(row.companySize, row.company_size),
				founded: str(row.founded),
				bannerImage: str(row.bannerImage, row.banner_image) || null,
			},
			error: null,
		};
	} catch (e) {
		return {
			company: null,
			error: e instanceof Error ? e.message : "Failed to load company",
		};
	}
}

/** Upload a company banner image; returns its public URL (backend mode). */
export async function uploadCompanyBanner(
	file: File,
): Promise<{ url: string | null; error: string | null }> {
	if (!isBackendMode()) {
		return { url: null, error: "Banner upload is not supported here" };
	}
	try {
		const form = new FormData();
		form.append("file", file);
		const uploaded = await apiFetch<{ url?: string; publicUrl?: string }>(
			"/storage/upload",
			{
				method: "POST",
				auth: true,
				formData: form,
				query: { folder: "companyBanner" },
			},
		);
		const url = uploaded.url ?? uploaded.publicUrl;
		if (!url) return { url: null, error: "Upload returned no URL" };
		return { url: String(url), error: null };
	} catch (e) {
		return {
			url: null,
			error: e instanceof Error ? e.message : "Banner upload failed",
		};
	}
}

/** Save every company field (backend mode). Existing `name`/`website` are preserved. */
export async function saveProviderCompanyDetails(params: {
	companyName: string;
	industry: string;
	headquarters: string;
	companySize: string;
	founded: string;
	profileBio: string;
	bannerImage: string | null;
	website?: string;
}): Promise<{ error: string | null }> {
	if (!isBackendMode()) {
		return { error: "Company details are not supported here" };
	}
	const clean = (v: string) => v.trim() || null;
	try {
		await apiFetch("/providers/me/company", {
			method: "PUT",
			auth: true,
			body: {
				companyName: clean(params.companyName),
				name: clean(params.companyName),
				industry: clean(params.industry),
				headquarters: clean(params.headquarters),
				companySize: clean(params.companySize),
				founded: clean(params.founded),
				profileBio: clean(params.profileBio),
				bannerImage: params.bannerImage,
				website: clean(params.website ?? ""),
			},
		});
		return { error: null };
	} catch (e) {
		return {
			error: e instanceof Error ? e.message : "Failed to save company",
		};
	}
}

export async function saveProviderCompany(params: {
	providerId: string;
	companyName: string;
	address: string;
}): Promise<{ error: string | null }> {
	if (isBackendMode()) {
		try {
			await apiFetch("/providers/me/company", {
				method: "PUT",
				auth: true,
				body: {
					companyName: params.companyName.trim() || null,
					name: params.companyName.trim() || null,
					headquarters: params.address.trim() || null,
				},
			});
			return { error: null };
		} catch (e) {
			return {
				error: e instanceof Error ? e.message : "Failed to save company",
			};
		}
	}

	const supabase = getSupabase();
	await supabase.from("company").upsert({
		provider_id: params.providerId,
		company_name: params.companyName,
		address: params.address,
	});
	await supabase
		.from("provider")
		.update({ address: params.address })
		.eq("id", params.providerId);
	return { error: null };
}
