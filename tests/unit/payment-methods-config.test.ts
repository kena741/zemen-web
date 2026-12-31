import { describe, expect, it } from "vitest";
import { paymentMethodsFromSettingsList } from "@/services/config/paymentConfigApi";

describe("paymentMethodsFromSettingsList", () => {
	it("maps staging BE paymentMethods list", () => {
		const cfg = paymentMethodsFromSettingsList([
			"chapa",
			"telebirr",
			"wallet",
			"cash",
		]);
		expect(cfg.chapaEnabled).toBe(true);
		expect(cfg.telebirrEnabled).toBe(true);
		expect(cfg.flutterWaveEnabled).toBe(false);
	});

	it("defaults telebirr when list empty", () => {
		const cfg = paymentMethodsFromSettingsList([]);
		expect(cfg.telebirrEnabled).toBe(true);
		expect(cfg.chapaEnabled).toBe(false);
	});
});
