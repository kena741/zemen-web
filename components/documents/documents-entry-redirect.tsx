"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { AppLoading } from "@/components/ui/app-loading";
import { selectAuthSessionPending } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import { useAuth } from "@/store/useAuth";

/** Notification links use `/documents` and `/document-delivery` for both roles. */
export function DocumentsEntryRedirect({ query }: { query: string }) {
	const router = useRouter();
	const { user, mode } = useAuth();
	const sessionPending = useAppSelector(selectAuthSessionPending);

	useEffect(() => {
		if (sessionPending) return;
		const appMode = user?.mode ?? mode;
		const target =
			appMode === "provider" ? "/provider/documents" : "/service/documents";
		router.replace(`${target}${query ? `?${query}` : ""}`);
	}, [sessionPending, user, mode, query, router]);

	return (
		<div className="flex min-h-svh items-center justify-center">
			<AppLoading className="min-h-0" />
		</div>
	);
}
