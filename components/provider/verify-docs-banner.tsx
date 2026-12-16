"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldAlertIcon } from "lucide-react";

import { useLocale } from "@/lib/i18n";
import { fetchProviderVerifyDocuments } from "@/services/provider/documentsApi";

const DISMISS_KEY = "zemen_provider_verify_prompt_dismissed";

/** Nudges providers to upload their national ID; hidden once a document exists. */
export function VerifyDocsBanner({ providerId }: { providerId: string }) {
	const { t } = useLocale();
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		if (!providerId) return;
		if (sessionStorage.getItem(DISMISS_KEY) === providerId) return;

		let cancelled = false;
		void fetchProviderVerifyDocuments(providerId).then((res) => {
			if (cancelled || res.error) return;
			const uploaded = Object.values(res.byDocumentId).some((d) =>
				Boolean(d.documentImage),
			);
			if (!uploaded) setVisible(true);
		});
		return () => {
			cancelled = true;
		};
	}, [providerId]);

	if (!visible) return null;

	function dismiss() {
		sessionStorage.setItem(DISMISS_KEY, providerId);
		setVisible(false);
	}

	return (
		<div className="mb-3 rounded-xl border border-amber-600/20 bg-amber-500/10 p-4">
			<div className="flex items-start gap-3">
				<ShieldAlertIcon
					className="mt-0.5 size-5 shrink-0 text-amber-700"
					aria-hidden
				/>
				<div className="min-w-0 flex-1">
					<p className="text-sm font-semibold text-foreground">
						{t("providerVerifyBannerTitle")}
					</p>
					<p className="mt-1 text-[13px] leading-snug text-muted-foreground">
						{t("providerVerifyBannerBody")}
					</p>
					<div className="mt-3 flex items-center gap-3">
						<Link
							href="/provider/verify-id"
							className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-[13px] font-semibold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
						>
							{t("providerVerifyAddId")}
						</Link>
						<button
							type="button"
							onClick={dismiss}
							className="text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
						>
							{t("commonLater")}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
