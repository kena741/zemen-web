"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArchiveIcon, MessagesSquareIcon, SearchIcon } from "lucide-react";

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { InboxThread } from "@/services/chat/types";

function formatThreadTime(iso: string | null): string {
	if (!iso) return "";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const now = new Date();
	const sameDay =
		d.getFullYear() === now.getFullYear() &&
		d.getMonth() === now.getMonth() &&
		d.getDate() === now.getDate();
	if (sameDay) {
		return d.toLocaleTimeString(undefined, {
			hour: "numeric",
			minute: "2-digit",
		});
	}
	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);
	const isYesterday =
		d.getFullYear() === yesterday.getFullYear() &&
		d.getMonth() === yesterday.getMonth() &&
		d.getDate() === yesterday.getDate();
	if (isYesterday) return "Yesterday";
	return d.toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
	});
}

export function ChatInboxList({
	threads,
	hrefForPeer,
	loading,
	error,
	emptyTitle,
	emptyHint,
	mediaLabel,
	countLabel,
	title,
	backSlot,
	onArchive,
	archiveLabel,
	backendUnreadCount,
}: {
	threads: InboxThread[];
	userId: string;
	hrefForPeer: (peerId: string) => string;
	loading: boolean;
	error: string | null;
	emptyTitle: string;
	emptyHint: string;
	mediaLabel: string;
	countLabel: string;
	title: string;
	backSlot?: ReactNode;
	onArchive?: (
		peerId: string,
	) => Promise<{ ok: boolean; error: string | null }>;
	archiveLabel?: string;
	backendUnreadCount?: number;
}) {
	const { t } = useLocale();
	const [query, setQuery] = useState("");
	const [onlyUnread, setOnlyUnread] = useState(false);
	const [archiveTarget, setArchiveTarget] = useState<InboxThread | null>(null);
	const [archiving, setArchiving] = useState(false);
	const [archiveError, setArchiveError] = useState<string | null>(null);

	// Derived from the peer id (not the session id) so it holds even when the
	// actor id and backend sender ids use different id spaces.
	const isUnread = (t: InboxThread) => !t.seen && t.senderId === t.peerId;
	const localUnreadCount = useMemo(
		() => threads.filter((t) => !t.seen && t.senderId === t.peerId).length,
		[threads],
	);
	const unreadCount = backendUnreadCount ?? localUnreadCount;
	const visible = useMemo(() => {
		const q = query.trim().toLowerCase();
		return threads.filter((t) => {
			if (onlyUnread && !(!t.seen && t.senderId === t.peerId)) return false;
			if (!q) return true;
			return (
				t.peerName.toLowerCase().includes(q) ||
				(t.lastMessage ?? "").toLowerCase().includes(q)
			);
		});
	}, [threads, query, onlyUnread]);
	const filtering = query.trim().length > 0 || onlyUnread;

	async function confirmArchive() {
		if (!archiveTarget || !onArchive || archiving) return;
		setArchiving(true);
		setArchiveError(null);
		try {
			const result = await onArchive(archiveTarget.peerId);
			if (result.ok) {
				setArchiveTarget(null);
			} else {
				setArchiveError(result.error ?? t("commonError"));
			}
		} catch (error) {
			setArchiveError(
				error instanceof Error ? error.message : t("commonError"),
			);
		} finally {
			setArchiving(false);
		}
	}

	return (
		<div className="mx-auto flex w-full max-w-2xl flex-col px-4 pt-4 md:px-6 md:pt-6">
			{backSlot}
			<header className="mb-4">
				<h1 className="text-[28px] font-bold leading-[1.15] tracking-tight text-foreground md:text-[32px]">
					{title}
				</h1>
				<p className="mt-1 text-[14px] font-medium text-muted-foreground">
					{loading ? "…" : countLabel}
				</p>
			</header>

			{error ? (
				<p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-[13px] font-medium text-destructive">
					{error}
				</p>
			) : null}

			{!loading && threads.length > 0 ? (
				<div className="mb-3 space-y-2.5">
					<label className="relative block">
						<span className="sr-only">Search conversations</span>
						<SearchIcon
							className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
							aria-hidden
						/>
						<input
							type="search"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search conversations…"
							className="h-11 w-full rounded-full border border-border bg-card pl-10 pr-4 text-[14px] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
						/>
					</label>
					<div className="flex gap-2">
						{[
							{ key: "all", label: `All (${threads.length})`, active: !onlyUnread },
							{ key: "unread", label: `Unread (${unreadCount})`, active: onlyUnread },
						].map((chip) => (
							<button
								key={chip.key}
								type="button"
								onClick={() => setOnlyUnread(chip.key === "unread")}
								aria-pressed={chip.active}
								className={cn(
									"h-8 rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
									chip.active
										? "border-primary bg-primary text-primary-foreground"
										: "border-border bg-card text-foreground hover:bg-secondary",
								)}
							>
								{chip.label}
							</button>
						))}
					</div>
				</div>
			) : null}

			<div className="overflow-hidden rounded-[1.25rem] bg-card shadow-[0_8px_28px_rgba(14,38,4,0.06)] ring-1 ring-black/[0.04]">
				{loading ? (
					<ul className="divide-y divide-border/60" aria-busy>
						{Array.from({ length: 5 }).map((_, i) => (
							<li key={i} className="flex items-center gap-3 px-4 py-3.5">
								<div className="size-11 shrink-0 animate-pulse rounded-full bg-muted" />
								<div className="min-w-0 flex-1 space-y-2">
									<div className="h-3.5 w-1/3 animate-pulse rounded bg-muted" />
									<div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
								</div>
							</li>
						))}
					</ul>
				) : visible.length === 0 && filtering ? (
					<div className="px-6 py-14 text-center">
						<p className="text-[14px] font-medium text-muted-foreground">
							No matching conversations
						</p>
					</div>
				) : threads.length === 0 ? (
					<div className="flex flex-col items-center px-6 py-16 text-center">
						<span className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-[#174309]/10 text-[#174309]">
							<MessagesSquareIcon className="size-7" aria-hidden />
						</span>
						<p className="text-[15px] font-semibold text-foreground">
							{emptyTitle}
						</p>
						<p className="mt-1 max-w-[18rem] text-[13px] leading-snug text-muted-foreground">
							{emptyHint}
						</p>
					</div>
				) : (
					<ul className="divide-y divide-border/60">
						{visible.map((thread, index) => {
							const unread = isUnread(thread);
							const preview =
								thread.lastMessage ||
								(thread.mediaUrl ? mediaLabel : "—");
							const fromMe =
								thread.senderId != null && thread.senderId !== thread.peerId;
							return (
								<li key={thread.id || thread.peerId}>
									<div className="flex items-center">
										<Link
											href={hrefForPeer(thread.peerId)}
											className={cn(
												"flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 transition-colors duration-150",
												"hover:bg-[#174309]/[0.04] focus-visible:bg-[#174309]/[0.06]",
												"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#174309]/30",
												unread && "bg-[#174309]/[0.03]",
											)}
											style={{
												animationDelay: `${Math.min(index, 8) * 40}ms`,
											}}
										>
										<UserAvatar
											src={thread.peerImage}
											name={thread.peerName}
											size="md"
										/>
										<div className="min-w-0 flex-1">
											<div className="flex items-baseline justify-between gap-2">
												<p
													className={cn(
														"truncate text-[15px] leading-tight",
														unread
															? "font-bold text-foreground"
															: "font-semibold text-foreground",
													)}
												>
													{thread.peerName}
												</p>
												<span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
													{formatThreadTime(thread.timestamp)}
												</span>
											</div>
											<div className="mt-0.5 flex items-center gap-2">
												<p
													className={cn(
														"min-w-0 flex-1 truncate text-[13px] leading-snug",
														unread
															? "font-medium text-foreground/80"
															: "text-muted-foreground",
													)}
												>
													{fromMe ? (
														<span className="font-semibold text-brand-ink">
															You:{" "}
														</span>
													) : null}
													{preview}
												</p>
												{unread ? (
													<span
														className="size-2 shrink-0 rounded-full bg-[#174309]"
														aria-label="Unread"
													/>
												) : null}
											</div>
										</div>
										</Link>
										{onArchive ? (
											<button
												type="button"
												aria-label={archiveLabel ?? "Archive"}
												onClick={() => {
													setArchiveError(null);
													setArchiveTarget(thread);
												}}
												className="mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
											>
												<ArchiveIcon className="size-4" />
											</button>
										) : null}
									</div>
								</li>
							);
						})}
					</ul>
				)}
			</div>
			<AlertDialog
				open={archiveTarget !== null}
				onOpenChange={(open) => {
					if (!open && !archiving) {
						setArchiveTarget(null);
						setArchiveError(null);
					}
				}}
			>
				<AlertDialogContent size="sm">
					<AlertDialogHeader>
						<AlertDialogMedia className="bg-primary/10 text-primary">
							<ArchiveIcon aria-hidden />
						</AlertDialogMedia>
						<AlertDialogTitle>
							{t("chatArchiveConfirmTitle")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("chatArchiveConfirmDescription")}
						</AlertDialogDescription>
						{archiveError ? (
							<p role="alert" className="text-sm text-destructive">
								{archiveError}
							</p>
						) : null}
					</AlertDialogHeader>
					<AlertDialogFooter className="grid-cols-1 sm:grid-cols-2">
						<AlertDialogCancel disabled={archiving}>
							{t("commonCancel")}
						</AlertDialogCancel>
						<AlertDialogAction
							disabled={archiving}
							onClick={() => void confirmArchive()}
						>
							{archiving ? t("chatArchiving") : archiveLabel ?? t("inboxArchive")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
