"use client";

import { useEffect } from "react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { ServiceLoading } from "@/components/service/service-loading";
import { useLocale } from "@/lib/i18n";
import { formatDateTime } from "@/services/bookings/types";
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
		<div className="px-4 pt-4 md:px-6 md:pt-8">
			<ProfileBackLink href="/service" label={t("navHome")} />
			<h1 className="admin-page-title">{t("notificationsTitle")}</h1>
			<p className="mt-1 text-sm text-muted-foreground">
				{loading ? t("commonLoading") : countLabel}
			</p>

			{error ? (
				<p className="mt-4 text-sm text-destructive">{error}</p>
			) : null}

			<div className="mt-5 rounded-xl bg-white px-4 shadow-sm ring-1 ring-black/5">
				{loading ? (
					<ServiceLoading compact />
				) : items.length === 0 ? (
					<p className="py-10 text-center text-sm text-muted-foreground">
						{t("notificationsEmpty")}
					</p>
				) : (
					items.map((n) => (
						<div
							key={n.id}
							className="border-b border-border py-3 last:border-b-0"
						>
							<div className="flex items-start justify-between gap-3">
								<p className="text-sm font-semibold">
									{n.title || t("notificationFallback")}
								</p>
								{!n.isRead ? (
									<span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
								) : null}
							</div>
							{n.description ? (
								<p className="mt-1 text-sm text-muted-foreground">
									{n.description}
								</p>
							) : null}
							<p className="mt-1 text-xs text-muted-foreground">
								{formatDateTime(n.createdAt)}
							</p>
						</div>
					))
				)}
			</div>
		</div>
	);
}
