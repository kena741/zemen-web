import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Provider phone for a paid booking (supabase mode). In backend mode the
 * booking payload has to carry `providerPhone`.
 */
export async function fetchProviderPhone(
	providerId: string,
): Promise<string | null> {
	if (isBackendMode()) return null;
	const { data } = await getSupabase()
		.from("provider")
		.select("phoneNumber")
		.eq("id", providerId)
		.maybeSingle();
	const phone = (data as { phoneNumber?: unknown } | null)?.phoneNumber;
	return phone ? String(phone) : null;
}
