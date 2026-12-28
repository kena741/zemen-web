"use client";

import { useEffect, useState } from "react";
import {
	ArrowLeftRightIcon,
	ChevronRightIcon,
	LoaderCircleIcon,
} from "lucide-react";

import { useLocale } from "@/lib/i18n";
import type { AppMode } from "@/lib/brand";
import { buildAuthUser } from "@/services/auth/authApi";
import { useAuth } from "@/store/useAuth";

export function AccountRoleSwitcher({ targetMode }: { targetMode: AppMode }) {
	const { t } = useLocale();
	const { user, switchAccount } = useAuth();
	const userId = user?.id;
	const email = user?.email ?? null;
	const [available, setAvailable] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const label =
		targetMode === "provider"
			? t("switchToProviderAccount")
			: t("switchToCustomerAccount");

	// Offer the switch only when the other account exists and can be used.
	useEffect(() => {
		if (!userId) return;
		let cancelled = false;
		void buildAuthUser(userId, email, targetMode)
			.then((result) => {
				if (!cancelled) setAvailable(Boolean(result.user));
			})
			.catch((cause: unknown) => {
				console.error("Account role check failed", cause);
			});
		return () => {
			cancelled = true;
		};
	}, [userId, email, targetMode]);

	async function handleSwitch() {
		if (busy) return;
		setBusy(true);
		setError(null);
		try {
			await switchAccount(targetMode);
		} catch (cause) {
			console.error("Account role switch failed", cause);
			setError(t("authErrorGeneric"));
			setBusy(false);
		}
	}

	if (!available) return null;

	return (
		<div className="mt-6">
			<button
				type="button"
				disabled={busy}
				aria-busy={busy}
				onClick={() => void handleSwitch()}
				className="flex min-h-16 w-full items-center gap-4 rounded-xl bg-[#e7efed] px-4 py-4 text-left text-sm font-semibold text-[#173b35] transition-colors hover:bg-[#dce8e5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
			>
				<ArrowLeftRightIcon className="size-5 shrink-0" aria-hidden />
				<span className="min-w-0 flex-1">{label}</span>
				{busy ? (
					<LoaderCircleIcon className="size-5 shrink-0 animate-spin" aria-hidden />
				) : (
					<ChevronRightIcon className="size-5 shrink-0" aria-hidden />
				)}
			</button>
			{error ? (
				<p className="mt-2 text-sm text-destructive" role="alert">
					{error}
				</p>
			) : null}
		</div>
	);
}
