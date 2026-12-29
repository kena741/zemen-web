import { assertDataModeConfig, getApiBaseUrl, isBackendMode } from "@/lib/env";
import { ApiError, formatApiDetail } from "@/lib/backend/errors";
import { getAccessToken, getRefreshToken } from "@/lib/auth/tokenStore";
import { isAccessTokenExpired, refreshAccessToken } from "@/lib/auth/session";

export type ApiFetchOptions = {
	method?: string;
	body?: unknown;
	/** Send as multipart; mutually exclusive with JSON body. */
	formData?: FormData;
	auth?: boolean;
	headers?: Record<string, string>;
	/** Absolute path starting with / (under /api/v1) or full /api/v1/... */
	query?: Record<string, string | number | boolean | undefined | null>;
	/** Skip 401 refresh+retry (used by refresh itself). */
	_retried?: boolean;
};

function buildUrl(path: string, query?: ApiFetchOptions["query"]): string {
	const normalized = path.startsWith("/api/v1")
		? path
		: `/api/v1${path.startsWith("/") ? path : `/${path}`}`;
	// Browser → same-origin /api/v1/[...path] proxy (Cloud Run CORS blocks local Origins)
	const base =
		typeof window !== "undefined" ? window.location.origin : getApiBaseUrl();
	const url = new URL(`${base}${normalized}`);
	if (query) {
		for (const [k, v] of Object.entries(query)) {
			if (v === undefined || v === null || v === "") continue;
			url.searchParams.set(k, String(v));
		}
	}
	return url.toString();
}

export async function apiFetch<T = unknown>(
	path: string,
	options: ApiFetchOptions = {},
): Promise<T> {
	if (!isBackendMode()) {
		throw new Error("apiFetch is only available when NEXT_PUBLIC_DATA_MODE=backend");
	}
	assertDataModeConfig();

	const headers: Record<string, string> = {
		Accept: "application/json",
		...options.headers,
	};

	let retried = options._retried === true;
	if (options.auth) {
		let token = getAccessToken();
		// Refresh first when the token is missing or already expired, so the
		// request does not go out with a token the backend will reject.
		if (!retried && (!token || isAccessTokenExpired(token))) {
			const next = await refreshAccessToken();
			if (next) {
				token = next;
				retried = true;
			}
		}
		if (!token) throw new ApiError(401, null, "Session expired. Please sign in again.");
		headers.Authorization = `Bearer ${token}`;
	}

	let body: BodyInit | undefined;
	if (options.formData) {
		body = options.formData;
	} else if (options.body !== undefined) {
		headers["Content-Type"] = "application/json";
		body = JSON.stringify(options.body);
	}

	const res = await fetch(buildUrl(path, options.query), {
		method: options.method ?? (options.body || options.formData ? "POST" : "GET"),
		headers,
		body,
	});

	// A 401 from login, signup, OTP or password reset means bad input, not an
	// expired session. Every other endpoint refreshes and retries once.
	const isCredentialPath = /\/auth\/(login|signup|refresh|otp|password\/reset)/.test(
		path,
	);
	if (
		res.status === 401 &&
		!retried &&
		!isCredentialPath &&
		(options.auth || getAccessToken())
	) {
		// Another request may have refreshed while this one was in flight.
		const current = getAccessToken();
		const next =
			current && headers.Authorization && headers.Authorization !== `Bearer ${current}`
				? current
				: await refreshAccessToken();
		if (next) {
			return apiFetch<T>(path, { ...options, auth: true, _retried: true });
		}
		throw new ApiError(401, null, "Session expired. Please sign in again.");
	}

	if (res.status === 204) return undefined as T;

	const text = await res.text();
	let parsed: unknown = null;
	if (text) {
		try {
			parsed = JSON.parse(text);
		} catch {
			parsed = text;
		}
	}

	if (!res.ok) {
		const row =
			parsed && typeof parsed === "object" && parsed !== null
				? (parsed as { detail?: unknown; message?: unknown })
				: null;
		// Prefer FastAPI `detail` (real cause) over wrapper `message`
		const detail =
			row && "detail" in row && row.detail != null ? row.detail : parsed;
		throw new ApiError(res.status, detail, formatApiDetail(detail));
	}

	return parsed as T;
}

/**
 * Walk paginated `{ items, meta }` responses (limit max 100).
 * ponytail: offset loop capped at 20 pages (2000 rows).
 */
export async function apiFetchAllPages<T = Record<string, unknown>>(
	path: string,
	query: ApiFetchOptions["query"] = {},
	options: ApiFetchOptions = {},
): Promise<T[]> {
	const limit = 100;
	const out: T[] = [];
	for (let page = 0; page < 20; page++) {
		const res = await apiFetch<{ items?: T[] } | T[]>(path, {
			...options,
			query: { ...query, limit, offset: page * limit },
		});
		const items = Array.isArray(res) ? res : (res?.items ?? []);
		out.push(...items);
		if (items.length < limit) break;
	}
	return out;
}
