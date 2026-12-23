"use client";

/**
 * Whether this tab has navigated inside the app since it loaded. A back button
 * on a deep-linked screen (opened from search, a share or a notification) has
 * nothing to go back to, so it should go to a sensible parent instead.
 */
let navigations = 0;

export function noteAppNavigation() {
	navigations += 1;
}

export function hasInAppHistory() {
	// The first render counts as one; anything after is an in-app navigation.
	return navigations > 1;
}
