import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";
import { parseObjectValue } from "@/lib/chapa";

export interface TelebirrConfig {
	enable?: boolean;
	name?: string;
}

export interface FlutterWaveConfig {
	isActive?: boolean;
	enable?: boolean;
	name?: string;
	publicKey?: string;
}

export interface PaymentMethodsConfig {
	chapaEnabled: boolean;
	telebirrEnabled: boolean;
	flutterWaveEnabled: boolean;
	telebirrName: string;
	flutterWaveName: string;
}

interface PaymentSettingsOut {
	chapaPublicKey?: string;
	isTest?: boolean;
	currency?: string;
	paymentMethods?: string[];
}

const FALLBACK: PaymentMethodsConfig = {
	chapaEnabled: false,
	telebirrEnabled: true,
	flutterWaveEnabled: false,
	telebirrName: "Telebirr",
	flutterWaveName: "Flutterwave",
};

/** Map staging `/payments/settings`.paymentMethods → UI toggles. */
export function paymentMethodsFromSettingsList(
	methods: string[] | undefined,
): PaymentMethodsConfig {
	const set = new Set((methods ?? []).map((m) => m.trim().toLowerCase()));
	return {
		chapaEnabled: set.has("chapa"),
		telebirrEnabled: set.has("telebirr") || set.size === 0,
		flutterWaveEnabled: set.has("flutterwave") || set.has("flutter_wave"),
		telebirrName: "Telebirr",
		flutterWaveName: "Flutterwave",
	};
}

export async function fetchPaymentMethodsConfig(): Promise<PaymentMethodsConfig> {
	if (isBackendMode()) {
		try {
			const cfg = await apiFetch<PaymentSettingsOut>("/payments/settings");
			return paymentMethodsFromSettingsList(cfg.paymentMethods);
		} catch {
			return FALLBACK;
		}
	}

	try {
		const { data } = await getSupabase()
			.from("app_settings")
			.select("data")
			.eq("id", "payment")
			.maybeSingle();
		const root = parseObjectValue(data?.data);
		const telebirr = (root.telebirr ?? {}) as TelebirrConfig;
		const flutterWave = (root.flutterWave ??
			root.flutterwave ??
			{}) as FlutterWaveConfig;

		return {
			chapaEnabled: false,
			telebirrEnabled: telebirr.enable !== false,
			flutterWaveEnabled:
				(flutterWave.isActive === true || flutterWave.enable === true) &&
				Boolean(String(flutterWave.publicKey ?? "").trim()),
			telebirrName: telebirr.name?.trim() || "Telebirr",
			flutterWaveName: flutterWave.name?.trim() || "Flutterwave",
		};
	} catch {
		return FALLBACK;
	}
}
