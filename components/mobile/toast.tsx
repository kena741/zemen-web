"use client";

import { CheckCircle2Icon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

/**
 * Minimal toast queue: `toast("Saved")` from anywhere on the client.
 * One `<Toaster />` is mounted by AppProviders. Announced to screen readers.
 */
type Tone = "default" | "success" | "error";
type ToastItem = {
	id: number;
	message: string;
	tone: Tone;
	action?: { label: string; onClick: () => void };
	duration: number;
};

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
	for (const listener of listeners) listener();
}

export function toast(
	message: string,
	options: { tone?: Tone; action?: ToastItem["action"]; duration?: number } = {},
) {
	const item: ToastItem = {
		id: nextId++,
		message,
		tone: options.tone ?? "default",
		action: options.action,
		duration: options.duration ?? (options.action ? 8000 : 3500),
	};
	items = [...items.slice(-2), item];
	emit();
	return item.id;
}

export function dismissToast(id: number) {
	items = items.filter((item) => item.id !== id);
	emit();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

const EMPTY: ToastItem[] = [];
const noopSubscribe = () => () => {};

export function Toaster() {
	const list = useSyncExternalStore(subscribe, () => items, () => EMPTY);
	const mounted = useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	);
	if (!mounted) return null;
	return createPortal(
		<div
			aria-live="polite"
			role="status"
			className="pointer-events-none fixed inset-x-0 z-[var(--z-toast)] flex flex-col items-center gap-2 px-4"
			style={{ bottom: "calc(var(--app-nav-h) + var(--safe-bottom) + 0.75rem)" }}
		>
			{list.map((item) => (
				<ToastCard key={item.id} item={item} />
			))}
		</div>,
		document.body,
	);
}

function ToastCard({ item }: { item: ToastItem }) {
	useEffect(() => {
		const timer = window.setTimeout(() => dismissToast(item.id), item.duration);
		return () => window.clearTimeout(timer);
	}, [item.id, item.duration]);

	const Icon = item.tone === "success" ? CheckCircle2Icon : item.tone === "error" ? TriangleAlertIcon : InfoIcon;
	return (
		<div
			className={cn(
				"pointer-events-auto flex w-full max-w-sm animate-[app-toast-in_var(--dur-base)_var(--ease-out)] items-center gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-lg",
				item.tone === "error" ? "bg-[#7f1d1d]" : "bg-[#1b2a17]",
			)}
		>
			<Icon
				aria-hidden
				className={cn("size-5 shrink-0", item.tone === "success" ? "text-[#9be07c]" : "text-white/80")}
			/>
			<p className="min-w-0 flex-1 leading-snug">{item.message}</p>
			{item.action ? (
				<button
					type="button"
					onClick={() => {
						dismissToast(item.id);
						item.action?.onClick();
					}}
					className="pressable -my-1 min-h-9 shrink-0 rounded-lg px-2 text-sm font-semibold text-[#9be07c]"
				>
					{item.action.label}
				</button>
			) : null}
		</div>
	);
}
