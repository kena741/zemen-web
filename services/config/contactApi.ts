import { apiFetch } from "@/lib/backend/client";
import { parseObjectValue } from "@/lib/chapa";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

export const CONTACT_US_URL = "https://www.zemenservice.com/contact-us";
export const CONTACT_WEBSITE_URL = "https://www.zemenservice.com";

export interface ContactInfo {
	websiteUrl: string;
	contactPageUrl: string;
	email: string;
	phone: string;
}

const DEFAULTS: ContactInfo = {
	websiteUrl: CONTACT_WEBSITE_URL,
	contactPageUrl: CONTACT_US_URL,
	email: "support@zemenservice.com",
	phone: "",
};

function contactFromMap(map: Record<string, unknown>): ContactInfo {
	const email =
		(typeof map.supportEmail === "string" && map.supportEmail.trim()) ||
		(typeof map.email === "string" && map.email.trim()) ||
		DEFAULTS.email;
	const phone =
		(typeof map.phoneNumber === "string" && map.phoneNumber.trim()) ||
		(typeof map.phone === "string" && map.phone.trim()) ||
		DEFAULTS.phone;

	return {
		websiteUrl: DEFAULTS.websiteUrl,
		contactPageUrl: DEFAULTS.contactPageUrl,
		email,
		phone,
	};
}

export async function fetchContactInfo(): Promise<ContactInfo> {
	if (isBackendMode()) {
		try {
			const row = await apiFetch<{ data?: unknown }>("/config/settings/constant");
			return contactFromMap(parseObjectValue(row.data));
		} catch {
			return DEFAULTS;
		}
	}

	const { data } = await getSupabase()
		.from("settings")
		.select("value")
		.eq("id", "constant")
		.maybeSingle();

	return contactFromMap(
		parseObjectValue((data as { value?: unknown } | null)?.value),
	);
}
