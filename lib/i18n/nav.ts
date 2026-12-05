"use client";

import type { LucideIcon } from "lucide-react";
import {
	BanknoteIcon,
	BellIcon,
	BriefcaseIcon,
	CalendarDaysIcon,
	HomeIcon,
	LayoutGridIcon,
	LogInIcon,
	MessagesSquareIcon,
	TagIcon,
	UserIcon,
	UsersIcon,
	WalletIcon,
	WrenchIcon,
} from "lucide-react";

import { useLocale } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/messages/en";

export interface NavItem {
	href: string;
	labelKey: MessageKey;
	icon: LucideIcon;
}

export interface NavItemWithLabel extends NavItem {
	label: string;
}

function withLabels<const T extends readonly NavItem[]>(
	items: T,
	t: (key: MessageKey) => string,
): (T[number] & { label: string })[] {
	return items.map((item) => ({ ...item, label: t(item.labelKey) }));
}

export type ServiceTabKey = "home" | "services" | "bookings" | "messages" | "account";

export interface ServiceTabItem extends NavItemWithLabel {
	key: ServiceTabKey;
	/** Other paths that belong to this tab (active state). */
	match: string[];
}

/** Customer app tabs (bottom bar on phones, top nav on desktop). */
export function useServiceTabNavItems(guest = false): ServiceTabItem[] {
	const { t } = useLocale();
	const items: Omit<ServiceTabItem, "label">[] = [
		{ key: "home", href: "/", labelKey: "navHome", icon: HomeIcon, match: ["/service"] },
		{
			key: "services",
			href: "/service/services",
			labelKey: "navServices",
			icon: LayoutGridIcon,
			match: ["/service/categories", "/service/offers", "/service/favorites"],
		},
		{
			key: "bookings",
			href: "/service/bookings",
			labelKey: "navBookings",
			icon: CalendarDaysIcon,
			match: ["/service/requests"],
		},
		{
			key: "messages",
			href: "/service/inbox",
			labelKey: "navMessages",
			icon: MessagesSquareIcon,
			match: ["/service/notifications"],
		},
		guest
			? { key: "account", href: "/service/profile", labelKey: "signIn", icon: LogInIcon, match: [] }
			: {
					key: "account",
					href: "/service/profile",
					labelKey: "navAccount",
					icon: UserIcon,
					match: ["/service/addresses", "/service/wallet", "/service/contact", "/service/my-services"],
				},
	];
	return items.map((item) => ({ ...item, label: t(item.labelKey) }));
}

export function useProviderSidebarNavItems(): NavItemWithLabel[] {
	const { t } = useLocale();
	return withLabels(
		[
			{ href: "/provider", labelKey: "navDashboard", icon: HomeIcon },
			{ href: "/provider/bookings", labelKey: "navBookings", icon: CalendarDaysIcon },
			{ href: "/provider/offers", labelKey: "navOffers", icon: TagIcon },
			{ href: "/provider/jobs", labelKey: "navJobs", icon: BriefcaseIcon },
			{ href: "/provider/services", labelKey: "navServices", icon: WrenchIcon },
			{ href: "/provider/handymen", labelKey: "navHandymen", icon: UsersIcon },
			{ href: "/provider/wallet", labelKey: "navWallet", icon: WalletIcon },
			{ href: "/provider/bank", labelKey: "navBank", icon: BanknoteIcon },
			{ href: "/provider/inbox", labelKey: "navInbox", icon: MessagesSquareIcon },
			{ href: "/provider/notifications", labelKey: "notifications", icon: BellIcon },
			{ href: "/provider/profile", labelKey: "navProfile", icon: UserIcon },
		] as const,
		t,
	);
}

export function useProviderTabNavItems(): NavItemWithLabel[] {
	const { t } = useLocale();
	return withLabels(
		[
			{ href: "/provider", labelKey: "navHome", icon: HomeIcon },
			{ href: "/provider/bookings", labelKey: "navBookings", icon: CalendarDaysIcon },
			{ href: "/provider/offers", labelKey: "navOffers", icon: TagIcon },
			{ href: "/provider/profile", labelKey: "navProfile", icon: UserIcon },
		] as const,
		t,
	);
}
