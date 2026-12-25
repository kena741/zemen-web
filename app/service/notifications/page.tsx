"use client";

import { useEffect } from "react";

import { NotificationCenter } from "@/components/notifications/notification-center";
import { useLocale } from "@/lib/i18n";
import { markNotificationsRead } from "@/services/chat/chatApi";
import { useAppDispatch } from "@/store/hooks";
import { invalidateNotifications } from "@/store/customerCacheSlice";
import { useAuth } from "@/store/useAuth";
import { useCachedNotifications } from "@/store/useCustomerCache";

export default function CustomerNotificationsPage() {
	const { t } = useLocale();
	const dispatch = useAppDispatch();
	const { user } = useAuth();
	const customerId = user?.id ?? "";
	const { data: items, loading, error } =
		useCachedNotifications(customerId);

	useEffect(() => {
		if (loading || !items.some((item) => !item.isRead)) return;
		void markNotificationsRead(items.map((item) => item.id)).then((res) => {
			if (!res.error) dispatch(invalidateNotifications());
		});
	}, [dispatch, items, loading]);

	const countLabel =
		items.length === 1
			? t("notificationsCountOne")
			: t("notificationsCount", { count: items.length });

	return (
		<NotificationCenter
			backHref="/service"
			backLabel={t("navHome")}
			title={t("notificationsTitle")}
			countLabel={countLabel}
			loadingLabel={t("commonLoading")}
			emptyLabel={t("notificationsEmpty")}
			fallbackTitle={t("notificationFallback")}
			items={items}
			loading={loading}
			error={error}
		/>
	);
}
