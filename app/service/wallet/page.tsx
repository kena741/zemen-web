"use client";

import { useCallback, useEffect, useState } from "react";

import { ProfileBackLink } from "@/components/provider/profile-back-link";
import { GatewayTopUp } from "@/components/payments/gateway-top-up";
import { PaymentMethodStubs } from "@/components/payments/payment-method-stubs";
import { ServiceLoading } from "@/components/service/service-loading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n";
import { formatAmount, formatDateTime } from "@/services/bookings/types";
import {
	fetchWithdrawals,
	requestCustomerWithdrawal,
} from "@/services/wallet/walletApi";
import type { WithdrawRequest } from "@/services/wallet/types";
import { useAuth } from "@/store/useAuth";
import { useCachedWallet } from "@/store/useCustomerCache";

export default function CustomerWalletPage() {
	const { t } = useLocale();
	const { user } = useAuth();
	const authUserId = user?.id ?? "";
	const customerId = user?.customer?.id ?? user?.id ?? "";
	const { data, loading, error } = useCachedWallet({
		authUserId,
		customerId,
		balanceHint: user?.customer?.walletAmount,
	});
	const [showWithdraw, setShowWithdraw] = useState(false);
	const [amount, setAmount] = useState("");
	const [phone, setPhone] = useState(user?.customer?.phone ?? "");
	const [note, setNote] = useState("");
	const [busy, setBusy] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);
	const [info, setInfo] = useState<string | null>(null);
	const [withdrawals, setWithdrawals] = useState<WithdrawRequest[]>([]);

	const loadWithdrawals = useCallback(async () => {
		if (!customerId) return;
		const res = await fetchWithdrawals({ authUserId, providerId: customerId });
		setWithdrawals(res.withdrawals);
	}, [authUserId, customerId]);

	useEffect(() => {
		if (!customerId) return;
		let cancelled = false;
		void (async () => {
			const res = await fetchWithdrawals({
				authUserId,
				providerId: customerId,
			});
			if (!cancelled) setWithdrawals(res.withdrawals);
		})();
		return () => {
			cancelled = true;
		};
	}, [authUserId, customerId]);

	async function submitWithdraw(e: React.FormEvent) {
		e.preventDefault();
		if (!customerId || busy) return;
		const value = Number(amount);
		if (!(value > 0)) {
			setActionError(t("providerWalletValidAmount"));
			return;
		}
		setBusy(true);
		setActionError(null);
		setInfo(null);
		const res = await requestCustomerWithdrawal({
			customerId,
			authUserId,
			amount: value,
			phone,
			holderName: user?.customer?.fullName || user?.name || "",
			note,
		});
		setBusy(false);
		if (!res.ok) {
			setActionError(res.error ?? "Withdrawal request failed");
			return;
		}
		setInfo(t("customerWithdrawSubmitted"));
		setShowWithdraw(false);
		setAmount("");
		setNote("");
		await loadWithdrawals();
	};

	return (
		<div className="px-4 pt-4 md:px-6 md:pt-8">
			<ProfileBackLink href="/service/profile" label={t("profileTitle")} />
			<h1 className="admin-page-title">{t("walletTitle")}</h1>
			<p className="mt-1 text-sm text-muted-foreground">
				{t("walletSubtitle")}
			</p>

			<div className="mt-5 rounded-xl bg-primary px-5 py-6 text-primary-foreground shadow-sm">
				<p className="text-xs font-medium text-primary-foreground/80">
					{t("walletBalance")}
				</p>
				<p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
					{loading ? "…" : formatAmount(data.balance)}
				</p>
				<Button
					size="sm"
					variant="secondary"
					className="mt-4 border-white/25 bg-white/15 text-white hover:bg-white/25 hover:text-white"
					onClick={() => {
						setShowWithdraw((v) => !v);
						setActionError(null);
						setInfo(null);
					}}
				>
					{showWithdraw ? t("commonCancel") : t("customerWithdraw")}
				</Button>
			</div>

			{actionError || error ? (
				<Alert variant="destructive" className="mt-4">
					<AlertDescription>{actionError || error}</AlertDescription>
				</Alert>
			) : null}
			{info ? (
				<Alert className="mt-4">
					<AlertDescription>{info}</AlertDescription>
				</Alert>
			) : null}

			{showWithdraw ? (
				<form
					onSubmit={(e) => void submitWithdraw(e)}
					className="mt-4 space-y-3 rounded-xl border border-border bg-white p-4 shadow-xs"
				>
					<p className="text-sm font-semibold">{t("customerWithdrawTitle")}</p>
					<p className="text-xs text-muted-foreground">
						{t("customerWithdrawHint")}
					</p>
					<div className="space-y-1.5">
						<Label htmlFor="withdraw-amount">{t("commonAmountEtb")}</Label>
						<Input
							id="withdraw-amount"
							type="number"
							min={1}
							step="0.01"
							max={Math.max(0, data.balance)}
							required
							value={amount}
							onChange={(e) => setAmount(e.target.value)}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="withdraw-phone">
							{t("customerWithdrawPhone")}
						</Label>
						<Input
							id="withdraw-phone"
							type="tel"
							required
							value={phone}
							onChange={(e) => setPhone(e.target.value)}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="withdraw-note">{t("commonNoteOptional")}</Label>
						<Input
							id="withdraw-note"
							value={note}
							onChange={(e) => setNote(e.target.value)}
						/>
					</div>
					<Button type="submit" disabled={busy}>
						{t("providerWalletSubmitRequest")}
					</Button>
				</form>
			) : null}

			<GatewayTopUp
				email={user?.email}
				firstName={user?.customer?.fullName?.split(" ")[0]}
				lastName={user?.customer?.fullName?.split(" ").slice(1).join(" ")}
				phone={user?.customer?.phone}
				userId={customerId}
				accountType="customer"
			/>
			<PaymentMethodStubs />

			{withdrawals.length > 0 ? (
				<section className="mt-6">
					<h2 className="text-sm font-semibold">
						{t("customerWithdrawHistory")}
					</h2>
					<div className="mt-3 rounded-xl bg-white shadow-sm ring-1 ring-black/5">
						{withdrawals.map((w) => (
							<div
								key={w.id}
								className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0"
							>
								<div className="min-w-0">
									<p className="text-sm font-medium">
										{w.bankName || "Telebirr"} · {w.accountNumber}
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										{formatDateTime(w.createdDate)}
									</p>
								</div>
								<div className="text-right">
									<p className="text-sm font-semibold tabular-nums">
										{formatAmount(w.amount)}
									</p>
									<p className="text-xs capitalize text-muted-foreground">
										{w.paymentStatus || "pending"}
									</p>
								</div>
							</div>
						))}
					</div>
				</section>
			) : null}

			<section className="mt-6">
				<h2 className="text-sm font-semibold">{t("walletHistory")}</h2>
				<div className="mt-3 rounded-xl bg-white shadow-sm ring-1 ring-black/5">
					{loading ? (
						<ServiceLoading compact />
					) : data.transactions.length === 0 ? (
						<p className="py-10 text-center text-sm text-muted-foreground">
							{t("walletNoHistory")}
						</p>
					) : (
						data.transactions.map((tx) => (
							<div
								key={tx.id}
								className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0"
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">
										{tx.note || tx.paymentType || t("walletTransaction")}
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										{formatDateTime(tx.createdDate)}
									</p>
								</div>
								<p
									className={`shrink-0 text-sm font-semibold tabular-nums ${
										tx.isCredit ? "text-primary" : "text-foreground"
									}`}
								>
									{tx.isCredit ? "+" : "−"}
									{formatAmount(tx.amount)}
								</p>
							</div>
						))
					)}
				</div>
			</section>
		</div>
	);
}
