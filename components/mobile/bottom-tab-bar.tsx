"use client";

import Link from "next/link";

import { markTabRestore } from "@/components/mobile/scroll-memory";
import { useLocale } from "@/lib/i18n";
import type { ServiceTabItem, ServiceTabKey } from "@/lib/i18n/nav";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

export function isServiceTabActive(pathname: string | null, item: ServiceTabItem): boolean {
	if (!pathname) return false;
	// Every customer page sits under the home path, so home needs an exact match.
	if (item.key === "home") return pathname === item.href || item.match.includes(pathname);
	return (
		pathname === item.href ||
		pathname.startsWith(`${item.href}/`) ||
		item.match.some((path) => pathname === path || pathname.startsWith(`${path}/`))
	);
}

function Badge({ count, label }: { count: number; label: string }) {
	if (count <= 0) return null;
	return (
		<span
			className="absolute -top-1 left-[calc(50%+6px)] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d93025] px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-white"
			aria-label={label}
		>
			{count > 99 ? "99+" : count}
		</span>
	);
}

/**
 * Fixed bottom tab bar for phones. Re-tapping the active tab scrolls to the
 * top; switching tabs returns to where that tab was left.
 */
export function BottomTabBar({
	items,
	pathname,
	hrefFor,
	badges,
}: {
	items: ServiceTabItem[];
	pathname: string | null;
	hrefFor: (item: ServiceTabItem) => string;
	badges?: Partial<Record<ServiceTabKey, number>>;
}) {
	const { t } = useLocale();

	return (
		<nav
			aria-label={t("navTabsLabel")}
			className="fixed inset-x-0 bottom-0 z-[var(--z-nav)] border-t border-black/[0.06] bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/85 md:hidden"
			style={{
				paddingBottom: "var(--safe-bottom)",
				paddingLeft: "var(--safe-left)",
				paddingRight: "var(--safe-right)",
			}}
		>
			<ul className="flex h-[var(--app-nav-h)] items-stretch">
				{items.map((item) => {
					const active = isServiceTabActive(pathname, item);
					const Icon = item.icon;
					const href = hrefFor(item);
					const count = badges?.[item.key] ?? 0;
					return (
						<li key={item.key} className="flex-1">
							<Link
								href={href}
								scroll={false}
								prefetch
								aria-current={active ? "page" : undefined}
								onClick={(event) => {
									haptic("selection");
									if (active && pathname === item.href) {
										event.preventDefault();
										window.scrollTo({ top: 0, behavior: "smooth" });
										return;
									}
									markTabRestore(href);
								}}
								className="pressable flex h-full flex-col items-center justify-center gap-0.5 outline-none focus-visible:bg-primary/5"
							>
								<span className="relative flex h-7 w-14 items-center justify-center">
									<span
										aria-hidden
										className={cn(
											"absolute inset-0 rounded-full bg-primary/10 transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)]",
											active ? "scale-100 opacity-100" : "scale-75 opacity-0",
										)}
									/>
									<Icon
										aria-hidden
										className={cn(
											"relative size-[22px] transition-colors duration-[var(--dur-fast)]",
											active ? "text-primary" : "text-[#7a8577]",
										)}
										strokeWidth={active ? 2.2 : 1.8}
									/>
									<Badge count={count} label={t("unreadBadge", { count })} />
								</span>
								<span
									className={cn(
										"text-[11px] leading-tight transition-colors duration-[var(--dur-fast)]",
										active ? "font-semibold text-primary" : "font-medium text-[#6b7668]",
									)}
								>
									{item.label}
								</span>
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
