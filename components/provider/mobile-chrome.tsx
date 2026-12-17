"use client";

import Link from "next/link";
import { BellIcon, MessagesSquareIcon } from "lucide-react";

import { UserAvatar } from "@/components/ui/user-avatar";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Flutter tab AppBar: title left, chat + bell right (no back). */
export function ProviderMobileTabBar({
	title,
	className,
}: {
	title: string;
	className?: string;
}) {
	return (
		<header
			className={cn(
				"sticky top-0 z-20 flex items-center justify-between gap-3 bg-white px-4 py-3 lg:hidden",
				className,
			)}
			style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
		>
			<h1 className="text-lg font-normal text-[#464646]">{title}</h1>
			<div className="flex items-center gap-2.5">
				<Link
					href="/provider/inbox"
					className="inline-flex size-9 items-center justify-center text-[#7C7C7C]"
					aria-label="Inbox"
				>
					<MessagesSquareIcon className="size-6" strokeWidth={1.75} />
				</Link>
				<Link
					href="/provider/notifications"
					className="inline-flex size-9 items-center justify-center text-[#7C7C7C]"
					aria-label="Notifications"
				>
					<BellIcon className="size-6" strokeWidth={1.75} />
				</Link>
			</div>
		</header>
	);
}

/** Flutter home header: dark card with avatar, greeting, and chat/bell. */
export function ProviderHomeHeader({
	name,
	image,
}: {
	name: string;
	image?: string | null;
}) {
	const { t } = useLocale();
	const firstName = name.trim().split(/\s+/)[0] || name;

	return (
		<header
			className="sticky top-0 z-20 bg-white px-3 pb-2 lg:hidden"
			style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
		>
			<div className="flex items-center gap-3 rounded-2xl bg-[#16270e] px-3 py-3">
				<Link
					href="/provider/profile"
					className="flex min-w-0 flex-1 items-center gap-3"
				>
					<span className="shrink-0 rounded-full ring-2 ring-white/15">
						<UserAvatar
							src={image}
							name={name}
							size="md"
							className="size-10"
						/>
					</span>
					<div className="min-w-0">
						<p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#b7c7a8]">
							{t("providerHub")}
						</p>
						<p className="mt-0.5 truncate text-[15px] font-semibold text-white">
							{t("welcomeBack", { name: firstName })}
						</p>
					</div>
				</Link>
				<div className="flex shrink-0 items-center gap-2">
					<Link
						href="/provider/inbox"
						className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/90 transition-colors duration-150 hover:bg-white/15"
						aria-label={t("inboxTitle")}
					>
						<MessagesSquareIcon className="size-[18px]" strokeWidth={1.75} />
					</Link>
					<Link
						href="/provider/notifications"
						className="inline-flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/90 transition-colors duration-150 hover:bg-white/15"
						aria-label={t("notificationsTitle")}
					>
						<BellIcon className="size-[18px]" strokeWidth={1.75} />
					</Link>
				</div>
			</div>
		</header>
	);
}
