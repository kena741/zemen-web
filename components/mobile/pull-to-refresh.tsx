"use client";

import { ArrowDownIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

const THRESHOLD = 72;
const MAX_PULL = 110;

/**
 * Pull-to-refresh for touch screens, only when the page is scrolled to the
 * top. Uses passive listeners except while actually pulling, so normal
 * scrolling is untouched. `onRefresh` should resolve when data is back.
 */
export function PullToRefresh({
	onRefresh,
	children,
	label = "Refreshing",
	disabled = false,
}: {
	onRefresh: () => Promise<unknown> | void;
	children: ReactNode;
	label?: string;
	disabled?: boolean;
}) {
	const [pull, setPull] = useState(0);
	const [refreshing, setRefreshing] = useState(false);
	const [dragging, setDragging] = useState(false);
	const start = useRef<{ x: number; y: number } | null>(null);
	const pulling = useRef(false);
	const armed = useRef(false);
	const refreshRef = useRef(onRefresh);
	useEffect(() => {
		refreshRef.current = onRefresh;
	}, [onRefresh]);

	useEffect(() => {
		if (disabled || !("ontouchstart" in window)) return;

		const onStart = (event: TouchEvent) => {
			if (window.scrollY > 0 || event.touches.length !== 1 || document.documentElement.style.overflow === "hidden") {
				start.current = null;
				return;
			}
			start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
			pulling.current = false;
		};
		const onMove = (event: TouchEvent) => {
			const origin = start.current;
			if (!origin) return;
			const dy = event.touches[0].clientY - origin.y;
			const dx = Math.abs(event.touches[0].clientX - origin.x);
			if (!pulling.current) {
				if (dy < 8 || dx > dy || window.scrollY > 0) {
					if (dy < 0 || dx > dy) start.current = null;
					return;
				}
				pulling.current = true;
				setDragging(true);
			}
			event.preventDefault();
			const distance = Math.min(MAX_PULL, dy * 0.5);
			if (distance >= THRESHOLD && !armed.current) {
				armed.current = true;
				haptic("light");
			} else if (distance < THRESHOLD) {
				armed.current = false;
			}
			setPull(distance);
		};
		const onEnd = async () => {
			if (!pulling.current) {
				start.current = null;
				return;
			}
			pulling.current = false;
			setDragging(false);
			start.current = null;
			const shouldRefresh = armed.current;
			armed.current = false;
			if (!shouldRefresh) {
				setPull(0);
				return;
			}
			setRefreshing(true);
			setPull(THRESHOLD * 0.7);
			try {
				await refreshRef.current();
			} finally {
				setRefreshing(false);
				setPull(0);
			}
		};

		window.addEventListener("touchstart", onStart, { passive: true });
		window.addEventListener("touchmove", onMove, { passive: false });
		window.addEventListener("touchend", onEnd);
		window.addEventListener("touchcancel", onEnd);
		return () => {
			window.removeEventListener("touchstart", onStart);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
			window.removeEventListener("touchcancel", onEnd);
		};
	}, [disabled]);

	const progress = Math.min(1, pull / THRESHOLD);

	return (
		<div className="relative">
			<div
				aria-hidden={!refreshing}
				role="status"
				className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
				style={{ transform: `translateY(${pull - 40}px)`, opacity: pull > 4 || refreshing ? 1 : 0 }}
			>
				<span className="flex size-9 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/5">
					{refreshing ? (
						<span className="service-spinner" />
					) : (
						<ArrowDownIcon
							className="size-4 text-primary transition-transform"
							style={{ transform: `rotate(${progress >= 1 ? 180 : 0}deg)` }}
						/>
					)}
					<span className="sr-only">{refreshing ? label : ""}</span>
				</span>
			</div>
			<div
				className={cn(!dragging && "transition-transform duration-[var(--dur-base)]")}
				style={{ transform: pull ? `translateY(${pull}px)` : undefined }}
			>
				{children}
			</div>
		</div>
	);
}
