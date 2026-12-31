"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheckIcon, XIcon } from "lucide-react";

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
		<div className="mb-3 flex items-center gap-3 rounded-2xl border border-[#e9dfc7] bg-[#faf5e8] p-3.5">
			<span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-primary">
				<ShieldCheckIcon className="size-5" aria-hidden />
			</span>
			<div className="min-w-0 flex-1">
				<p className="text-[13px] font-semibold text-[#2c2a1f]">
					{t("providerVerifyBannerTitle")}
				</p>
				<p className="mt-0.5 text-[11.5px] leading-snug text-[#8a7a58]">
					{t("providerVerifyBannerBody")}
				</p>
			</div>
			<Link
				href="/provider/verify-id"
				className="inline-flex h-8 shrink-0 items-center rounded-full bg-primary px-3.5 text-[12px] font-semibold text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
			>
				{t("providerVerifyCta")}
			</Link>
			<button
				type="button"
				onClick={dismiss}
				aria-label={t("commonDismiss")}
				className="shrink-0 rounded-full p-1 text-[#8a7a58] transition-colors duration-150 hover:bg-black/5 hover:text-[#2c2a1f]"
			>
				<XIcon className="size-4" aria-hidden />
			</button>
		</div>
	);
}
