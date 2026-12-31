import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/telebirr", () => ({
	loadTelebirrConfig: vi.fn(async () => null),
	refundTelebirrOrder: vi.fn(async () => ({
		ok: false,
		status: "",
		refundOrderId: null,
		error: "not used",
	})),
}));

vi.mock("@/services/notifications/serverNotify", () => ({
	createServerNotification: vi.fn(async () => true),
}));

import { refundBookingToWallet } from "@/services/payments/bookingRefundServer";
import { adjustWalletBalance } from "@/services/wallet/walletAdjustServer";

type Row = Record<string, unknown>;
type FakeError = { code?: string; message: string };

type FakeTable = {
	rows: Row[];
	failInsert?: FakeError;
	onUpdate?: (table: FakeTable) => void;
};

/** Small in-memory Supabase query builder for the calls these helpers make. */
function createAdmin(tables: Record<string, FakeTable>) {
	const from = (name: string) => {
		const table = tables[name] ?? { rows: [] };
		const filters: Array<(row: Row) => boolean> = [];
		let action: "select" | "insert" | "update" | "delete" = "select";
		let payload: Row | null = null;
		let limit: number | null = null;

		const run = (): { data: Row[] | null; error: FakeError | null } => {
			if (action === "select") {
				let rows = table.rows.filter((row) =>
					filters.every((filter) => filter(row)),
				);
				if (limit !== null) rows = rows.slice(0, limit);
				return { data: rows.map((row) => ({ ...row })), error: null };
			}
			if (action === "insert") {
				if (table.failInsert) return { data: null, error: table.failInsert };
				table.rows.push({ ...(payload ?? {}) });
				return { data: null, error: null };
			}
			if (action === "update") {
				table.onUpdate?.(table);
				const matched = table.rows.filter((row) =>
					filters.every((filter) => filter(row)),
				);
				for (const row of matched) Object.assign(row, payload ?? {});
				return {
					data: matched.map((row) => ({ ...row })),
					error: null,
				};
			}
			const matched = table.rows.filter((row) =>
				filters.every((filter) => filter(row)),
			);
			table.rows = table.rows.filter((row) => !matched.includes(row));
			return { data: matched, error: null };
		};

		const builder = {
			select: () => builder,
			insert: (row: Row) => {
				action = "insert";
				payload = row;
				return builder;
			},
			update: (row: Row) => {
				action = "update";
				payload = row;
				return builder;
			},
			delete: () => {
				action = "delete";
				return builder;
			},
			eq: (column: string, value: unknown) => {
				filters.push((row) => row[column] === value);
				return builder;
			},
			is: (column: string, value: unknown) => {
				filters.push((row) => (row[column] ?? null) === value);
				return builder;
			},
			or: () => builder,
			limit: (count: number) => {
				limit = count;
				return builder;
			},
			maybeSingle: async () => {
				const { data, error } = run();
				if (error) return { data: null, error };
				return { data: data?.[0] ?? null, error: null };
			},
			then: (
				resolve: (value: { data: Row[] | null; error: FakeError | null }) => unknown,
				reject?: (reason: unknown) => unknown,
			) => Promise.resolve(run()).then(resolve, reject),
		};

		return builder;
	};
	return { from } as unknown as SupabaseClient;
}

describe("adjustWalletBalance compare-and-swap", () => {
	it("retries after a concurrent change and uses the right wallet column", async () => {
		let conflicted = false;
		const tables: Record<string, FakeTable> = {
			provider: {
				rows: [{ id: "p1", walletAmount: "100.00" }],
				onUpdate: (table) => {
					if (conflicted) return;
					conflicted = true;
					table.rows[0]!.walletAmount = "150.00";
				},
			},
			customer: { rows: [{ id: "c1", wallet_amount: "10.00" }] },
		};
		const admin = createAdmin(tables);

		const provider = await adjustWalletBalance(
			admin,
			{ type: "provider", id: "p1" },
			20,
		);
		expect(provider).toEqual({ ok: true, balance: 170, error: null });
		expect(tables.provider!.rows[0]!.walletAmount).toBe("170.00");

		const tooMuch = await adjustWalletBalance(
			admin,
			{ type: "customer", id: "c1" },
			-50,
		);
		expect(tooMuch.ok).toBe(false);
		expect(tooMuch.balance).toBe(10);

		const customer = await adjustWalletBalance(
			admin,
			{ type: "customer", id: "c1" },
			2.5,
		);
		expect(customer).toEqual({ ok: true, balance: 12.5, error: null });
		expect(tables.customer!.rows[0]!.wallet_amount).toBe("12.50");
	});
});

describe("refundBookingToWallet claim path", () => {
	const bookingRow = {
		customer_id: "cust-1",
		paymentCompleted: true,
		paymentType: "wallet",
		totalAmount: 100,
		subTotal: 100,
	};

	function setup(failInsert?: FakeError) {
		const tables: Record<string, FakeTable> = {
			wallet_transaction: {
				rows: [
					{
						id: "debit-1",
						transactionId: "b1",
						type: "customer",
						isCredit: false,
						amount: "100.00",
						userId: "user-1",
						paymentType: "wallet",
					},
				],
				failInsert,
			},
			customer: {
				rows: [
					{ id: "cust-1", user_id: "user-1", wallet_amount: "10.00" },
				],
			},
		};
		return { tables, admin: createAdmin(tables) };
	}

	it("credits once and returns alreadyRefunded on the next call", async () => {
		const { tables, admin } = setup();

		const first = await refundBookingToWallet({
			admin,
			bookingId: "b1",
			bookingRow,
		});
		expect(first).toMatchObject({
			ok: true,
			refunded: 100,
			newBalance: 110,
			method: "wallet",
		});
		expect(tables.customer!.rows[0]!.wallet_amount).toBe("110.00");
		const claim = tables.wallet_transaction!.rows.find(
			(row) => row.transactionId === "booking-refund:b1",
		);
		expect(claim?.isCredit).toBe(true);

		const second = await refundBookingToWallet({
			admin,
			bookingId: "b1",
			bookingRow,
		});
		expect(second).toMatchObject({
			ok: true,
			refunded: 0,
			newBalance: 110,
			alreadyRefunded: true,
		});
		expect(tables.customer!.rows[0]!.wallet_amount).toBe("110.00");
	});

	it("does not credit when the claim row already exists", async () => {
		const { tables, admin } = setup({
			code: "23505",
			message: "duplicate key value violates unique constraint",
		});

		const result = await refundBookingToWallet({
			admin,
			bookingId: "b1",
			bookingRow,
		});
		expect(result).toMatchObject({
			ok: true,
			refunded: 0,
			newBalance: 10,
			method: "none",
			alreadyRefunded: true,
		});
		expect(tables.customer!.rows[0]!.wallet_amount).toBe("10.00");
	});
});
