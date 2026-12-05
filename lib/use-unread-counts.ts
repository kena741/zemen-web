"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
	fetchUnreadChatCount,
	fetchUnreadCustomerNotificationCount,
} from "@/services/chat/chatApi";

/**
 * Unread messages / notifications for the signed-in customer, shared by the
 * bottom tab bar and the home header. One cheap head-count query each, deduped
 * across components, refreshed on focus and every minute while visible.
 */
type Counts = { messages: number; notifications: number };

const EMPTY: Counts = { messages: 0, notifications: 0 };
const REFRESH_MS = 60_000;

let counts: Counts = EMPTY;
let identity = "";
let inFlight: Promise<void> | null = null;
let lastFetched = 0;
const listeners = new Set<() => void>();

function emit() {
	for (const listener of listeners) listener();
}

async function load(userId: string, customerId: string) {
	const key = `${userId}:${customerId}`;
	if (inFlight && identity === key) return inFlight;
	identity = key;
	inFlight = (async () => {
		const [messages, notifications] = await Promise.all([
			fetchUnreadChatCount(userId),
			fetchUnreadCustomerNotificationCount(customerId),
		]);
		if (identity !== key) return;
		lastFetched = Date.now();
		if (messages !== counts.messages || notifications !== counts.notifications) {
			counts = { messages, notifications };
			emit();
		}
	})().finally(() => {
		inFlight = null;
	});
	return inFlight;
}

let refreshTarget: { userId: string; customerId: string } | null = null;

/** Call after marking messages or notifications as read. */
export function refreshUnreadCounts() {
	if (refreshTarget) void load(refreshTarget.userId, refreshTarget.customerId);
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useUnreadCounts(userId?: string | null, customerId?: string | null): Counts {
	const value = useSyncExternalStore(
		subscribe,
		() => counts,
		() => EMPTY,
	);

	useEffect(() => {
		if (!userId) {
			refreshTarget = null;
			if (counts !== EMPTY) {
				counts = EMPTY;
				emit();
			}
			return;
		}
		const target = { userId, customerId: customerId ?? "" };
		refreshTarget = target;
		if (Date.now() - lastFetched > 10_000 || identity !== `${userId}:${target.customerId}`) {
			void load(target.userId, target.customerId);
		}
		// Several components use this hook; only refetch when the shared data is stale.
		const refreshIfStale = (maxAge: number) => {
			if (document.visibilityState !== "visible") return;
			if (Date.now() - lastFetched < maxAge) return;
			void load(target.userId, target.customerId);
		};
		const onVisible = () => refreshIfStale(5_000);
		const timer = window.setInterval(() => refreshIfStale(REFRESH_MS - 5_000), REFRESH_MS);
		document.addEventListener("visibilitychange", onVisible);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener("visibilitychange", onVisible);
		};
	}, [userId, customerId]);

	return userId ? value : EMPTY;
}
