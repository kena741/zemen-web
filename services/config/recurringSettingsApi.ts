import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import {
	type RecurringPaymentSettings,
	parseRecurringPaymentSettings,
	RECURRING_PAYMENT_SETTINGS_DEFAULT,
} from "@/lib/recurring";
import { getSupabase } from "@/lib/supabase/client";

let cached: RecurringPaymentSettings | null = null;
let inflight: Promise<RecurringPaymentSettings> | null = null;

function settingsFromData(map: unknown): RecurringPaymentSettings {
	const root =
		map && typeof map === "object" ? (map as Record<string, unknown>) : null;
	const raw = root?.recurring_payments ?? root?.recurringPayments;
	return parseRecurringPaymentSettings(raw);
}

export async function fetchRecurringPaymentSettings(): Promise<RecurringPaymentSettings> {
	if (cached) return cached;
	if (inflight) return inflight;

	inflight = (async () => {
		try {
			if (isBackendMode()) {
				const row = await apiFetch<{ data?: unknown }>(
					"/config/settings/constant",
				);
				cached = settingsFromData(row.data);
				return cached;
			}

			const { data, error } = await getSupabase()
				.from("app_settings")
				.select("data")
				.eq("id", "constant")
				.maybeSingle();
			if (error || !data) {
				cached = RECURRING_PAYMENT_SETTINGS_DEFAULT;
				return cached;
			}
			cached = settingsFromData((data as { data?: unknown }).data);
			return cached;
		} catch {
			cached = RECURRING_PAYMENT_SETTINGS_DEFAULT;
			return cached;
		} finally {
			inflight = null;
		}
	})();

	return inflight;
}
