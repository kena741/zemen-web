type SearchParams = Record<string, string | string[] | undefined>;

/** Keep notification deep-link params when routing `/documents` by role. */
export function buildDocumentEntryQuery(params: SearchParams): string {
	const query = new URLSearchParams();
	for (const key of ["deliveryId", "delivery_id", "requestId", "request_id"]) {
		const value = params[key];
		if (typeof value === "string" && value) query.set(key, value);
		else if (Array.isArray(value) && value[0]) query.set(key, value[0]);
	}
	return query.toString();
}
