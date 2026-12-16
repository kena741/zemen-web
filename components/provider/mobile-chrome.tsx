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

/** Flutter home header: avatar + Welcome/name + chat/bell. */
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
			className="sticky top-0 z-20 border-b border-border/60 bg-white/90 backdrop-blur-md lg:hidden"
			style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
		>
			<div className="flex items-center justify-between gap-3 px-4 pb-3">
				<Link
					href="/provider/profile"
					className="flex min-w-0 items-center gap-3"
				>
					<UserAvatar
						src={image}
						name={name}
						size="md"
						className="size-10 ring-2 ring-secondary"
					/>
					<div className="min-w-0">
						<p className="admin-eyebrow">{t("navDashboard")}</p>
						<p className="truncate text-[15px] font-semibold text-foreground">
							{t("welcomeBack", { name: firstName })}
						</p>
					</div>
				</Link>
				<div className="flex shrink-0 items-center gap-1">
					<Link
						href="/provider/inbox"
						className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
						aria-label={t("inboxTitle")}
					>
						<MessagesSquareIcon className="size-5" strokeWidth={1.75} />
					</Link>
					<Link
						href="/provider/notifications"
						className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
						aria-label={t("notificationsTitle")}
					>
						<BellIcon className="size-5" strokeWidth={1.75} />
					</Link>
				</div>
			</div>
		</header>
	);
}
