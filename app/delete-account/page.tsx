import type { Metadata } from "next";
import Link from "next/link";

import { MarketingShell } from "@/components/marketing/site-chrome";
import { OPERATOR_NAME, WHATSAPP_DISPLAY, WHATSAPP_URL } from "@/lib/marketing";
import { buildPageMetadata } from "@/lib/seo-services";

// Google Play "account deletion" web link for com.zemen.service.
export const metadata: Metadata = buildPageMetadata({
	title: "Delete your Zemen Service account",
	description: `How to ask ${OPERATOR_NAME} to delete your Zemen Service account and data.`,
	path: "/delete-account",
});

const SUPPORT_EMAIL = "support@zemenservice.com";
const linkClass = "font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary";

export default function DeleteAccountPage() {
	return (
		<MarketingShell>
			<main className="bg-white">
				<div className="mx-auto max-w-2xl px-4 py-12 text-[17px] leading-relaxed text-[#3d5240] sm:px-6 sm:py-16">
					<h1 className="text-[clamp(1.85rem,4vw,2.75rem)] font-bold leading-tight tracking-tight text-foreground">
						Delete your Zemen Service account
					</h1>
					<p className="mt-4">
						Zemen Service is run by {OPERATOR_NAME}. You can ask us to delete
						your account and the data linked to it. You do not need to install
						the app.
					</p>

					<h2 className="mt-10 text-2xl font-bold tracking-tight text-foreground">
						Request deletion by email
					</h2>
					<p className="mt-3">
						Email{" "}
						<a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20Zemen%20Service%20account`} className={linkClass}>
							{SUPPORT_EMAIL}
						</a>{" "}
						with the subject &ldquo;Delete my Zemen Service account&rdquo;.
						Include the phone number or email on your account, and say whether
						it is a customer or provider account. We may contact you to confirm
						that the account is yours. Never send your password.
					</p>
					<p className="mt-3">
						You can also message us on{" "}
						<a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
							WhatsApp {WHATSAPP_DISPLAY}
						</a>
						.
					</p>

					<h2 className="mt-10 text-2xl font-bold tracking-tight text-foreground">
						Delete a customer account yourself
					</h2>
					<ol className="mt-3 list-decimal space-y-1.5 pl-5">
						<li>
							<Link href="/login?mode=service" className={linkClass}>Sign in</Link> on this website.
						</li>
						<li>Open your profile.</li>
						<li>Choose &ldquo;Delete account&rdquo; and confirm.</li>
					</ol>

					<h2 className="mt-10 text-2xl font-bold tracking-tight text-foreground">
						What happens to your data
					</h2>
					<p className="mt-3">
						We delete your account and profile information. We may keep some
						records, such as payment records, where the law requires it. See our{" "}
						<Link href="/legal/privacy" className={linkClass}>privacy policy</Link>.
					</p>
				</div>
			</main>
		</MarketingShell>
	);
}
