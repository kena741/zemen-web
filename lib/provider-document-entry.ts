import { redirect } from "next/navigation";

type SearchParams = Promise<
	Record<string, string | string[] | undefined>
>;

export async function redirectToProviderDocuments(
	searchParams: SearchParams,
): Promise<never> {
	const params = await searchParams;
	const query = new URLSearchParams();
	for (const key of ["deliveryId", "delivery_id", "requestId", "request_id"]) {
		const value = params[key];
		if (typeof value === "string" && value) query.set(key, value);
		else if (Array.isArray(value) && value[0]) query.set(key, value[0]);
	}
	const suffix = query.toString();
	redirect(`/provider/documents${suffix ? `?${suffix}` : ""}`);
}
