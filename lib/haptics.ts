/**
 * Optional haptic feedback. Uses the Vibration API where it exists (Android
 * Chrome / Samsung Internet); iOS Safari has none, so this is a no-op there.
 * Respects reduced-motion and never throws.
 */
const PATTERNS = {
	selection: 8,
	light: 12,
	success: [12, 60, 18],
	warning: [20, 80, 20],
} as const;

export type HapticKind = keyof typeof PATTERNS;

export function haptic(kind: HapticKind = "light") {
	if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
	try {
		if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
		navigator.vibrate(PATTERNS[kind] as number | number[]);
	} catch {
		// Some browsers throw without a user gesture; feedback is optional.
	}
}
