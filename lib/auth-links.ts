import type { AppMode } from "@/lib/brand";

/** In-app path to return to after auth; rejects anything that could leave the site. */
export function safeNextPath(raw: string | null | undefined): string | null {
	const path = (raw ?? "").trim();
	if (!path.startsWith("/") || path === "/") return null;
	if (/^\/[/\\]/.test(path) || /[\u0000-\u001f]/.test(path)) return null;
	return path;
}

/** The account type a return path needs, when the path makes it obvious. */
export function modeForNextPath(next: string | null): AppMode | null {
	if (!next) return null;
	if (/^\/service([/?#]|$)/.test(next)) return "service";
	if (/^\/provider([/?#]|$)/.test(next)) return "provider";
	return null;
}

/** Sign-in / sign-up link that keeps the account type and where the visitor was going. */
export function authHref(
	base: "/login" | "/signup",
	{ mode, next }: { mode?: AppMode | null; next?: string | null } = {},
): string {
	const params = new URLSearchParams();
	if (mode) params.set("mode", mode);
	const safeNext = safeNextPath(next);
	if (safeNext) params.set("next", safeNext);
	const query = params.toString();
	return query ? `${base}?${query}` : base;
}
