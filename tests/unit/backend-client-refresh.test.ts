import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
	accessToken: null as string | null,
	refresh: vi.fn<() => Promise<string | null>>(),
}));

vi.mock("@/lib/env", () => ({
	assertDataModeConfig: vi.fn(),
	getApiBaseUrl: () => "http://localhost:3002",
	isBackendMode: () => true,
}));

vi.mock("@/lib/auth/tokenStore", () => ({
	getAccessToken: () => state.accessToken,
}));

vi.mock("@/lib/auth/session", () => ({
	refreshAccessToken: () => state.refresh(),
	isAccessTokenExpired: () => false,
}));

import { apiFetch } from "@/lib/backend/client";

describe("apiFetch token refresh", () => {
	beforeEach(() => {
		state.accessToken = null;
		state.refresh.mockReset().mockImplementation(async () => {
			state.accessToken = "fresh-access";
			return "fresh-access";
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("refreshes before requesting when only the refresh token remains", async () => {
		const request = vi.fn(async () => Response.json({ ok: true }));
		vi.stubGlobal("fetch", request);

		await expect(apiFetch("/auth/me", { auth: true })).resolves.toEqual({
			ok: true,
		});

		expect(state.refresh).toHaveBeenCalledOnce();
		expect(new Headers(request.mock.calls[0]?.[1]?.headers).get("Authorization"))
			.toBe("Bearer fresh-access");
	});

	it("refreshes and retries a 401 even without the auth flag", async () => {
		state.accessToken = "stale-access";
		const request = vi
			.fn()
			.mockResolvedValueOnce(Response.json({}, { status: 401 }))
			.mockResolvedValueOnce(Response.json({ ok: true }));
		vi.stubGlobal("fetch", request);

		await expect(apiFetch("/providers/me")).resolves.toEqual({ ok: true });

		expect(state.refresh).toHaveBeenCalledOnce();
		expect(request).toHaveBeenCalledTimes(2);
	});

	it("does not refresh when login itself returns 401", async () => {
		state.accessToken = "stale-access";
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json({ detail: "bad password" }, { status: 401 })),
		);

		await expect(
			apiFetch("/auth/login/customer", { method: "POST", body: {} }),
		).rejects.toMatchObject({ status: 401 });
		expect(state.refresh).not.toHaveBeenCalled();
	});
});
