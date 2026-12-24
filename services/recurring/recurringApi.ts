import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { invokeEdgeFunction } from "@/lib/edge-functions";

export async function scanRecurringCycleDue(): Promise<void> {
	if (isBackendMode()) {
		await apiFetch("/bookings/recurring-cycle-due/scan", {
			method: "POST",
			auth: true,
			body: {},
		});
		return;
	}
	const result = await invokeEdgeFunction<{
		success?: boolean;
		error?: string;
	}>("notify-recurring-cycle-due", {});
	if (result.error) throw new Error(result.error);
	if (result.data?.success === false) {
		throw new Error(result.data.error || "Recurring reminder scan failed");
	}
}
