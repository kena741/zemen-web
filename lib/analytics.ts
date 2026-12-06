/** GA4 measurement ID; tracking stays off until it is set. */
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";

type GtagParams = Record<string, string | number | boolean | undefined>;

declare global {
	interface Window {
		gtag?: {
			(command: "event" | "config" | "js", target: string | Date, params?: GtagParams): void;
			(command: "set", params: Record<string, unknown>): void;
		};
	}
}

/** Sends a GA4 event; a no-op on the server or when GA isn't configured. */
export function trackEvent(name: string, params: GtagParams = {}) {
	if (typeof window === "undefined" || !window.gtag) return;
	window.gtag("event", name, params);
}

/**
 * Ties later GA4 hits to the signed-in account (GA4 User-ID), so one person
 * is counted once across the website and the mobile app, which sends the same
 * Supabase user id. Pass `null` on sign-out. The id is an opaque UUID, never
 * an email or phone number.
 */
export function setAnalyticsUser(userId: string | null, role?: "customer" | "provider") {
	if (typeof window === "undefined" || !GA_MEASUREMENT_ID) return;
	const call = ++analyticsUserCall;
	const apply = (attempt: number) => {
		// A newer sign-in/sign-out superseded this one.
		if (call !== analyticsUserCall) return;
		if (!window.gtag) {
			// gtag.js loads after hydration; the session can be restored first.
			if (attempt < 20) window.setTimeout(() => apply(attempt + 1), 500);
			return;
		}
		window.gtag("set", {
			user_id: userId,
			user_properties: { user_role: userId ? (role ?? null) : null },
		});
	};
	apply(0);
}

let analyticsUserCall = 0;

/* ---------------------------------------------------------------- Clarity */

/**
 * Microsoft Clarity project ID. Clarity loads only in production builds, only
 * when this is set, only on public marketing pages and only after consent.
 */
export const CLARITY_PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() || "";

export const CLARITY_ENABLED =
	process.env.NODE_ENV === "production" && /^[a-z0-9]+$/i.test(CLARITY_PROJECT_ID);

/** Custom Clarity events; names only, never personal data. */
export type ClarityEventName =
	| "service_category_clicked"
	| "service_details_viewed"
	| "app_store_clicked"
	| "play_store_clicked"
	| "telegram_clicked"
	| "contact_clicked"
	| "provider_registration_clicked";

type ClarityFn = ((command: string, ...args: unknown[]) => void) & { q?: unknown[][]; v?: string };

declare global {
	interface Window {
		clarity?: ClarityFn;
	}
}

/**
 * Public marketing routes where Clarity may record. Everything else (auth,
 * payments, the signed-in /provider and /service apps, the guest app at `/`,
 * maintenance pages) is excluded.
 */
const TRACKED_PATH = /^\/(home|about|become-a-provider|blog|services|locations|videos|legal)(\/|$)/;

export function isClarityTrackedPath(pathname: string | null | undefined): boolean {
	return Boolean(pathname && TRACKED_PATH.test(pathname));
}

/** True while Clarity is loaded and allowed to record the current page. */
let clarityActive = false;

export function setClarityActive(active: boolean) {
	clarityActive = active;
}

export function isClarityActive() {
	return clarityActive;
}

/** Calls window.clarity safely; never throws. */
export function callClarity(command: string, ...args: unknown[]) {
	try {
		if (typeof window !== "undefined" && typeof window.clarity === "function") {
			window.clarity(command, ...args);
		}
	} catch {
		// Analytics must never break the page.
	}
}

/**
 * Events sent before the Clarity tag has loaded wait here: Clarity drops
 * events queued ahead of its own `start` call, so they are replayed on load.
 */
let clarityLoaded = false;
const pendingEvents: ClarityEventName[] = [];

/** Called once the Clarity tag script has loaded; flushes waiting events. */
export function markClarityLoaded() {
	clarityLoaded = true;
	const events = pendingEvents.splice(0);
	if (clarityActive) for (const name of events) callClarity("event", name);
}

/** Sends a Clarity custom event; a no-op when Clarity isn't loaded or active. */
export function trackClarityEvent(name: ClarityEventName) {
	if (!clarityActive) return;
	if (!clarityLoaded) {
		if (pendingEvents.length < 20) pendingEvents.push(name);
		return;
	}
	callClarity("event", name);
}

/* --------------------------------------------------------- Analytics consent */

export type AnalyticsConsent = "granted" | "denied";

const CONSENT_KEY = "zemen.analytics-consent";
const CONSENT_EVENT = "zemen:analytics-consent";

/** Fallback when localStorage is blocked: the choice lasts for this visit. */
let memoryConsent: AnalyticsConsent | null = null;

export function readAnalyticsConsent(): AnalyticsConsent | null {
	try {
		const value = window.localStorage.getItem(CONSENT_KEY);
		return value === "granted" || value === "denied" ? value : memoryConsent;
	} catch {
		return memoryConsent;
	}
}

/** Saves the visitor's choice; `null` clears it so the banner asks again. */
export function setAnalyticsConsent(value: AnalyticsConsent | null) {
	memoryConsent = value;
	try {
		if (value) window.localStorage.setItem(CONSENT_KEY, value);
		else window.localStorage.removeItem(CONSENT_KEY);
	} catch {
		// Storage blocked: memoryConsent keeps the choice for this visit.
	}
	window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function subscribeAnalyticsConsent(onChange: () => void) {
	window.addEventListener(CONSENT_EVENT, onChange);
	window.addEventListener("storage", onChange);
	return () => {
		window.removeEventListener(CONSENT_EVENT, onChange);
		window.removeEventListener("storage", onChange);
	};
}
