import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	clearTokens,
	getAccessToken,
	getRefreshToken,
	hasStoredSession,
	setTokenPersistence,
	setTokens,
} from "@/lib/auth/tokenStore";

class MemoryStorage implements Storage {
	private values = new Map<string, string>();

	get length(): number {
		return this.values.size;
	}

	clear(): void {
		this.values.clear();
	}

	getItem(key: string): string | null {
		return this.values.get(key) ?? null;
	}

	key(index: number): string | null {
		return [...this.values.keys()][index] ?? null;
	}

	removeItem(key: string): void {
		this.values.delete(key);
	}

	setItem(key: string, value: string): void {
		this.values.set(key, String(value));
	}
}

describe("tokenStore persistence", () => {
	let localStorage: MemoryStorage;
	let sessionStorage: MemoryStorage;

	beforeEach(() => {
		localStorage = new MemoryStorage();
		sessionStorage = new MemoryStorage();
		vi.stubGlobal("window", { localStorage, sessionStorage });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("keeps tokens in localStorage when remember me is checked", () => {
		setTokenPersistence(true);
		setTokens("access", "refresh");

		expect(getAccessToken()).toBe("access");
		expect(getRefreshToken()).toBe("refresh");
		expect(localStorage.getItem("zemen_access_token")).toBe("access");
		expect(sessionStorage.getItem("zemen_access_token")).toBeNull();
	});

	it("keeps tokens in sessionStorage when remember me is unchecked", () => {
		setTokenPersistence(false);
		setTokens("access", "refresh");

		expect(getAccessToken()).toBe("access");
		expect(getRefreshToken()).toBe("refresh");
		expect(sessionStorage.getItem("zemen_access_token")).toBe("access");
		expect(localStorage.getItem("zemen_access_token")).toBeNull();
	});

	it("clears both token stores and the session-only marker", () => {
		setTokenPersistence(false);
		setTokens("access", "refresh");
		clearTokens();

		expect(getAccessToken()).toBeNull();
		expect(getRefreshToken()).toBeNull();
		expect(sessionStorage.getItem("zemen_session_only")).toBeNull();
	});

	it("recognizes a refresh token when the access token is missing", () => {
		setTokens("access", "refresh");
		localStorage.removeItem("zemen_access_token");

		expect(hasStoredSession()).toBe(true);
	});
});
