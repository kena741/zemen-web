"use client";

import { AuthShell } from "@/components/auth/auth-shell";
import { useLocale } from "@/lib/i18n";

// ponytail: config fetch disabled — /config/mobile/zemen_web is mobile-only for now.
// import { useEffect, useState } from "react";
// import { fetchWebAppConfig } from "@/services/config/appConfigApi";

export default function MaintenancePage() {
	const { t } = useLocale();

	// Re-enable once the backend exposes /config/mobile/zemen_web for web.
	// const [message, setMessage] = useState(t("maintenanceDefaultBody"));
	// useEffect(() => {
	// 	void fetchWebAppConfig().then((c) => {
	// 		if (c.maintenanceMessage) setMessage(c.maintenanceMessage);
	// 	});
	// }, []);

	return (
		<AuthShell title={t("maintenanceTitle")}>
			<p className="mt-6 text-center text-sm text-muted-foreground">
				{t("maintenanceDefaultBody")}
			</p>
		</AuthShell>
	);
}
