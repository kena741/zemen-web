import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { invokeEdgeFunction } from "@/lib/edge-functions";

export async function scanRecurringCycleDue(): Promise<void> {
	if (isBackendMode()) {
		try {
			await apiFetch("/bookings/recurring-cycle-due/scan", {
				method: "POST",
				auth: true,
				body: {},
			});
		} catch {
			/* ponytail: scan is best-effort background notify */
		}
		return;
	}
	await invokeEdgeFunction("notify-recurring-cycle-due", {});
}
