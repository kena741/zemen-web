"use client";

import {
	getTelebirrPayMode,
	isTelebirrMiniApp,
	startTelebirrMiniAppPay,
} from "@/lib/telebirr-miniapp";

export type TelebirrPayApiResponse = {
	checkout_url?: string;
	raw_request?: string;
	tx_ref?: string;
	prepay_id?: string;
	mode?: "h5" | "miniapp";
	error?: string;
};

export type LaunchTelebirrPaymentResult =
	| { ok: true; mode: "h5" | "miniapp" }
	| { ok: false; canceled?: boolean; error: string };

export { getTelebirrPayMode, isTelebirrMiniApp };

/**
 * Telebirr H5 paygate returns 60320006 without a Referer.
 * Same-tab assign sends Referer in Safari/desktop; SuperApp WebView keeps `<a>` + origin policy.
 */
function openCheckoutUrl(url: string): void {
	if (!isTelebirrMiniApp()) {
		window.location.assign(url);
		return;
	}
	const a = document.createElement("a");
	a.href = url;
	a.rel = "noopener";
	a.referrerPolicy = "origin";
	a.style.display = "none";
	document.body.appendChild(a);
	a.click();
	a.remove();
}

function donePathFor(
	options: { donePath?: string } | undefined,
	txRef: string,
): string {
	if (options?.donePath) return options.donePath;
	return `/pay/done?purpose=wallet${txRef ? `&tx_ref=${encodeURIComponent(txRef)}` : ""}`;
}

/**
 * After `/api/pay/telebirr` succeeds:
 * - SuperApp (`window.consumerapp`) → `js_fun_start_pay`
 * - Browser → H5 paygate via location / `<a>` click
 *
 * Never open a miniapp (`trade_type=InApp`) checkout URL on the H5 paygate —
 * Telebirr shows "The trade type is not filled in, or it is incorrect."
 * If startPay fails/times out after money may already have cleared, go to
 * /pay/done so queryOrder can still fulfill.
 */
export async function launchTelebirrPayment(
	data: TelebirrPayApiResponse,
	options?: { donePath?: string },
): Promise<LaunchTelebirrPaymentResult> {
	const rawRequest = (data.raw_request ?? "").trim();
	const checkoutUrl = (data.checkout_url ?? "").trim();
	const txRef = (data.tx_ref ?? "").trim();
	const useMiniApp =
		data.mode === "miniapp" || (data.mode == null && isTelebirrMiniApp());

	if (useMiniApp) {
		if (!rawRequest) {
			// InApp preOrder cannot be opened on H5 paygate. Verify if we have a ref.
			if (txRef) {
				console.warn(
					"[telebirr] miniapp missing raw_request; verifying via /pay/done",
					{ txRef },
				);
				window.location.href = donePathFor(options, txRef);
				return { ok: true, mode: "miniapp" };
			}
			return { ok: false, error: "Missing Telebirr rawRequest for mini app" };
		}

		console.info("[telebirr] miniapp launch", {
			txRef: txRef || null,
			rawLen: rawRequest.length,
			rawPrefix: rawRequest.slice(0, 48),
			hasBridge: isTelebirrMiniApp(),
		});

		const result = await startTelebirrMiniAppPay(rawRequest);
		if (result.canceled) {
			return { ok: false, canceled: true, error: result.message || "Canceled" };
		}

		const done = donePathFor(options, txRef);
		if (!result.ok) {
			// Callback miss / timeout often happens AFTER Telebirr already charged.
			// Old H5 fallback used the InApp checkout URL → "trade type … incorrect".
			console.warn("[telebirr] startPay inconclusive; verifying via /pay/done", {
				message: result.message,
				txRef: txRef || null,
			});
			window.location.href = done;
			return { ok: true, mode: "miniapp" };
		}

		window.location.href = done;
		return { ok: true, mode: "miniapp" };
	}

	if (!checkoutUrl) {
		return { ok: false, error: "Missing Telebirr checkout URL" };
	}
	openCheckoutUrl(checkoutUrl);
	return { ok: true, mode: "h5" };
}
