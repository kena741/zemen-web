"use client";

import { useRouter } from "next/navigation";
import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

import { hasInAppHistory } from "@/lib/app-history";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Compact native-style header for phone screens: back button, title and up to
 * a couple of actions. Sticky under the status bar (safe area aware). Hidden
 * on desktop unless `desktop` is set, so desktop layouts stay as they are.
 */
export function AppTopBar({
	title,
	subtitle,
	backHref,
	onBack,
	actions,
	className,
	desktop = false,
	transparent = false,
}: {
	title?: ReactNode;
	subtitle?: ReactNode;
	/** Where back goes when there is no in-app history (deep links). Omit for no back button. */
	backHref?: string;
	onBack?: () => void;
	actions?: ReactNode;
	className?: string;
	desktop?: boolean;
	transparent?: boolean;
}) {
	const router = useRouter();
	const { t } = useLocale();
	const showBack = Boolean(backHref || onBack);

	function goBack() {
		if (onBack) return onBack();
		if (hasInAppHistory()) router.back();
		else router.replace(backHref ?? "/");
	}

	return (
		<header
			className={cn(
				"sticky top-0 z-[var(--z-header)] w-full",
				transparent
					? "bg-transparent"
					: "border-b border-black/[0.05] bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85",
				!desktop && "md:hidden",
				className,
			)}
			style={{ paddingTop: "var(--safe-top)" }}
		>
			<div className="flex h-[var(--app-header-h)] items-center gap-1 px-1.5">
				{showBack ? (
					<button
						type="button"
						onClick={goBack}
						aria-label={t("commonBack")}
						className="pressable touch-target inline-flex shrink-0 items-center justify-center rounded-full text-foreground hover:bg-black/5"
					>
						<ChevronLeftIcon className="size-6" strokeWidth={2.2} />
					</button>
				) : (
					<span className="w-2.5 shrink-0" />
				)}
				<div className="min-w-0 flex-1">
					{title ? (
						<h1 className="truncate text-[17px] leading-tight font-semibold tracking-tight">{title}</h1>
					) : null}
					{subtitle ? (
						<p className="truncate text-xs text-muted-foreground">{subtitle}</p>
					) : null}
				</div>
				{actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
			</div>
		</header>
	);
}

/** Round 44×44 icon button for top bars. */
export function TopBarIconButton({
	label,
	children,
	onClick,
	className,
}: {
	label: string;
	children: ReactNode;
	onClick?: () => void;
	className?: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={label}
			className={cn(
				"pressable touch-target relative inline-flex items-center justify-center rounded-full text-foreground hover:bg-black/5",
				className,
			)}
		>
			{children}
		</button>
	);
}
