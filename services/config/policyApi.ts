import type { SupabaseClient } from "@supabase/supabase-js";

import { apiFetch } from "@/lib/backend/client";
import { parseObjectValue } from "@/lib/chapa";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

export type PolicySlug = "privacy" | "terms" | "about";

const SLUG_KEYS: Record<PolicySlug, string[]> = {
	privacy: ["privacyPolicy", "privacy_policy"],
	terms: ["termsAndConditions", "terms_and_conditions"],
	about: ["aboutApp", "about_app"],
};

function pickHtml(map: Record<string, unknown>, slug: PolicySlug): string {
	for (const key of SLUG_KEYS[slug]) {
		const value = map[key];
		if (typeof value === "string" && value.trim()) return value.trim();
	}
	return "";
}

function normalizePolicyHtml(raw: string): string {
	const trimmed = raw.trim();
	if (!trimmed) return "";
	const html = trimmed.startsWith("<")
		? trimmed
		: trimmed
				.replace(/&lt;/g, "<")
				.replace(/&gt;/g, ">")
				.replace(/&amp;/g, "&")
				.replace(/&quot;/g, '"');
	const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html);
	return (body ? body[1] : html).trim();
}

async function fetchPolicyFromBackend(
	slug: PolicySlug,
): Promise<{ title: string; html: string; error: string | null }> {
	const titles: Record<PolicySlug, string> = {
		privacy: "Privacy Policy",
		terms: "Terms of Service",
		about: "About Zemen",
	};

	for (const settingId of ["constant", "settings", "policy"]) {
		try {
			const row = await apiFetch<{ data?: unknown }>(
				`/config/settings/${settingId}`,
			);
			const html = pickHtml(parseObjectValue(row.data), slug);
			if (html) {
				return {
					title: titles[slug],
					html: normalizePolicyHtml(html),
					error: null,
				};
			}
		} catch {
			/* try next id */
		}
	}

	return {
		title: titles[slug],
		html: "",
		error: "Content not available yet.",
	};
}

export async function fetchPolicyHtml(
	slug: PolicySlug,
	supabase: SupabaseClient = getSupabase(),
): Promise<{ title: string; html: string; error: string | null }> {
	const titles: Record<PolicySlug, string> = {
		privacy: "Privacy Policy",
		terms: "Terms of Service",
		about: "About Zemen",
	};

	if (isBackendMode()) return fetchPolicyFromBackend(slug);

	const { data: constantRow } = await supabase
		.from("settings")
		.select("value")
		.eq("id", "constant")
		.maybeSingle();

	const constantMap = parseObjectValue(
		(constantRow as { value?: unknown } | null)?.value,
	);
	let html = pickHtml(constantMap, slug);

	if (!html) {
		const { data: settingsRow } = await supabase
			.from("app_settings")
			.select("data")
			.in("id", ["settings", "policy"])
			.limit(2);

		for (const row of settingsRow ?? []) {
			const map = parseObjectValue((row as { data?: unknown }).data);
			html = pickHtml(map, slug);
			if (html) break;
		}
	}

	return {
		title: titles[slug],
		html: normalizePolicyHtml(html),
		error: html ? null : "Content not available yet.",
	};
}
