"use client";

import { useEffect, useState } from "react";

import { TelebirrCheckout } from "@/components/payments/telebirr-checkout";
import { useLocale } from "@/lib/i18n";
import {
	fetchPaymentMethodsConfig,
	type PaymentMethodsConfig,
} from "@/services/config/paymentConfigApi";

export function GatewayTopUp({
	email,
	firstName,
	lastName,
	phone,
	userId,
	accountType = "customer",
	returnPath,
}: {
	email?: string | null;
	firstName?: string | null;
	lastName?: string | null;
	phone?: string | null;
	userId: string;
	accountType?: "customer" | "provider";
	returnPath?: string;
}) {
	const { t } = useLocale();
	const [config, setConfig] = useState<PaymentMethodsConfig | null>(null);

	useEffect(() => {
		void fetchPaymentMethodsConfig().then(setConfig);
	}, []);

	const showTelebirr = config?.telebirrEnabled !== false;

	return (
		<div className="mt-4 space-y-3">
			{accountType === "provider" ? (
				<p className="text-xs text-muted-foreground">
					{t("providerTelebirrPayHint")}
				</p>
			) : null}
			{showTelebirr ? (
				<TelebirrCheckout
					email={email}
					firstName={firstName}
					lastName={lastName}
					phone={phone}
					purpose="wallet"
					accountType={accountType}
					userId={userId}
					returnPath={returnPath}
					showAmountInput
					label={accountType === "customer" ? t("walletDeposit") : undefined}
					className="mt-0"
				/>
			) : null}
		</div>
	);
}
