"use client";

import type { ReactNode } from "react";

// ponytail: maintenance/force-update gate disabled — /config/mobile/zemen_web is mobile-only for now.
// import { AppGate } from "@/components/app/app-gate";
import { LocaleProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { WebPushSync } from "@/components/push/web-push-sync";
import { RecurringCycleScan } from "@/components/recurring/recurring-cycle-scan";

export function AppProviders({ children }: { children: ReactNode }) {
	return (
		<ThemeProvider>
			<LocaleProvider>
				{/* Re-enable once the backend exposes /config/mobile/zemen_web for web.
				<AppGate>
					<RecurringCycleScan />
					<WebPushSync />
					{children}
					<Toaster />
				</AppGate>
				*/}
				<RecurringCycleScan />
				<WebPushSync />
				{children}
			</LocaleProvider>
		</ThemeProvider>
	);
}
