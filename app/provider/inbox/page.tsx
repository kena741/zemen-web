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
import { invalidateProviderInbox } from "@/store/providerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedProviderInbox } from "@/store/useProviderCache";

export default function InboxPage() {
	const { t } = useLocale();
	const dispatch = useAppDispatch();
	const { user } = useAuth();
	const userId = chatActorId(user);
	const { data: threads, loading, error } =
		useCachedProviderInbox(userId);
	const [backendUnreadCount, setBackendUnreadCount] = useState<number>();

	useEffect(() => {
		void fetchChatUnreadCount().then((res) => {
			if (!res.error) setBackendUnreadCount(res.count);
		});
	}, []);

	async function onArchive(peerId: string) {
		const res = await archiveChatConversation(peerId);
		if (res.ok) dispatch(invalidateProviderInbox());
		return res;
	}

	const countLabel =
		threads.length === 1
			? t("providerInboxCountOne")
			: t("providerInboxCount", { count: threads.length });

	return (
		<ChatInboxList
			threads={threads}
			userId={userId}
			hrefForPeer={(peerId) => `/provider/inbox/${peerId}`}
			loading={loading}
			error={error}
			title={t("inboxTitle")}
			countLabel={countLabel}
			emptyTitle={t("providerNoConversations")}
			emptyHint={t("providerInboxEmptyHint")}
			mediaLabel={t("commonMedia")}
			archiveLabel={t("inboxArchive")}
			onArchive={onArchive}
			backendUnreadCount={backendUnreadCount}
			backSlot={
				<ProfileBackLink href="/provider" label={t("navDashboard")} />
			}
		/>
	);
}
