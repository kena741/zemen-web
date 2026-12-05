"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { noteAppNavigation } from "@/lib/app-history";

/**
 * Remembers the scroll position of every app screen (path + query) for this
 * tab session. Tab-bar taps call `markTabRestore()` before navigating, so
 * switching back to a tab lands where the user left it, like a native tab
 * bar. Tab links pass `scroll={false}`, so this component owns their scroll
 * (saved position, or the top on a first visit). Browser back/forward is left
 * to Next.js, which restores on its own.
 */
const KEY_PREFIX = "zemen.scroll:";
const RESTORE_FLAG = "zemen.scroll-restore";

function storageKey(path: string) {
	return `${KEY_PREFIX}${path}`;
}

export function markTabRestore(target: string) {
	try {
		// Read the position now: once the URL changes, a clamped scroll could overwrite it.
		const y = readSavedScroll(target) ?? 0;
		sessionStorage.setItem(RESTORE_FLAG, JSON.stringify({ target, y }));
	} catch {
		// Private mode: no memory, plain navigation.
	}
}

export function readSavedScroll(path: string): number | null {
	try {
		const raw = sessionStorage.getItem(storageKey(path));
		return raw == null ? null : Number(raw) || 0;
	} catch {
		return null;
	}
}

function ScrollMemoryInner() {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const query = searchParams.toString();
	const current = query ? `${pathname}?${query}` : pathname;

	// Save continuously (throttled to one write per frame).
	useEffect(() => {
		let frame = 0;
		const onScroll = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				try {
					// The URL is already updated when a navigation scrolls, so key by it.
					const path = window.location.pathname + window.location.search;
					sessionStorage.setItem(storageKey(path), String(Math.round(window.scrollY)));
				} catch {
					// ignore
				}
			});
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", onScroll);
			if (frame) cancelAnimationFrame(frame);
		};
	}, []);

	useEffect(() => {
		noteAppNavigation();
	}, [current]);

	useEffect(() => {
		let pending: { target: string; y: number } | null = null;
		try {
			const raw = sessionStorage.getItem(RESTORE_FLAG);
			if (raw) {
				sessionStorage.removeItem(RESTORE_FLAG);
				pending = JSON.parse(raw) as { target: string; y: number };
			}
		} catch {
			return;
		}
		if (!pending || pending.target !== current) return;
		const saved = Number(pending.y) || 0;
		// Cached screens render at once; give lazily sized content a moment too.
		const attempts = [0, 120, 360];
		const timers = attempts.map((delay) =>
			window.setTimeout(() => {
				if (Math.abs(window.scrollY - saved) > 4) {
					window.scrollTo({ top: saved, behavior: "instant" as ScrollBehavior });
				}
			}, delay),
		);
		return () => timers.forEach((timer) => window.clearTimeout(timer));
	}, [current]);

	return null;
}

export function ScrollMemory() {
	return (
		<Suspense fallback={null}>
			<ScrollMemoryInner />
		</Suspense>
	);
}
