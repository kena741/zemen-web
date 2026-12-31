import type { SupabaseClient } from "@supabase/supabase-js";

export type WalletOwner =
	| { type: "provider"; id: string }
	| { type: "customer"; id: string };

const WALLET_COLUMN = {
	provider: { table: "provider", column: "walletAmount" },
	customer: { table: "customer", column: "wallet_amount" },
} as const;

export type WalletAdjustResult = {
	ok: boolean;
	balance: number | null;
	error: string | null;
};

/**
 * Change a wallet balance with compare-and-swap so concurrent payouts,
 * refunds, credits, and rollbacks cannot overwrite each other.
 */
export async function adjustWalletBalance(
	admin: SupabaseClient,
	owner: WalletOwner,
	delta: number,
): Promise<WalletAdjustResult> {
	const { table, column } = WALLET_COLUMN[owner.type];
	for (let attempt = 0; attempt < 5; attempt++) {
		const { data: row, error: readErr } = await admin
			.from(table)
			.select(column)
			.eq("id", owner.id)
			.maybeSingle();
		if (readErr) return { ok: false, balance: null, error: readErr.message };
		if (!row) {
			return {
				ok: false,
				balance: null,
				error:
					owner.type === "provider"
						? "Provider not found"
						: "Customer wallet not found.",
			};
		}

		const currentRaw = (row as Record<string, unknown>)[column];
		const current = Number(currentRaw ?? 0) || 0;
		const next = Math.round((current + delta) * 100) / 100;
		if (next < 0) {
			return {
				ok: false,
				balance: current,
				error: `Amount exceeds available wallet balance (${current.toFixed(2)} ETB)`,
			};
		}

		let query = admin
			.from(table)
			.update({ [column]: next.toFixed(2) })
			.eq("id", owner.id);
		query =
			currentRaw == null ? query.is(column, null) : query.eq(column, currentRaw);
		const { data: updated, error: writeErr } = await query
			.select(column)
			.maybeSingle();
		if (writeErr) return { ok: false, balance: null, error: writeErr.message };
		if (updated) return { ok: true, balance: next, error: null };
	}
	return {
		ok: false,
		balance: null,
		error: "Wallet changed during update. Try again.",
	};
}
