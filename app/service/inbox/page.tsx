"use client";

import { useEffect, useState } from "react";

import { ChatInboxList } from "@/components/chat/chat-inbox-list";
import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { useLocale } from "@/lib/i18n";
import {
	archiveChatConversation,
	chatActorId,
	fetchChatUnreadCount,
} from "@/services/chat/chatApi";
import { useAppDispatch } from "@/store/hooks";
import { invalidateInbox } from "@/store/customerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedInbox } from "@/store/useCustomerCache";

export default function CustomerInboxPage() {
	const { t } = useLocale();
	const dispatch = useAppDispatch();
	const { user } = useAuth();
	const userId = chatActorId(user);
	const { data: threads, loading, error } = useCachedInbox(userId);
	const [backendUnreadCount, setBackendUnreadCount] = useState<number>();

	useEffect(() => {
		void fetchChatUnreadCount().then((res) => {
			if (!res.error) setBackendUnreadCount(res.count);
		});
	}, []);

	async function onArchive(peerId: string) {
		const res = await archiveChatConversation(peerId);
		if (res.ok) dispatch(invalidateInbox());
		return res;
	}

	const countLabel =
		threads.length === 1
			? t("inboxCountOne")
			: t("inboxCount", { count: threads.length });

	return (
		<ChatInboxList
			threads={threads}
			userId={userId}
			hrefForPeer={(peerId) => `/service/inbox/${peerId}`}
			loading={loading}
			error={error}
			title={t("inboxTitle")}
			countLabel={countLabel}
			emptyTitle={t("inboxEmpty")}
			emptyHint={t("inboxEmptyHint")}
			mediaLabel={t("inboxMedia")}
			archiveLabel={t("inboxArchive")}
			onArchive={onArchive}
			backendUnreadCount={backendUnreadCount}
			backSlot={<ProfileBackLink href="/" label={t("navHome")} />}
		/>
	);
}
