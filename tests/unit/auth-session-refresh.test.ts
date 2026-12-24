import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
	clearTokens: vi.fn(),
	getRefreshToken: vi.fn(() => "refresh-token"),
	setTokens: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
	assertDataModeConfig: vi.fn(),
	getApiBaseUrl: () => "http://localhost:3002",
	isBackendMode: () => true,
}));

vi.mock("@/lib/auth/tokenStore", () => ({
	clearTokens: state.clearTokens,
	getRefreshToken: state.getRefreshToken,
	setTokens: state.setTokens,
}));

import { refreshAccessToken } from "@/lib/auth/session";

describe("refreshAccessToken failure handling", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.clearAllMocks();
	});

	it("preserves tokens when the refresh endpoint is temporarily unavailable", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () =>
				Response.json({ detail: "temporarily unavailable" }, { status: 503 }),
			),
		);

		await expect(refreshAccessToken()).rejects.toMatchObject({ status: 503 });
		expect(state.clearTokens).not.toHaveBeenCalled();
	});

	it("clears tokens when the refresh token is rejected", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () =>
				Response.json({ detail: "invalid refresh token" }, { status: 401 }),
			),
		);

		await expect(refreshAccessToken()).resolves.toBeNull();
		expect(state.clearTokens).toHaveBeenCalledOnce();
	});
});
