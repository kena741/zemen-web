import type { ServiceFormInput } from "@/services/services/types";

/** Form data kept while the provider pays for a listing plan (item 4). */
export type ServiceDraft = Omit<ServiceFormInput, "newFiles">;

const KEY = "zemen_service_draft";

export function saveServiceDraft(draft: ServiceDraft): void {
	if (typeof window === "undefined") return;
	try {
		localStorage.setItem(KEY, JSON.stringify(draft));
	} catch {
		/* storage full or blocked */
	}
}

export function readServiceDraft(): ServiceDraft | null {
	if (typeof window === "undefined") return null;
	const raw = localStorage.getItem(KEY);
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as ServiceDraft;
		return parsed && parsed.serviceName ? parsed : null;
	} catch {
		return null;
	}
}

export function clearServiceDraft(): void {
	if (typeof window === "undefined") return;
	localStorage.removeItem(KEY);
}
