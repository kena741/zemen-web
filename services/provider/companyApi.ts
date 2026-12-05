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
}

export async function fetchProviderCompany(): Promise<{
	company: ProviderCompany | null;
	error: string | null;
}> {
	if (!isBackendMode()) return { company: null, error: null };
	try {
		const row = await apiFetch<Record<string, unknown>>(
			"/providers/me/company",
			{ auth: true },
		);
		return {
			company: {
				id: row.id != null ? String(row.id) : null,
				companyName: String(row.companyName ?? row.company_name ?? ""),
				name: String(row.name ?? ""),
				headquarters: String(row.headquarters ?? ""),
				website: String(row.website ?? ""),
				profileBio: String(row.profileBio ?? row.profile_bio ?? ""),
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
