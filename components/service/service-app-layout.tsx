"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import appIcon from "@/assets/images/app_icon.png";
import { BottomTabBar, isServiceTabActive } from "@/components/mobile/bottom-tab-bar";
import { ScrollMemory } from "@/components/mobile/scroll-memory";
import { ServiceLoading } from "@/components/service/service-loading";
import { BRAND_NAME } from "@/lib/brand";
import {
	isGuestAllowedPath,
	isGuestBrowse,
	loginPathForGuest,
} from "@/lib/guest";
import { useLocale } from "@/lib/i18n";
import { useServiceTabNavItems, type ServiceTabItem } from "@/lib/i18n/nav";
import { useUnreadCounts } from "@/lib/use-unread-counts";
import { cn } from "@/lib/utils";
import { selectAuthSessionPending } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import { useAuth } from "@/store/useAuth";

/**
 * The tab bar shows on top-level screens only. Focused screens (service
 * details with a booking bar, checkout, a conversation, forms) hide it.
 */
function showBottomNav(pathname: string | null, tabs: ServiceTabItem[]) {
	if (!pathname) return false;
	return tabs.some(
		(tab) => pathname === tab.href || tab.match.includes(pathname),
	);
}

/** Guests are sent to sign in for tabs that need an account. */
const GUEST_LOGIN_TABS = new Set(["bookings", "messages"]);

export function ServiceAppLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const { user } = useAuth();
	const { t } = useLocale();
	const sessionPending = useAppSelector(selectAuthSessionPending);
	const guest = !user && isGuestBrowse();
	const tabNav = useServiceTabNavItems(guest);
	const bottomVisible = showBottomNav(pathname, tabNav);
	const guestOk = guest && isGuestAllowedPath(pathname);
	const unread = useUnreadCounts(
		user?.mode === "service" ? user.id : null,
		user?.mode === "service" ? user.customer?.id : null,
	);
	const hrefFor = (item: ServiceTabItem) =>
		guest && GUEST_LOGIN_TABS.has(item.key) ? loginPathForGuest(item.href) : item.href;

	useEffect(() => {
		if (sessionPending) return;
		if (user) {
			if (user.mode !== "service") router.replace("/provider");
			return;
		}
		if (isGuestBrowse()) {
			if (!isGuestAllowedPath(pathname)) {
				router.replace(loginPathForGuest(pathname));
			}
			return;
		}
		router.replace(loginPathForGuest(pathname));
	}, [user, router, sessionPending, pathname]);

	if (sessionPending || (user && user.mode !== "service") || (!user && !guestOk)) {
		return (
			<div className="flex min-h-svh items-center justify-center bg-[#f6faf4]">
				<ServiceLoading className="min-h-0" />
			</div>
		);
	}

	return (
		<div className="min-h-app bg-app-bg">
			<header className="sticky top-0 z-30 hidden border-b border-border/60 bg-white/90 backdrop-blur-md md:block">
				<div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
					<Link href="/service" className="flex items-center gap-2.5">
						<Image
							src={appIcon}
							alt=""
							width={28}
							height={28}
							className="size-7 rounded-md"
						/>
						<div>
							<p className="text-sm font-semibold tracking-tight">
								{BRAND_NAME}
							</p>
							<p className="text-[11px] text-muted-foreground">
								{t("customer")}
							</p>
						</div>
					</Link>
					<nav className="flex items-center gap-1">
						{tabNav.map((item) => {
							const active = isServiceTabActive(pathname, item);
							const Icon = item.icon;
							return (
								<Link
									key={item.key}
									href={hrefFor(item)}
									aria-current={active ? "page" : undefined}
									className={cn(
										"inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
										active
											? "bg-primary/10 text-primary"
											: "text-muted-foreground hover:bg-muted hover:text-foreground",
									)}
								>
									<Icon className="size-4" />
									{item.label}
									{item.key === "messages" && unread.messages > 0 ? (
										<span className="rounded-full bg-[#d93025] px-1.5 text-[10px] font-semibold text-white">
											{unread.messages > 99 ? "99+" : unread.messages}
										</span>
									) : null}
								</Link>
							);
						})}
						<Link
							href="/home"
							className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
						>
							{t("navWebsite")}
						</Link>
					</nav>
				</div>
			</header>

			<main
				className={cn(
					"mx-auto w-full max-w-6xl",
					bottomVisible ? "pb-app-nav md:pb-8" : "pb-8",
				)}
			>
				{children}
			</main>

			{bottomVisible ? (
				<BottomTabBar
					items={tabNav}
					pathname={pathname}
					hrefFor={hrefFor}
					badges={{ messages: unread.messages }}
				/>
			) : null}
			<ScrollMemory />
		</div>
	);
}
