/**
 * Server-side text message. Best-effort: a failed SMS must never fail a payment
 * or refund, so this logs and returns false instead of throwing.
 */
export async function sendServerSms(
	phone: string,
	message: string,
): Promise<boolean> {
	const local = phone.replace(/\D/g, "").replace(/^(251|0)/, "");
	if (!/^[79]\d{8}$/.test(local)) return false;

	const base = (
		process.env.SMS_API_BASE_URL?.trim() || "https://betegna-ai.vercel.app"
	)
		.replace(/\/$/, "")
		.replace(/\/sms$/, "");
	const token = process.env.SMS_API_TOKEN?.trim();

	try {
		const res = await fetch(`${base}/sms/send`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: JSON.stringify({
				recipient: `+251${local}`,
				message,
				callback: "",
			}),
			signal: AbortSignal.timeout(5000),
		});
		if (!res.ok) console.error("sendServerSms failed", res.status);
		return res.ok;
	} catch (e) {
		console.error("sendServerSms", e instanceof Error ? e.message : e);
		return false;
	}
}
