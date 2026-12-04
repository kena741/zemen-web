/**
 * IndexNow (https://www.indexnow.org/documentation): tell Bing and the other
 * participating search engines which public URLs were added, changed or
 * removed. Server-only: import it from route handlers and server code.
 *
 * - The key comes from INDEXNOW_KEY and is served at /<key>.txt (proxy.ts).
 * - Only production builds submit. Development, INDEXNOW_DRY_RUN=1 or the
 *   `dryRun` option log what would be sent instead.
 * - URLs are normalized to the canonical origin, filtered to public marketing
 *   pages, deduplicated, and skipped when they were already submitted with the
 *   same last-modified value (or very recently, when none is known).
 */
import { getMetadataBaseUrl } from "@/lib/seo";

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX_URLS_PER_REQUEST = 10_000;

const KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;
const REQUEST_TIMEOUT_MS = 15_000;
/** Without a last-modified value, a repeat of the same URL inside this window is dropped. */
const RECENT_WINDOW_MS = 10 * 60 * 1000;
/** With one, the same URL + last-modified pair is dropped for this long. */
const SAME_VERSION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_REMEMBERED = 5_000;

/** Public, indexable pages (mirrors app/sitemap.ts and app/robots.ts). */
const PUBLIC_PATH_PATTERNS: RegExp[] = [
	/^\/home$/,
	/^\/about$/,
	/^\/blog$/,
	/^\/blog\/[^/]+$/,
	/^\/services$/,
	/^\/services\/[^/]+$/,
	/^\/services\/[^/]+\/[^/]+$/,
	/^\/locations\/addis-ababa$/,
	/^\/videos\/[^/]+$/,
	/^\/become-a-provider$/,
	/^\/legal\/(privacy|terms)$/,
];

export type IndexNowUrlInput =
	| string
	| {
			url: string;
			lastModified?: string | Date | null;
			/** Identifies this change; overrides lastModified for "unchanged" checks. */
			version?: string;
	  };

export type IndexNowMode = "live" | "dry-run" | "disabled";

export type IndexNowBatchResult = {
	count: number;
	status: number | null;
	ok: boolean;
	message: string;
};

export type IndexNowResult = {
	mode: IndexNowMode;
	/** URLs sent (or, in dry-run, that would have been sent). */
	submitted: string[];
	skipped: { url: string; reason: string }[];
	batches: IndexNowBatchResult[];
	ok: boolean;
};

export type IndexNowOptions = {
	/** Log instead of calling the API. */
	dryRun?: boolean;
	/** Submit even if the URL was sent recently with the same version. */
	force?: boolean;
	/** For tests: replaces global fetch. */
	fetchImpl?: typeof fetch;
	/** Short label for logs, e.g. "webhook blog_post UPDATE". */
	reason?: string;
};

const RESPONSE_MESSAGES: Record<number, string> = {
	200: "OK: URLs received",
	202: "Accepted: URLs received, key validation pending",
	400: "Bad request: invalid format",
	403: "Forbidden: key not valid (key file missing or does not contain the key)",
	422: "Unprocessable: URLs do not belong to the host or key does not match",
	429: "Too many requests: slow down submissions",
};

/** url -> { version, at } of the last accepted submission in this process. */
const recentlySubmitted = new Map<string, { version: string; at: number }>();

/** Valid IndexNow key from INDEXNOW_KEY, or null. */
export function getIndexNowKey(): string | null {
	const key = process.env.INDEXNOW_KEY?.trim();
	return key && KEY_PATTERN.test(key) ? key : null;
}

export function getIndexNowMode(options: Pick<IndexNowOptions, "dryRun"> = {}): IndexNowMode {
	if (!getIndexNowKey()) return "disabled";
	const vercelEnv = process.env.VERCEL_ENV;
	if (vercelEnv && vercelEnv !== "production") return "disabled";
	const dryRunEnv = (process.env.INDEXNOW_DRY_RUN ?? "").trim().toLowerCase();
	if (
		options.dryRun ||
		process.env.NODE_ENV !== "production" ||
		dryRunEnv === "1" ||
		dryRunEnv === "true"
	) {
		return "dry-run";
	}
	return "live";
}

export function isPublicIndexablePath(pathname: string): boolean {
	return PUBLIC_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

/** Canonical absolute URL for a public page, or a reason it is not one. */
export function normalizeIndexNowUrl(
	input: string,
): { url: string } | { error: string } {
	const base = getMetadataBaseUrl();
	let parsed: URL;
	try {
		parsed = new URL(input.trim(), base);
	} catch {
		return { error: "invalid URL" };
	}
	const host = parsed.hostname.replace(/^www\./, "");
	if (host !== base.hostname || !/^https?:$/.test(parsed.protocol)) {
		return { error: "not this site" };
	}
	if (parsed.search) return { error: "query strings are not canonical" };
	const pathname =
		parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, "") : parsed.pathname;
	if (!isPublicIndexablePath(pathname)) return { error: "not a public page" };
	return { url: `${base.origin}${pathname}` };
}

