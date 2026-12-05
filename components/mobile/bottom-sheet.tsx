"use client";

import { XIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { runAfterOverlayClose, useOverlay } from "@/components/mobile/use-overlay";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Draggable bottom sheet. Drag the handle/header down (or flick) to dismiss;
 * tap the backdrop, press Escape or the back button to close. On desktop it
 * shows as a centered dialog. Content scrolls inside the sheet; `footer`
 * stays pinned above the home indicator.
 */
export function BottomSheet({
	open,
	onClose,
	title,
	description,
	children,
	footer,
	className,
	dismissible = true,
}: {
	open: boolean;
	onClose: () => void;
	title?: ReactNode;
	description?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
	dismissible?: boolean;
}) {
	if (typeof document === "undefined" || !open) return null;
	return createPortal(
		<SheetPanel
			onClose={dismissible ? onClose : () => {}}
			title={title}
			description={description}
			footer={footer}
			className={className}
			dismissible={dismissible}
		>
			{children}
		</SheetPanel>,
		document.body,
	);
}

function SheetPanel({
	onClose,
	title,
	description,
	children,
	footer,
	className,
	dismissible,
}: {
	onClose: () => void;
	title?: ReactNode;
	description?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
	dismissible: boolean;
}) {
	const { t } = useLocale();
	const panelRef = useRef<HTMLDivElement>(null);
	const [dragY, setDragY] = useState(0);
	const [dragging, setDragging] = useState(false);
	const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null);

	useOverlay({ open: true, onClose, panelRef });

	function onPointerDown(event: React.PointerEvent) {
		if (!dismissible || event.button !== 0) return;
		drag.current = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 };
		setDragging(true);
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function onPointerMove(event: React.PointerEvent) {
		const state = drag.current;
		if (!state) return;
		const dt = Math.max(1, event.timeStamp - state.lastT);
		state.velocity = (event.clientY - state.lastY) / dt;
		state.lastY = event.clientY;
		state.lastT = event.timeStamp;
		const delta = event.clientY - state.startY;
		// Resist upward drags; follow downward ones.
		setDragY(delta > 0 ? delta : delta / 6);
	}

	function onPointerUp() {
		const state = drag.current;
		drag.current = null;
		setDragging(false);
		if (!state) return;
		const height = panelRef.current?.offsetHeight ?? 400;
		const distance = state.lastY - state.startY;
		if (distance > Math.min(140, height * 0.3) || state.velocity > 0.6) {
			onClose();
			return;
		}
		setDragY(0);
	}

	const dragHandlers = dismissible
		? {
				onPointerDown,
				onPointerMove,
				onPointerUp,
				onPointerCancel: onPointerUp,
			}
		: {};

	return (
		<div className="fixed inset-0 z-[var(--z-sheet)] flex items-end justify-center md:items-center md:p-6">
			<div
				aria-hidden
				onClick={onClose}
				className="absolute inset-0 bg-black/40 animate-[app-fade-in_var(--dur-base)_ease-out]"
				style={{ opacity: dragY > 0 ? Math.max(0.2, 1 - dragY / 500) : undefined }}
			/>
			<div
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-label={typeof title === "string" ? title : undefined}
				tabIndex={-1}
				className={cn(
					"relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-white shadow-2xl outline-none md:max-w-lg md:rounded-2xl",
					"animate-[app-sheet-in_var(--dur-slow)_var(--ease-sheet)] md:animate-[app-fade-in_var(--dur-base)_ease-out]",
					className,
				)}
				style={{
					transform: dragY ? `translateY(${dragY}px)` : undefined,
					transition: dragging ? "none" : "transform var(--dur-base) var(--ease-sheet)",
				}}
			>
				<div className="shrink-0 touch-none select-none" {...dragHandlers}>
					<div className="flex justify-center pt-2 pb-1 md:hidden">
						<span className="h-1.5 w-10 rounded-full bg-black/15" aria-hidden />
					</div>
					{title || description ? (
						<div className="flex items-start gap-2 px-5 pt-2 pb-3">
							<div className="min-w-0 flex-1">
								{title ? <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2> : null}
								{description ? (
									<p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
								) : null}
							</div>
							{dismissible ? (
								<button
									type="button"
									onClick={onClose}
									onPointerDown={(event) => event.stopPropagation()}
									aria-label={t("commonClose")}
									className="pressable touch-target -mt-2 -mr-2 inline-flex items-center justify-center rounded-full text-muted-foreground hover:bg-black/5"
								>
									<XIcon className="size-5" />
								</button>
							) : null}
						</div>
					) : null}
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
				{footer ? (
					<div
						className="shrink-0 border-t border-black/[0.06] bg-white px-5 pt-3"
						style={{ paddingBottom: "max(0.75rem, var(--safe-bottom))" }}
					>
						{footer}
					</div>
				) : (
					<div className="shrink-0" style={{ height: "var(--safe-bottom)" }} />
				)}
			</div>
		</div>
	);
}

/** Native-style action sheet: a list of actions plus Cancel. */
export function ActionSheet({
	open,
	onClose,
	title,
	actions,
}: {
	open: boolean;
	onClose: () => void;
	title?: ReactNode;
	actions: { label: string; onSelect: () => void; destructive?: boolean; icon?: ReactNode }[];
}) {
	const { t } = useLocale();
	return (
		<BottomSheet
			open={open}
			onClose={onClose}
			title={title}
			footer={
				<button
					type="button"
					onClick={onClose}
					className="pressable h-[var(--control-h-lg)] w-full rounded-xl bg-muted text-sm font-semibold"
				>
					{t("commonCancel")}
				</button>
			}
		>
			<ul className="-mx-2">
				{actions.map((action) => (
					<li key={action.label}>
						<button
							type="button"
							onClick={() => {
								onClose();
								runAfterOverlayClose(action.onSelect);
							}}
							className={cn(
								"flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-muted active:bg-muted",
								action.destructive && "text-destructive",
							)}
						>
							{action.icon}
							{action.label}
						</button>
					</li>
				))}
			</ul>
		</BottomSheet>
	);
}
