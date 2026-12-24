"use client";

import { useEffect } from "react";

import { scanRecurringCycleDue } from "@/services/recurring/recurringApi";
import { useAuth } from "@/store/useAuth";

export function RecurringCycleScan() {
	const { user } = useAuth();

	useEffect(() => {
		if (user?.mode !== "service") return;
		void scanRecurringCycleDue().catch((error: unknown) => {
			console.error("Recurring cycle reminder scan failed", error);
		});
	}, [user?.id, user?.mode]);

	return null;
}
