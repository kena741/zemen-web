"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import {
	type AnalyticsConsent,
	type ClarityEventName,
	callClarity,
	CLARITY_ENABLED,
	CLARITY_PROJECT_ID,
	isClarityTrackedPath,
	markClarityLoaded,
	readAnalyticsConsent,
	setAnalyticsConsent,
	setClarityActive,
	subscribeAnalyticsConsent,
	trackClarityEvent,
} from "@/lib/analytics";

/** Consent is unknown until hydration: the server never renders the banner. */
const PENDING = "pending" as const;
const SERVICE_DETAIL_PATH = /^\/services\/[^/]+\/[^/]+\/?$/;
const SERVICE_CATEGORY_PATH = /^\/services\/[^/]+\/?$/;

/* Once per page load, across client navigations. */
let initialized = false;
let stopped = false;

function initClarity() {
	if (initialized) return;
	initialized = true;
	try {
		// The official Clarity snippet's queue stub; next/script adds the tag.
		window.clarity =
			window.clarity ||
			function () {
				// eslint-disable-next-line prefer-rest-params
				(window.clarity!.q = window.clarity!.q || []).push(arguments as unknown as unknown[]);
			};
	} catch {
		return;
	}
	callClarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
}

/** Starts, resumes or stops recording for the current route and consent. */
function syncClarity(active: boolean, consent: AnalyticsConsent | null | typeof PENDING) {
	setClarityActive(active);
	if (active) {
		if (!initialized) {
			initClarity();
		} else if (stopped) {
			callClarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
			callClarity("start");
		}
		stopped = false;
		return;
	}
	if (!initialized || stopped) return;
	if (consent !== "granted") {
		callClarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
	}
	callClarity("stop");
	stopped = true;
}

function onClarityLoad() {
	// The tag queues its own `start`; stop again if we left the page meanwhile.
	if (stopped) callClarity("stop");
	markClarityLoaded();
}

/** Maps a clicked link to a Clarity event, if it is one we track. */
function linkEvent(href: string): ClarityEventName | null {
	if (href.includes("apps.apple.com")) return "app_store_clicked";
	if (href.includes("play.google.com")) return "play_store_clicked";
	if (href.includes("t.me/")) return "telegram_clicked";
	if (href.startsWith("tel:") || href.startsWith("mailto:") || href.includes("wa.me/")) {
		return "contact_clicked";
	}
	if (!href.startsWith("/")) return null;
	const [path, query = ""] = href.split(/[?#]/, 2);
	if (path === "/become-a-provider" || (path === "/signup" && /(^|&)mode=provider(&|$)/.test(query))) {
		return "provider_registration_clicked";
	}
	if (SERVICE_CATEGORY_PATH.test(path)) return "service_category_clicked";
	return null;
}

function ConsentBanner() {
	return (
		<div
			role="region"
			aria-label="Analytics consent"
			className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 rounded-2xl bg-white p-4 md:bottom-3 text-sm text-[#0f1a0c] shadow-[0_14px_40px_rgba(23,67,9,0.18)] ring-1 ring-black/5 sm:right-auto sm:left-4 sm:max-w-sm"
		>
			<p className="leading-snug text-[#52634c]">
				We use Microsoft Clarity to see how visitors use this site (heatmaps and session recordings)
				so we can improve it. Form fields are hidden from recordings.{" "}
				<Link href="/legal/privacy" className="font-medium text-[#1f5a0b] underline underline-offset-2">
					Privacy policy
				</Link>
			</p>
			<div className="mt-3 flex justify-end gap-2">
				<button
					type="button"
					onClick={() => setAnalyticsConsent("denied")}
					className="h-9 rounded-full px-4 font-semibold text-[#1f5a0b] ring-1 ring-[#d7e3d2] transition hover:bg-[#f4f8f1]"
				>
					Decline
				</button>
				<button
					type="button"
					onClick={() => setAnalyticsConsent("granted")}
					className="h-9 rounded-full bg-[#1f5a0b] px-4 font-semibold text-white transition hover:bg-[#174509]"
				>
					Accept
				</button>
			</div>
		</div>
	);
}

function ClarityTracker() {
	const pathname = usePathname();
	const consent = useSyncExternalStore(
		subscribeAnalyticsConsent,
		readAnalyticsConsent,
		() => PENDING,
	);
	const tracked = isClarityTrackedPath(pathname);
	const active = tracked && consent === "granted";

	useEffect(() => {
		syncClarity(active, consent);
	}, [active, consent]);

	useEffect(() => {
		if (active && SERVICE_DETAIL_PATH.test(pathname)) trackClarityEvent("service_details_viewed");
	}, [active, pathname]);

	useEffect(() => {
		if (!active) return;
		function onClick(event: MouseEvent) {
			const link = (event.target as Element | null)?.closest?.("a[href]");
			if (!link) return;
			const name = linkEvent(link.getAttribute("href") ?? "");
			if (name) trackClarityEvent(name);
		}
		document.addEventListener("click", onClick, { capture: true });
		return () => document.removeEventListener("click", onClick, { capture: true });
	}, [active]);

	return (
		<>
			{active ? (
				<Script
					id="ms-clarity"
					src={`https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}`}
					strategy="lazyOnload"
					onLoad={onClarityLoad}
				/>
			) : null}
			{tracked && consent === null ? <ConsentBanner /> : null}
		</>
	);
}

/**
 * Microsoft Clarity (heatmaps and session recordings) for the public marketing
 * pages only, in production, once the visitor accepts the consent banner.
 */
export function Clarity() {
	if (!CLARITY_ENABLED) return null;
	return <ClarityTracker />;
}
