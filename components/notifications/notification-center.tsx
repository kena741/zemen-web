import {
	BellIcon,
	CalendarIcon,
	MessagesSquareIcon,
} from "lucide-react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { ServiceLoading } from "@/components/service/service-loading";
import { formatDateTime } from "@/services/bookings/types";
import type { AppNotification } from "@/services/chat/types";

function iconForNotification(type: string | null) {
	const value = (type ?? "").toLowerCase();
	if (value.includes("booking")) return CalendarIcon;
	if (value.includes("chat") || value.includes("message")) {
		return MessagesSquareIcon;
	}
	return BellIcon;
}

export function NotificationCenter({
	backHref,
	backLabel,
	title,
	countLabel,
	loadingLabel,
	emptyLabel,
	fallbackTitle,
	items,
	loading,
	error,
}: {
	backHref: string;
	backLabel: string;
	title: string;
	countLabel: string;
	loadingLabel: string;
	emptyLabel: string;
	fallbackTitle: string;
	items: AppNotification[];
	loading: boolean;
	error: string | null;
}) {
	return (
		<main className="mx-auto max-w-3xl px-4 pt-4 pb-10 md:px-6 md:pt-8">
			<ProfileBackLink href={backHref} label={backLabel} />

			<header className="mt-5 flex items-center gap-3 rounded-2xl border border-[#d6e3cf] bg-[#f4f8f1] p-4">
				<span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#174309] text-white">
					<BellIcon aria-hidden className="size-5" />
				</span>
				<h1 className="min-w-0 flex-1 text-[21px] leading-tight font-bold tracking-tight text-foreground">
					{title}
				</h1>
				<span className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-primary">
					{loading ? loadingLabel : countLabel}
				</span>
			</header>

			{error ? (
				<p
					role="alert"
					className="mt-4 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
				>
					{error}
				</p>
			) : null}

			<div className="mt-4 space-y-2.5">
				{loading ? (
					<ServiceLoading compact />
				) : items.length === 0 ? (
					<div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-white px-5 py-10 text-center">
						<BellIcon aria-hidden className="size-6 text-primary/70" />
						<p className="mt-3 text-sm text-muted-foreground">{emptyLabel}</p>
					</div>
				) : (
					items.map((item) => {
						const Icon = iconForNotification(item.type);
						return (
							<article
								key={item.id}
								className={`flex gap-3 rounded-xl border p-3.5 ${
									item.isRead
										? "border-border/70 bg-white"
										: "border-[#d6e3cf] bg-[#f8fbf6]"
								}`}
							>
								<span
									className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
										item.isRead
											? "bg-muted text-muted-foreground"
											: "bg-[#e4efde] text-primary"
									}`}
								>
									<Icon aria-hidden className="size-[18px]" />
								</span>
								<div className="min-w-0 flex-1">
									<div className="flex items-start justify-between gap-3">
										<h2 className="text-sm leading-snug font-semibold text-foreground">
											{item.title || fallbackTitle}
										</h2>
										{!item.isRead ? (
											<span
												aria-hidden="true"
												className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
											/>
										) : null}
									</div>
									{item.description ? (
										<p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
											{item.description}
										</p>
									) : null}
									{item.createdAt ? (
										<time
											dateTime={item.createdAt}
											className="mt-2 block text-xs tabular-nums text-muted-foreground"
										>
											{formatDateTime(item.createdAt)}
										</time>
									) : null}
								</div>
							</article>
						);
					})
				)}
			</div>
		</main>
	);
}
