"use client";

import { useEffect } from "react";

import { NotificationCenter } from "@/components/notifications/notification-center";
import { useLocale } from "@/lib/i18n";
import { markNotificationsRead } from "@/services/chat/chatApi";
import { useAppDispatch } from "@/store/hooks";
import { invalidateProviderNotifications } from "@/store/providerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedProviderNotifications } from "@/store/useProviderCache";

export default function NotificationsPage() {
	const { t } = useLocale();
	const dispatch = useAppDispatch();
	const { user } = useAuth();
	const providerId = user?.provider?.id ?? "";
	const { data: items, loading, error } =
		useCachedProviderNotifications(providerId);

	useEffect(() => {
		if (loading || !items.some((item) => !item.isRead)) return;
		void markNotificationsRead(items.map((item) => item.id)).then((res) => {
			if (!res.error) dispatch(invalidateProviderNotifications());
		});
	}, [dispatch, items, loading]);

	const countLabel =
		items.length === 1
			? t("providerNotificationsCountOne")
			: t("providerNotificationsCount", { count: items.length });

	return (
		<NotificationCenter
			backHref="/provider"
			backLabel={t("navDashboard")}
			title={t("notificationsTitle")}
			countLabel={countLabel}
			loadingLabel={t("commonLoading")}
			emptyLabel={t("providerNoNotifications")}
			fallbackTitle={t("providerNotificationDefault")}
			items={items}
			loading={loading}
			error={error}
		/>
	);
}
