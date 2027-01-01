import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import {
	mapWalletTxRow,
	mapWithdrawRow,
	type WalletTransaction,
	type WithdrawRequest,
} from "./types";

function ownerIds(authUserId: string, providerId: string | null): string[] {
	const ids = new Set<string>();
	if (authUserId) ids.add(authUserId);
	if (providerId) ids.add(providerId);
	return [...ids];
}

export async function fetchWalletBalance(
	providerId: string,
): Promise<{ balance: number; error: string | null }> {
	if (isBackendMode()) {
		try {
			const row = await apiFetch<{ balance?: number; walletAmount?: string }>(
				"/wallet/balance",
				{ auth: true },
			);
			return {
				balance: Number(row.balance ?? row.walletAmount ?? 0) || 0,
				error: null,
			};
		} catch (e) {
			return {
				balance: 0,
				error: e instanceof Error ? e.message : "Failed to load balance",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("provider")
		.select("walletAmount")
		.eq("id", providerId)
		.maybeSingle();

	if (error) {
		console.error("fetchWalletBalance", error);
		return { balance: 0, error: error.message };
	}
	return {
		balance: Number(data?.walletAmount ?? 0) || 0,
		error: null,
	};
}

export async function fetchWalletTransactions(params: {
	authUserId: string;
	providerId: string | null;
	type?: "provider" | "customer";
}): Promise<{ transactions: WalletTransaction[]; error: string | null }> {
	if (isBackendMode()) {
		try {
			const page = await apiFetch<
				{ items?: Record<string, unknown>[] } | Record<string, unknown>[]
			>("/wallet/transactions", { auth: true });
			const rows = Array.isArray(page) ? page : (page.items ?? []);
			return {
				transactions: rows.map((row) => mapWalletTxRow(row)),
				error: null,
			};
		} catch (e) {
			return {
				transactions: [],
				error: e instanceof Error ? e.message : "Failed to load transactions",
			};
		}
	}

	const ids = ownerIds(params.authUserId, params.providerId);
	if (!ids.length) return { transactions: [], error: "Missing user id" };

	const { data, error } = await getSupabase()
		.from("wallet_transaction")
		.select("*")
		.in("userId", ids)
		.eq("type", params.type ?? "provider")
		.order("createdDate", { ascending: false });

	if (error) {
		console.error("fetchWalletTransactions", error);
		return { transactions: [], error: error.message };
	}

	return {
		transactions: (data ?? []).map((row) =>
			mapWalletTxRow(row as Record<string, unknown>),
		),
		error: null,
	};
}

export async function fetchWithdrawals(params: {
	authUserId: string;
	providerId: string | null;
}): Promise<{ withdrawals: WithdrawRequest[]; error: string | null }> {
	if (isBackendMode()) {
		try {
			const page = await apiFetch<
				{ items?: Record<string, unknown>[] } | Record<string, unknown>[]
			>("/wallet/withdrawals", { auth: true });
			const rows = Array.isArray(page) ? page : (page.items ?? []);
			return {
				withdrawals: rows.map((row) => mapWithdrawRow(row)),
				error: null,
			};
		} catch (e) {
			return {
				withdrawals: [],
				error: e instanceof Error ? e.message : "Failed to load withdrawals",
			};
		}
	}

	const ids = ownerIds(params.authUserId, params.providerId);
	if (!ids.length) return { withdrawals: [], error: "Missing user id" };

	const { data, error } = await getSupabase()
		.from("withdrawal_history")
		.select("*")
		.in("providerId", ids)
		.order("createdDate", { ascending: false });

	if (error) {
		console.error("fetchWithdrawals", error);
		return { withdrawals: [], error: error.message };
	}

	return {
		withdrawals: (data ?? []).map((row) =>
			mapWithdrawRow(row as Record<string, unknown>),
		),
		error: null,
	};
}

function isPendingWithdrawalStatus(status: unknown): boolean {
	const s = String(status ?? "pending").trim().toLowerCase();
	return s === "pending" || s === "" || s === "hold";
}

export function resolveCustomerWithdrawalWallet(
	customerByAuthId: { id?: unknown; wallet_amount?: unknown } | null,
	customerByProfileId: { id?: unknown; wallet_amount?: unknown } | null,
	fallbackCustomerId: string,
): { ownerId: string; balance: number } | null {
	const customer = customerByAuthId ?? customerByProfileId;
	if (!customer) return null;
	const balance = Number(customer.wallet_amount ?? 0);
	return {
		ownerId: String(customer.id ?? fallbackCustomerId),
		balance: Number.isFinite(balance) ? balance : 0,
	};
}

export async function requestWithdrawal(params: {
	providerId: string;
	amount: number;
	note?: string;
	paymentMethodId: string;
	holderName: string;
	bankName: string;
	accountNumber: string;
	swiftCode?: string | null;
}): Promise<{ ok: boolean; error: string | null; updatedPending?: boolean }> {
	if (params.amount <= 0) {
		return { ok: false, error: "Enter a valid amount" };
	}

	if (isBackendMode()) {
		try {
			await apiFetch("/wallet/withdrawals", {
				method: "POST",
				auth: true,
				body: {
					amount: params.amount,
					paymentMethodId: params.paymentMethodId,
					note: params.note?.trim() || null,
				},
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Withdrawal failed",
			};
		}
	}

	const supabase = getSupabase();
	const { data: provider, error: balErr } = await supabase
		.from("provider")
		.select("walletAmount")
		.eq("id", params.providerId)
		.maybeSingle();

	if (balErr) return { ok: false, error: balErr.message };
	const balance = Number(provider?.walletAmount ?? 0) || 0;

	const { data: recentRows, error: pendingErr } = await supabase
		.from("withdrawal_history")
		.select("id, amount, note, paymentStatus")
		.eq("providerId", params.providerId)
		.order("createdDate", { ascending: false })
		.limit(20);

	if (pendingErr) return { ok: false, error: pendingErr.message };

	const pending = (recentRows ?? []).find((row) =>
		isPendingWithdrawalStatus(
			(row as Record<string, unknown>).paymentStatus,
		),
	) as { id: string; amount?: unknown; note?: unknown } | undefined;

	const pendingAmount = Number(pending?.amount ?? 0) || 0;
	const totalAmount = pending ? pendingAmount + params.amount : params.amount;

	// ponytail: request is queue-only; admin deducts wallet on approval
	if (totalAmount > balance) {
		return {
			ok: false,
			error:
				balance <= 0
					? "No wallet balance"
					: `Amount exceeds wallet balance (${balance.toFixed(2)} ETB)`,
		};
	}

	const noteTrimmed = params.note?.trim() || "";
	const existingNote = String(pending?.note ?? "").trim();
	const nextNote = noteTrimmed
		? existingNote
			? `${existingNote} · ${noteTrimmed}`
			: noteTrimmed
		: existingNote || null;

	const bankFields = {
		paymentMethodId: params.paymentMethodId,
		holderName: params.holderName,
		bankName: params.bankName,
		accountNumber: params.accountNumber,
		swiftCode: params.swiftCode ?? null,
	};

	if (pending?.id) {
		const { error } = await supabase
			.from("withdrawal_history")
			.update({
				amount: String(totalAmount),
				note: nextNote,
				paymentStatus: "pending",
				...bankFields,
			})
			.eq("id", pending.id);
		if (error) return { ok: false, error: error.message };
		return { ok: true, error: null, updatedPending: true };
	}

	const id = crypto.randomUUID();
	const { error } = await supabase.from("withdrawal_history").insert({
		id,
		providerId: params.providerId,
		amount: String(params.amount),
		note: noteTrimmed || null,
		paymentStatus: "pending",
		...bankFields,
		createdDate: new Date().toISOString(),
	});

	if (error) return { ok: false, error: error.message };
	return { ok: true, error: null, updatedPending: false };
}

/** Customer withdrawal request to Telebirr (item 14). Queue-only; admin pays out. */
export async function requestCustomerWithdrawal(params: {
	customerId: string;
	authUserId: string;
	amount: number;
	phone: string;
	holderName: string;
	note?: string;
}): Promise<{ ok: boolean; error: string | null }> {
	if (!(params.amount > 0)) {
		return { ok: false, error: "Enter a valid amount" };
	}
	const phone = params.phone.trim();
	if (!phone) {
		return { ok: false, error: "Enter your Telebirr phone number" };
	}
	if (isBackendMode()) {
		try {
			const holder = params.holderName.trim();
			const note = params.note?.trim();
			await apiFetch("/wallet/withdrawals", {
				method: "POST",
				auth: true,
				body: {
					amount: params.amount,
					paymentMethodId: null,
					note: [
						`Telebirr payout to ${phone}`,
						holder,
						note,
					]
						.filter(Boolean)
						.join(" · "),
				},
			});
			return { ok: true, error: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Withdrawal failed",
			};
		}
	}
	const supabase = getSupabase();
	const { data: customer, error: balErr } = await supabase
		.from("customer")
		.select("id, wallet_amount")
		.eq("id", params.customerId)
		.maybeSingle();
	if (balErr) return { ok: false, error: balErr.message };
	let customerByAuthId: { id?: unknown; wallet_amount?: unknown } | null = null;
	const customerByProfileId = customer as
		| { id?: unknown; wallet_amount?: unknown }
		| null;
	if (params.authUserId) {
		const { data, error } = await supabase
			.from("customer")
			.select("id, wallet_amount")
			.eq("user_id", params.authUserId)
			.maybeSingle();
		if (error) return { ok: false, error: error.message };
		customerByAuthId = data as
			| { id?: unknown; wallet_amount?: unknown }
			| null;
	}
	const wallet = resolveCustomerWithdrawalWallet(
		customerByAuthId,
		customerByProfileId,
		params.customerId,
	);
	if (!wallet) {
		return { ok: false, error: "Customer wallet was not found." };
	}
	const { ownerId, balance } = wallet;

	const { data: recentRows, error: pendingErr } = await supabase
		.from("withdrawal_history")
		.select("amount, paymentStatus")
		.eq("providerId", ownerId)
		.order("createdDate", { ascending: false })
		.limit(20);
	if (pendingErr) return { ok: false, error: pendingErr.message };
	const pendingTotal = (recentRows ?? []).reduce((sum, row) => {
		const r = row as { amount?: unknown; paymentStatus?: unknown };
		return isPendingWithdrawalStatus(r.paymentStatus)
			? sum + (Number(r.amount ?? 0) || 0)
			: sum;
	}, 0);
	if (params.amount + pendingTotal > balance) {
		return {
			ok: false,
			error: `Amount exceeds available wallet balance (${balance.toFixed(2)} ETB)`,
		};
	}

	const { error } = await supabase.from("withdrawal_history").insert({
		id: crypto.randomUUID(),
		providerId: ownerId,
		amount: String(params.amount),
		note: params.note?.trim() || null,
		paymentStatus: "pending",
		paymentMethodId: "telebirr",
		holderName: params.holderName,
		bankName: "Telebirr",
		accountNumber: phone,
		swiftCode: null,
		createdDate: new Date().toISOString(),
	});
	if (error) return { ok: false, error: error.message };
	return { ok: true, error: null };
}

/** Provider Telebirr payout. Debits the wallet through the server route. */
export async function requestProviderTelebirrWithdrawal(params: {
	amount: number;
	phone: string;
	note?: string;
}): Promise<{
	ok: boolean;
	error: string | null;
	balance?: number;
	paymentOrderId?: string | null;
}> {
	if (isBackendMode()) {
		try {
			await apiFetch("/wallet/withdrawals", {
				method: "POST",
				auth: true,
				body: {
					amount: params.amount,
					paymentMethodId: null,
					note:
						params.note?.trim() || `Telebirr payout to ${params.phone}`,
				},
			});
			return { ok: true, error: null, paymentOrderId: null };
		} catch (e) {
			return {
				ok: false,
				error: e instanceof Error ? e.message : "Payout failed",
			};
		}
	}

	try {
		const { data } = await getSupabase().auth.getSession();
		const token = data.session?.access_token;
		if (!token) return { ok: false, error: "Please sign in again." };

		const res = await fetch("/api/wallet/provider-withdraw-telebirr", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${token}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(params),
		});
		const json = (await res.json()) as {
			ok?: boolean;
			error?: string;
			balance?: number;
			paymentOrderId?: string | null;
		};
		if (!res.ok) {
			return { ok: false, error: json.error ?? "Payout failed" };
		}
		return {
			ok: true,
			error: null,
			balance: json.balance,
			paymentOrderId: json.paymentOrderId ?? null,
		};
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Payout failed",
		};
	}
}

/** Restore funds when admin rejected after deducting (debit row present). */
export async function restorePrematureWithdrawalDeducts(): Promise<{
	refunded: number;
	error: string | null;
}> {
	if (isBackendMode()) {
		// ponytail: backend owns wallet correction; no Next refund route in API mode
		return { refunded: 0, error: null };
	}

	try {
		const { data } = await getSupabase().auth.getSession();
		const token = data.session?.access_token;
		if (!token) return { refunded: 0, error: null };

		const res = await fetch("/api/wallet/refund-rejected", {
			method: "POST",
			headers: { Authorization: `Bearer ${token}` },
		});
		const json = (await res.json()) as {
			refunded?: number;
			error?: string;
		};
		if (!res.ok) {
			return { refunded: 0, error: json.error ?? "Restore failed" };
		}
		return { refunded: Number(json.refunded ?? 0) || 0, error: null };
	} catch (e) {
		return {
			refunded: 0,
			error: e instanceof Error ? e.message : "Restore failed",
		};
	}
}