function versionOf(lastModified: string | Date | null | undefined): string {
	if (!lastModified) return "";
	const date = lastModified instanceof Date ? lastModified : new Date(lastModified);
	return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function wasRecentlySubmitted(url: string, version: string, now: number): boolean {
	const previous = recentlySubmitted.get(url);
	if (!previous) return false;
	if (version) {
		return previous.version === version && now - previous.at < SAME_VERSION_WINDOW_MS;
	}
	return now - previous.at < RECENT_WINDOW_MS;
}

function remember(url: string, version: string, now: number) {
	recentlySubmitted.delete(url);
	recentlySubmitted.set(url, { version, at: now });
	while (recentlySubmitted.size > MAX_REMEMBERED) {
		const oldest = recentlySubmitted.keys().next().value;
		if (oldest === undefined) break;
		recentlySubmitted.delete(oldest);
	}
}

/** For tests. */
export function resetIndexNowMemory() {
	recentlySubmitted.clear();
}

/**
 * Submit changed public URLs to IndexNow. Never throws: problems are logged
 * and reported in the result, so a failed ping cannot break the caller.
 */
export async function submitToIndexNow(
	inputs: IndexNowUrlInput[],
	options: IndexNowOptions = {},
): Promise<IndexNowResult> {
	const mode = getIndexNowMode(options);
	const label = options.reason ? ` (${options.reason})` : "";
	const result: IndexNowResult = { mode, submitted: [], skipped: [], batches: [], ok: true };

	const now = Date.now();
	const queued = new Map<string, string>();
	for (const input of inputs) {
		const raw = typeof input === "string" ? input : input.url;
		const version =
			typeof input === "string" ? "" : input.version || versionOf(input.lastModified);
		const normalized = normalizeIndexNowUrl(raw);
		if ("error" in normalized) {
			result.skipped.push({ url: raw, reason: normalized.error });
			continue;
		}
		const { url } = normalized;
		if (queued.has(url)) {
			result.skipped.push({ url, reason: "duplicate" });
			continue;
		}
		if (!options.force && wasRecentlySubmitted(url, version, now)) {
			result.skipped.push({ url, reason: "unchanged since last submission" });
			continue;
		}
		queued.set(url, version);
	}

	const urls = [...queued.keys()];
	if (!urls.length) return result;

	const key = getIndexNowKey();
	if (mode === "disabled" || !key) {
		console.info(`[indexnow] disabled, not submitting ${urls.length} URL(s)${label}`);
		for (const url of urls) result.skipped.push({ url, reason: "IndexNow disabled" });
		return result;
	}

	const base = getMetadataBaseUrl();
	const keyLocation = `${base.origin}/${key}.txt`;
	const doFetch = options.fetchImpl ?? fetch;

	for (let i = 0; i < urls.length; i += INDEXNOW_MAX_URLS_PER_REQUEST) {
		const batch = urls.slice(i, i + INDEXNOW_MAX_URLS_PER_REQUEST);
		if (mode === "dry-run") {
			console.info(
				`[indexnow] dry run${label}: would submit ${batch.length} URL(s)`,
				batch.slice(0, 20),
			);
			result.batches.push({ count: batch.length, status: null, ok: true, message: "dry run" });
			result.submitted.push(...batch);
			for (const url of batch) remember(url, queued.get(url) ?? "", now);
			continue;
		}

		try {
			const response = await doFetch(INDEXNOW_ENDPOINT, {
				method: "POST",
				headers: { "Content-Type": "application/json; charset=utf-8" },
				body: JSON.stringify({ host: base.hostname, key, keyLocation, urlList: batch }),
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});
			const ok = response.status === 200 || response.status === 202;
			const message =
				RESPONSE_MESSAGES[response.status] ?? `Unexpected status ${response.status}`;
			result.batches.push({ count: batch.length, status: response.status, ok, message });
			if (ok) {
				console.info(`[indexnow] ${response.status} ${message}${label}: ${batch.length} URL(s)`);
				result.submitted.push(...batch);
				for (const url of batch) remember(url, queued.get(url) ?? "", now);
			} else {
				const detail = await response.text().catch(() => "");
				console.warn(
					`[indexnow] ${response.status} ${message}${label}: ${batch.length} URL(s) not accepted`,
					detail.slice(0, 300),
				);
				result.ok = false;
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(`[indexnow] request failed${label}: ${message}`);
			result.batches.push({ count: batch.length, status: null, ok: false, message });
			result.ok = false;
		}
	}

	return result;
}
