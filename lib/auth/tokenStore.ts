const ACCESS_KEY = "zemen_access_token";
const REFRESH_KEY = "zemen_refresh_token";
const SESSION_ONLY_KEY = "zemen_session_only";

function canUseStorage(): boolean {
	return (
		typeof window !== "undefined" &&
		!!window.localStorage &&
		!!window.sessionStorage
	);
}

function tokenStorage(): Storage | null {
	if (!canUseStorage()) return null;
	return window.sessionStorage.getItem(SESSION_ONLY_KEY) === "1"
		? window.sessionStorage
		: window.localStorage;
}

function clearStorageTokens(storage: Storage): void {
	storage.removeItem(ACCESS_KEY);
	storage.removeItem(REFRESH_KEY);
}

export function setTokenPersistence(persistent: boolean): void {
	if (!canUseStorage()) return;
	clearStorageTokens(window.localStorage);
	clearStorageTokens(window.sessionStorage);
	window.sessionStorage.removeItem(SESSION_ONLY_KEY);
	if (!persistent) window.sessionStorage.setItem(SESSION_ONLY_KEY, "1");
}

export function getAccessToken(): string | null {
	return tokenStorage()?.getItem(ACCESS_KEY) ?? null;
}

export function getRefreshToken(): string | null {
	return tokenStorage()?.getItem(REFRESH_KEY) ?? null;
}

export function setTokens(accessToken: string, refreshToken: string): void {
	const storage = tokenStorage();
	if (!storage) return;
	storage.setItem(ACCESS_KEY, accessToken);
	storage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens(): void {
	if (!canUseStorage()) return;
	clearStorageTokens(window.localStorage);
	clearStorageTokens(window.sessionStorage);
	window.sessionStorage.removeItem(SESSION_ONLY_KEY);
}

export function hasStoredSession(): boolean {
	return Boolean(getAccessToken() || getRefreshToken());
}
