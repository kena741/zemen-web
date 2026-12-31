"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** Shimmer block; size it with classes so it matches the real content. */
export function Skeleton({ className }: { className?: string }) {
	return <span aria-hidden className={cn("app-skeleton block rounded-lg", className)} />;
}

/** Placeholder for a compact service card (same footprint as ServiceCard compact). */
export function ServiceCardSkeleton({ className }: { className?: string }) {
	return (
		<div className={cn("overflow-hidden rounded-xl bg-white ring-1 ring-black/5", className)} aria-hidden>
			<Skeleton className="aspect-[4/3] w-full rounded-none" />
			<div className="space-y-2 p-3">
				<Skeleton className="h-3.5 w-4/5" />
				<Skeleton className="h-3 w-1/2" />
				<Skeleton className="h-4 w-1/3" />
			</div>
		</div>
	);
}

export function ServiceGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
	return (
		<div
			role="status"
			aria-label="Loading"
			className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)}
		>
			{Array.from({ length: count }, (_, i) => (
				<ServiceCardSkeleton key={i} />
			))}
		</div>
	);
}

/** iOS-style segmented control (radio group semantics). */
export function SegmentedControl<T extends string>({
	value,
	onChange,
	options,
	label,
	className,
	variant = "default",
}: {
	value: T;
	onChange: (value: T) => void;
	options: { value: T; label: string }[];
	label: string;
	className?: string;
	variant?: "default" | "primary";
}) {
	const index = Math.max(
		0,
		options.findIndex((option) => option.value === value),
	);
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className={cn(
				"relative grid rounded-xl bg-black/[0.05] p-1",
				variant === "primary" && "rounded-full",
				className,
			)}
			style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
		>
			<span
				aria-hidden
				className={cn(
					"absolute top-1 bottom-1 left-1 transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)]",
					variant === "primary"
						? "rounded-full bg-primary"
						: "rounded-[10px] bg-white shadow-sm",
				)}
				style={{
					width: `calc((100% - 0.5rem) / ${options.length})`,
					transform: `translateX(${index * 100}%)`,
				}}
			/>
			{options.map((option) => {
				const selected = option.value === value;
				return (
					<button
						key={option.value}
						type="button"
						role="radio"
						aria-checked={selected}
						onClick={() => {
							if (!selected) haptic("selection");
							onChange(option.value);
						}}
						className={cn(
							"relative z-10 px-2 font-medium transition-colors",
							variant === "primary"
								? "min-h-8 rounded-full px-1.5 text-[12px]"
								: "min-h-9 rounded-[10px] text-[13px]",
							selected
								? variant === "primary"
									? "text-primary-foreground"
									: "text-foreground"
								: "text-muted-foreground",
						)}
					>
						{option.label}
					</button>
				);
			})}
		</div>
	);
}

/** Expandable section with a smooth height transition (no JS measuring). */
export function Expandable({
	title,
	children,
	defaultOpen = false,
	className,
}: {
	title: ReactNode;
	children: ReactNode;
	defaultOpen?: boolean;
	className?: string;
}) {
	const [open, setOpen] = useState(defaultOpen);
	const id = useId();
	return (
		<div className={cn("border-b border-black/[0.06] last:border-b-0", className)}>
			<button
				type="button"
				aria-expanded={open}
				aria-controls={id}
				onClick={() => setOpen((value) => !value)}
				className="flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium"
			>
				<span>{title}</span>
				<ChevronDownIcon
					aria-hidden
					className={cn(
						"size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--dur-base)]",
						open && "rotate-180",
					)}
				/>
			</button>
			<div
				id={id}
				className="grid transition-[grid-template-rows] duration-[var(--dur-base)] ease-[var(--ease-out)]"
				style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
			>
				<div className="overflow-hidden" inert={!open}>
					<div className="pb-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
				</div>
			</div>
		</div>
	);
}

/** Horizontally swipeable row with scroll snapping and edge padding. */
export function SwipeRow({
	children,
	className,
	label,
}: {
	children: ReactNode;
	className?: string;
	label?: string;
}) {
	return (
		<div
			role={label ? "region" : undefined}
			aria-label={label}
			className={cn(
				"-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 scrollbar-none md:-mx-6 md:scroll-px-6 md:px-6",
				className,
			)}
		>
			{children}
		</div>
	);
}

/** Section heading row with an optional "See all" action. */
export function SectionHeader({
	title,
	action,
	className,
}: {
	title: ReactNode;
	action?: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("mb-2.5 flex min-h-9 items-center justify-between gap-3", className)}>
			<h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
			{action}
		</div>
	);
}
