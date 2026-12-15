import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Write an in-app notification row for a customer or provider.
 * Best-effort: a notification failure must not fail the payment flow.
 */
export async function createServerNotification(params: {
	admin: SupabaseClient;
	customerId?: string | null;
	providerId?: string | null;
	title: string;
	description: string;
	type?: string;
	bookingId?: string | null;
}): Promise<void> {
	const customerId = params.customerId?.trim();
	const providerId = params.providerId?.trim();
	if (!customerId && !providerId) return;

	const row: Record<string, unknown> = {
		id: crypto.randomUUID(),
		title: params.title,
		description: params.description,
		type: params.type ?? "payment",
		is_read: false,
		created_at: new Date().toISOString(),
	};
	if (customerId) row.customer_id = customerId;
	if (providerId) row.provider_id = providerId;
	if (params.bookingId) row.booking_id = params.bookingId;

	try {
		const { error } = await params.admin.from("notification").insert(row);
		if (error) {
			console.error("createServerNotification", error.message);
		}
	} catch (e) {
		console.error(
			"createServerNotification",
			e instanceof Error ? e.message : e,
		);
	}
}
