"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
	ArrowDownIcon,
	ArrowLeftIcon,
	CheckCheckIcon,
	CheckIcon,
	ClockIcon,
	EllipsisVerticalIcon,
	MessageCircleIcon,
	SendIcon,
	Trash2Icon,
} from "lucide-react";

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
import {
	clearChatConversation,
	deleteChatMessage,
	fetchChatMessages,
	markChatSeen,
	resolveChatPeer,
	sendChatMessage,
} from "@/services/chat/chatApi";
import type { ChatMessage } from "@/services/chat/types";

const GROUP_GAP_MS = 5 * 60 * 1000;
const NEAR_BOTTOM_PX = 120;

function parseTime(iso: string | null): Date | null {
	if (!iso) return null;
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? null : d;
}

function formatBubbleTime(iso: string | null): string {
	const d = parseTime(iso);
	if (!d) return "";
	return d.toLocaleTimeString(undefined, {
		hour: "numeric",
		minute: "2-digit",
	});
}

function dayKey(d: Date): string {
	return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(d: Date): string {
	const now = new Date();
	if (dayKey(d) === dayKey(now)) return "Today";
	const yesterday = new Date(now);
	yesterday.setDate(now.getDate() - 1);
	if (dayKey(d) === dayKey(yesterday)) return "Yesterday";
	const sameYear = d.getFullYear() === now.getFullYear();
	return d.toLocaleDateString(undefined, {
		weekday: "long",
		month: "long",
		day: "numeric",
		...(sameYear ? {} : { year: "numeric" }),
	});
}

type StreamItem =
	| { kind: "day"; key: string; label: string }
	| {
			kind: "message";
			key: string;
			message: ChatMessage;
			mine: boolean;
			showHeader: boolean;
	  };

// In a 1:1 thread every message is either from the peer or from me, so
// "mine" is derived from the peer id. This stays correct even when the
// session's actor id (customer/provider id vs auth user id) doesn't match the
// sender ids the backend returns.
function isMine(m: ChatMessage, peerId: string): boolean {
	return m.senderId !== peerId;
}

function buildStream(messages: ChatMessage[], peerId: string): StreamItem[] {
	const items: StreamItem[] = [];
	let prev: ChatMessage | null = null;
	let prevDay = "";
	for (const m of messages) {
		const d = parseTime(m.timestamp);
		const dk = d ? dayKey(d) : prevDay;
		let newDay = false;
		if (d && dk !== prevDay) {
			items.push({
				kind: "day",
				key: `day-${dk}-${m.chatID}`,
				label: formatDayLabel(d),
			});
			prevDay = dk;
			newDay = true;
		}
		const prevTime = prev ? parseTime(prev.timestamp) : null;
		const gap = d && prevTime ? d.getTime() - prevTime.getTime() : 0;
		const showHeader =
			!prev || newDay || prev.senderId !== m.senderId || gap > GROUP_GAP_MS;
		items.push({
			kind: "message",
			key: m.chatID,
			message: m,
			mine: isMine(m, peerId),
			showHeader,
		});
		prev = m;
	}
	return items;
}

function MessageStatus({
	sending,
	seen,
}: {
	sending: boolean;
	seen: boolean;
}) {
	if (sending) {
		return (
			<span className="inline-flex items-center gap-1" aria-label="Sending">
				<ClockIcon className="size-3" aria-hidden />
				<span className="sr-only">Sending</span>
			</span>
		);
	}
	if (seen) {
		return (
			<span className="inline-flex items-center" aria-label="Seen">
				<CheckCheckIcon className="size-3.5 text-[#b9ef9f]" aria-hidden />
				<span className="sr-only">Seen</span>
			</span>
		);
	}
	return (
		<span className="inline-flex items-center" aria-label="Sent">
			<CheckIcon className="size-3.5" aria-hidden />
			<span className="sr-only">Sent</span>
		</span>
	);
}

export function ChatThread({
	peerId,
	userId,
	backHref,
	defaultPeerName,
	placeholder,
	emptyLabel,
	subtitle,
	onSent,
}: {
	peerId: string;
	userId: string;
	backHref: string;
	defaultPeerName: string;
	placeholder: string;
	emptyLabel: string;
	subtitle: string;
	onSent?: () => void;
}) {
	const router = useRouter();
	const { t } = useLocale();
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [peerName, setPeerName] = useState(defaultPeerName);
	const [peerImage, setPeerImage] = useState<string | null>(null);
	const [text, setText] = useState("");
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showJump, setShowJump] = useState(false);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
	const [menuOpen, setMenuOpen] = useState(false);
	const [confirmClear, setConfirmClear] = useState(false);
	const bottomRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const stickToBottomRef = useRef(true);
	const prevCountRef = useRef(0);

	const load = useCallback(
		async (opts?: { quiet?: boolean }) => {
			if (!userId || !peerId) return;
			if (!opts?.quiet) setLoading(true);
			const [chat, peer] = await Promise.all([
				fetchChatMessages({ currentUserId: userId, peerId }),
				resolveChatPeer(peerId),
			]);
			setMessages(chat.messages);
			setPeerName(peer.name || defaultPeerName);
			setPeerImage(peer.image);
			if (chat.error) setError(chat.error);
			else if (!opts?.quiet) setError(null);
			setLoading(false);
			await markChatSeen({ currentUserId: userId, peerId });
		},
		[userId, peerId, defaultPeerName],
	);

	useEffect(() => {
		void load();
		const timer = window.setInterval(() => {
			void load({ quiet: true });
		}, 8000);
		return () => window.clearInterval(timer);
	}, [load]);

	// Auto-scroll to latest: always on first load / own send, otherwise only
	// when the reader is already near the bottom (don't yank them up-thread).
	useEffect(() => {
		const count = messages.length;
		const grew = count > prevCountRef.current;
		const firstLoad = prevCountRef.current === 0 && count > 0;
		const last = messages[count - 1];
		const mineLast = last ? isMine(last, peerId) : false;
		prevCountRef.current = count;
		if (!grew) return;
		if (firstLoad || mineLast || stickToBottomRef.current) {
			bottomRef.current?.scrollIntoView({
				behavior: firstLoad ? "auto" : "smooth",
				block: "end",
			});
		}
	}, [messages, peerId]);

	function handleScroll() {
		const el = listRef.current;
		if (!el) return;
		const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
		const near = distance < NEAR_BOTTOM_PX;
		stickToBottomRef.current = near;
		setShowJump(!near);
	}

	function scrollToLatest() {
		bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
	}

	function resizeInput() {
		const el = inputRef.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
	}

	async function handleSend(e?: React.FormEvent) {
		e?.preventDefault();
		const trimmed = text.trim();
		if (!trimmed || !userId || !peerId || busy) return;
		setBusy(true);
		setError(null);

		const optimistic: ChatMessage = {
			chatID: `local-${Date.now()}`,
			type: "text",
			senderId: userId,
			receiverId: peerId,
			message: trimmed,
			mediaUrl: null,
			seen: false,
			timestamp: new Date().toISOString(),
		};
		setMessages((prev) => [...prev, optimistic]);
		setText("");
		if (inputRef.current) inputRef.current.style.height = "auto";

		const res = await sendChatMessage({
			senderId: userId,
			receiverId: peerId,
			message: trimmed,
		});
		setBusy(false);
		if (!res.ok) {
			setError(res.error);
			setMessages((prev) =>
				prev.filter((m) => m.chatID !== optimistic.chatID),
			);
			setText(trimmed);
			inputRef.current?.focus();
			window.requestAnimationFrame(resizeInput);
			return;
		}
		onSent?.();
		await load({ quiet: true });
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
		if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
			e.preventDefault();
			void handleSend();
		}
	}

	async function handleDelete(m: ChatMessage) {
		setSelectedId(null);
		if (m.chatID.startsWith("local-")) return;
		setError(null);
		setMessages((prev) => prev.filter((x) => x.chatID !== m.chatID));
		const res = await deleteChatMessage({ peerId, chatId: m.chatID });
		if (!res.ok) {
			setError(res.error);
			setMessages((prev) =>
				prev.some((x) => x.chatID === m.chatID)
					? prev
					: [...prev, m].sort(
							(a, b) =>
								(parseTime(a.timestamp)?.getTime() ?? 0) -
								(parseTime(b.timestamp)?.getTime() ?? 0),
						),
			);
			return;
		}
		onSent?.();
	}

	async function handleClear() {
		setConfirmClear(false);
		setError(null);
		const snapshot = messages;
		setMessages([]);
		const res = await clearChatConversation(peerId);
		if (!res.ok) {
			setError(res.error);
			setMessages((prev) => (prev.length === 0 ? snapshot : prev));
			return;
		}
		onSent?.();
	}

	const stream = useMemo(
		() => buildStream(messages, peerId),
		[messages, peerId],
	);
	const canSend = !busy && text.trim().length > 0;

	return (
		<div className="relative mx-auto flex h-[calc(100svh-1rem)] w-full max-w-2xl flex-col overflow-hidden bg-muted md:h-[calc(100svh-2rem)] md:rounded-[1.25rem] md:shadow-[0_12px_40px_rgba(14,38,4,0.08)] md:ring-1 md:ring-black/[0.04]">
			<header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-border bg-card/90 px-2 py-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-md supports-[backdrop-filter]:bg-card/80">
				<button
					type="button"
					onClick={() => router.push(backHref)}
					className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
					aria-label="Back"
				>
					<ArrowLeftIcon className="size-5" />
				</button>
				<UserAvatar src={peerImage} name={peerName} size="sm" />
				<div className="min-w-0 flex-1 pr-2">
					<p className="truncate text-[15px] font-semibold leading-tight">
						{peerName}
					</p>
					<p className="truncate text-[11px] font-medium text-muted-foreground">
						{subtitle}
					</p>
				</div>
				<div className="relative">
					<button
						type="button"
						onClick={() => setMenuOpen((v) => !v)}
						aria-label="More options"
						aria-haspopup="menu"
						aria-expanded={menuOpen}
						className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
					>
						<EllipsisVerticalIcon className="size-5" />
					</button>
					{menuOpen ? (
						<div
							role="menu"
							className="absolute right-0 top-11 z-20 min-w-52 rounded-xl border border-border bg-card p-1 shadow-lg"
						>
							<button
								type="button"
								role="menuitem"
								disabled={messages.length === 0}
								onClick={() => {
									setMenuOpen(false);
									setConfirmClear(true);
								}}
								className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[14px] font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40"
							>
								<Trash2Icon className="size-4" aria-hidden />
								{t("chatClearConversation")}
							</button>
						</div>
					) : null}
				</div>
			</header>

			{error ? (
				<div
					role="alert"
					className="mx-3 mt-2 shrink-0 rounded-xl bg-destructive/10 px-3 py-2 text-[13px] font-medium text-destructive"
				>
					{error}
				</div>
			) : null}

			<AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
				<AlertDialogContent size="sm">
					<AlertDialogHeader>
						<AlertDialogMedia className="bg-destructive/10 text-destructive">
							<Trash2Icon aria-hidden />
						</AlertDialogMedia>
						<AlertDialogTitle>
							{t("chatClearConfirmTitle")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("chatClearConfirmDescription", { name: peerName })}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{t("commonCancel")}</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => void handleClear()}
						>
							{t("chatClearAction")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
			<AlertDialog
				open={deleteTarget !== null}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
			>
				<AlertDialogContent size="sm">
					<AlertDialogHeader>
						<AlertDialogMedia className="bg-destructive/10 text-destructive">
							<Trash2Icon aria-hidden />
						</AlertDialogMedia>
						<AlertDialogTitle>
							{t("chatDeleteConfirmTitle")}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{t("chatDeleteConfirmDescription")}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{t("commonCancel")}</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => {
								const target = deleteTarget;
								setDeleteTarget(null);
								if (target) void handleDelete(target);
							}}
						>
							{t("commonDelete")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<div className="relative min-h-0 flex-1">
				<div
					ref={listRef}
					onScroll={handleScroll}
					className="h-full overflow-y-auto overscroll-contain px-3 py-4 scroll-smooth"
					aria-live="polite"
					aria-busy={loading}
				>
					{loading && messages.length === 0 ? (
						<div className="space-y-3 pt-2" aria-hidden>
							{Array.from({ length: 4 }).map((_, i) => (
								<div key={i} className="flex items-end gap-2">
									<div className="size-8 shrink-0 animate-pulse rounded-full bg-border/60" />
									<div
										className={cn(
											"h-10 animate-pulse rounded-2xl rounded-bl-md bg-card/80",
											i % 2 === 0 ? "w-3/5" : "w-2/5",
										)}
									/>
								</div>
							))}
						</div>
					) : messages.length === 0 ? (
						<div className="flex h-full min-h-[16rem] flex-col items-center justify-center px-6 text-center">
							<span className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
								<MessageCircleIcon className="size-7" aria-hidden />
							</span>
							<p className="max-w-[18rem] text-[14px] font-medium leading-snug text-muted-foreground">
								{emptyLabel}
							</p>
						</div>
					) : (
						<ul className="flex flex-col">
							{stream.map((item) => {
								if (item.kind === "day") {
									return (
										<li
											key={item.key}
											className="sticky top-0 z-[1] flex justify-center py-2"
										>
											<span className="rounded-full bg-foreground/55 px-3 py-1 text-[11px] font-semibold text-background shadow-sm backdrop-blur-sm">
												{item.label}
											</span>
										</li>
									);
								}
								const { message: m, mine, showHeader } = item;
								const sending = m.chatID.startsWith("local-");
								const senderLabel = mine ? "You" : peerName;
								return (
									<li
										key={item.key}
										className={cn(
											"flex",
											"flex-col",
											mine ? "items-end" : "items-start",
											showHeader ? "pt-2.5" : "pt-0.5",
										)}
									>
										<article
											aria-label={`${senderLabel}, ${formatBubbleTime(m.timestamp)}`}
											{...(mine && !sending
												? {
														role: "button" as const,
														tabIndex: 0,
														"aria-expanded": selectedId === m.chatID,
														onClick: () =>
															setSelectedId((cur) =>
																cur === m.chatID ? null : m.chatID,
															),
														onKeyDown: (e: React.KeyboardEvent) => {
															if (e.key === "Enter" || e.key === " ") {
																e.preventDefault();
																setSelectedId((cur) =>
																	cur === m.chatID ? null : m.chatID,
																);
															}
														},
													}
												: {})}
											className={cn(
												"flow-root max-w-[82%] rounded-2xl px-3 py-1.5 text-[14px] leading-[1.35] shadow-[0_1px_1px_rgba(14,38,4,0.08)]",
												showHeader && (mine ? "rounded-tr-md" : "rounded-tl-md"),
												mine
													? "bg-primary text-primary-foreground"
													: "bg-card text-card-foreground ring-1 ring-border",
												sending && "opacity-70",
												mine && !sending && "cursor-pointer",
											)}
										>
											<p className="whitespace-pre-wrap break-words">
												{m.message}
												<span
													className={cn(
														"float-right ml-3 mt-1.5 inline-flex items-center gap-0.5 text-[10.5px] font-medium tabular-nums",
														mine ? "text-primary-foreground/70" : "text-muted-foreground",
													)}
												>
													{formatBubbleTime(m.timestamp)}
													{mine ? (
														<MessageStatus sending={sending} seen={m.seen} />
													) : null}
												</span>
											</p>
										</article>
										{mine && !sending && selectedId === m.chatID ? (
											<button
												type="button"
												onClick={() => {
													setSelectedId(null);
													setDeleteTarget(m);
												}}
												className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-destructive/10 px-3 text-[12.5px] font-semibold text-destructive transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
											>
												<Trash2Icon className="size-3.5" aria-hidden />
												{t("chatDeleteMessageAction")}
											</button>
										) : null}
									</li>
								);
							})}
						</ul>
					)}
					<div ref={bottomRef} className="h-px" />
				</div>

				{showJump ? (
					<button
						type="button"
						onClick={scrollToLatest}
						aria-label="Jump to latest message"
						className="absolute bottom-3 right-3 inline-flex size-10 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-black/[0.08] transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
					>
						<ArrowDownIcon className="size-5" />
					</button>
				) : null}
			</div>

			<form
				onSubmit={handleSend}
				className="shrink-0 border-t border-border bg-card/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-sm"
			>
				<div className="flex items-end gap-2">
					<textarea
						ref={inputRef}
						value={text}
						rows={1}
						onChange={(e) => {
							setText(e.target.value);
							resizeInput();
						}}
						onKeyDown={handleKeyDown}
						placeholder={placeholder}
						aria-label={placeholder}
						autoComplete="off"
						enterKeyHint="send"
						className={cn(
							"max-h-36 min-h-12 min-w-0 flex-1 resize-none rounded-3xl border-0 bg-muted px-4 py-3 text-[14px] leading-snug shadow-none",
							"placeholder:text-muted-foreground",
							"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
						)}
					/>
					<button
						type="submit"
						disabled={!canSend}
						aria-label="Send"
						className={cn(
							"inline-flex size-12 shrink-0 items-center justify-center rounded-full",
							"bg-primary text-primary-foreground shadow-[0_4px_14px_rgba(23,67,9,0.28)]",
							"transition-all duration-150 hover:bg-brand-ink active:scale-95",
							"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2",
							"disabled:pointer-events-none disabled:opacity-40",
						)}
					>
						{busy ? (
							<span className="service-spinner !border-primary-foreground/30 !border-t-primary-foreground" />
						) : (
							<SendIcon className="size-5 translate-x-px" />
						)}
					</button>
				</div>
			</form>
		</div>
	);
}
