import { assertDataModeConfig, getApiBaseUrl, isBackendMode } from "@/lib/env";
import { ApiError, formatApiDetail } from "@/lib/backend/errors";
import {
	clearTokens,
	getRefreshToken,
	setTokens,
} from "@/lib/auth/tokenStore";

export type AuthSessionPayload = {
	accessToken: string;
	refreshToken: string;
	roles: string[];
	customerId?: string | null;
	providerId?: string | null;
	handymanId?: string | null;
	user?: Record<string, unknown>;
	expiresIn?: number;
};

// ponytail: single-flight mutex — concurrent 401s share one restore
let refreshPromise: Promise<string | null> | null = null;

function normalizeSession(raw: Record<string, unknown>): AuthSessionPayload {
	const accessToken = String(raw.accessToken ?? raw.access_token ?? "");
	const refreshToken = String(raw.refreshToken ?? raw.refresh_token ?? "");
	if (!accessToken || !refreshToken) {
		throw new ApiError(500, raw, "Invalid auth session response");
	}
	const rolesRaw = raw.roles;
	const roles = Array.isArray(rolesRaw)
		? rolesRaw.map((r) => String(r))
		: [];
	return {
		accessToken,
		refreshToken,
		roles,
		customerId:
			raw.customerId != null
				? String(raw.customerId)
				: raw.customer_id != null
					? String(raw.customer_id)
					: null,
		providerId:
			raw.providerId != null
				? String(raw.providerId)
				: raw.provider_id != null
					? String(raw.provider_id)
					: null,
		handymanId:
			raw.handymanId != null
				? String(raw.handymanId)
				: raw.handyman_id != null
					? String(raw.handyman_id)
					: null,
		user:
			raw.user && typeof raw.user === "object"
				? (raw.user as Record<string, unknown>)
				: undefined,
		expiresIn:
			typeof raw.expiresIn === "number"
				? raw.expiresIn
				: typeof raw.expires_in === "number"
					? raw.expires_in
					: undefined,
	};
}

/** True when the access token is missing an expiry or is expired (30s skew). */
export function isAccessTokenExpired(token: string, skewSeconds = 30): boolean {
	const part = token.split(".")[1];
	if (!part) return false;
	try {
		const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
		const payload = JSON.parse(json) as { exp?: number };
		if (typeof payload.exp !== "number") return false;
		return payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
	} catch {
		return false;
	}
}

export function applySession(session: AuthSessionPayload): void {
	setTokens(session.accessToken, session.refreshToken);
}

export function clearSession(): void {
	clearTokens();
}

async function postRefresh(refreshToken: string): Promise<AuthSessionPayload> {
	assertDataModeConfig();
	const base =
		typeof window !== "undefined" ? window.location.origin : getApiBaseUrl();
	const res = await fetch(`${base}/api/v1/auth/refresh`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json",
		},
		body: JSON.stringify({ refreshToken }),
	});
	const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
	if (!res.ok) {
		throw new ApiError(res.status, body.detail ?? body, formatApiDetail(body.detail ?? body));
	}
	return normalizeSession(body);
}

export async function refreshAccessToken(): Promise<string | null> {
	if (!isBackendMode()) return null;
	if (refreshPromise) return refreshPromise;

	refreshPromise = (async () => {
		try {
			const refresh = getRefreshToken();
			if (!refresh) {
				clearSession();
				return null;
			}
			const session = await postRefresh(refresh);
			applySession(session);
			return session.accessToken;
		} catch (error) {
			if (error instanceof ApiError && [401, 403].includes(error.status)) {
				clearSession();
				return null;
			}
			throw error;
		} finally {
			refreshPromise = null;
		}
	})();

	return refreshPromise;
}

export { normalizeSession };
