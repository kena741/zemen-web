"use client";

import { useEffect, useId, useRef } from "react";

/**
 * Shared behavior for sheets and full-screen overlays while `open`:
 * - the browser / Android back button closes the overlay instead of leaving
 *   the page (a history entry without a URL; Next.js keeps its router state);
 * - Escape closes it;
 * - the page behind stops scrolling;
 * - focus moves into the overlay and returns to the opener afterwards.
 */
let openCount = 0;

export function useOverlay({
	open,
	onClose,
	panelRef,
}: {
	open: boolean;
	onClose: () => void;
	panelRef: React.RefObject<HTMLElement | null>;
}) {
	const id = useId();
	const closeRef = useRef(onClose);
	useEffect(() => {
		closeRef.current = onClose;
	}, [onClose]);

	useEffect(() => {
		if (!open) return;
		const opener = document.activeElement as HTMLElement | null;
		const marker = `overlay:${id}`;
		let poppedByUs = false;

		window.history.pushState({ zemenOverlay: marker }, "");
		const onPop = () => {
			if ((window.history.state as { zemenOverlay?: string } | null)?.zemenOverlay === marker) return;
			poppedByUs = true;
			closeRef.current();
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				closeRef.current();
			}
		};
		window.addEventListener("popstate", onPop);
		document.addEventListener("keydown", onKey);

		openCount += 1;
		const root = document.documentElement;
		const previousOverflow = root.style.overflow;
		root.style.overflow = "hidden";

		const focusTimer = window.setTimeout(() => {
			const panel = panelRef.current;
			if (!panel) return;
			const target = panel.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
			target.focus({ preventScroll: true });
		}, 30);

		return () => {
			window.clearTimeout(focusTimer);
			window.removeEventListener("popstate", onPop);
			document.removeEventListener("keydown", onKey);
			openCount -= 1;
			if (openCount <= 0) {
				openCount = 0;
				root.style.overflow = previousOverflow;
			}
			// Closed from the UI: drop the history entry we added.
			if (!poppedByUs && (window.history.state as { zemenOverlay?: string } | null)?.zemenOverlay === marker) {
				window.history.back();
			}
			opener?.focus?.({ preventScroll: true });
		};
	}, [open, id, panelRef]);
}

/**
 * Run `fn` once an overlay that is closing has removed its history entry.
 * Use it for "close the sheet, then navigate": navigating first would be
 * undone by the overlay's own history.back().
 */
export function runAfterOverlayClose(fn: () => void) {
	let done = false;
	const run = () => {
		if (done) return;
		done = true;
		window.removeEventListener("popstate", run);
		fn();
	};
	window.addEventListener("popstate", run);
	window.setTimeout(run, 350);
}
