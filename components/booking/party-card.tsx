"use client";

import Link from "next/link";
import { MailIcon, MessageSquareIcon, PhoneIcon } from "lucide-react";

import { UserAvatar } from "@/components/ui/user-avatar";

/** The other side of a booking: provider for customers, customer for providers. */
export function PartyCard({
	title,
	name,
	image,
	phone,
	email,
	messageHref,
	messageLabel,
}: {
	title: string;
	name: string;
	image?: string | null;
	phone?: string | null;
	email?: string | null;
	messageHref?: string | null;
	messageLabel: string;
}) {
	// Phone-only accounts carry a generated address that nobody can write to.
	const realEmail = email && !email.endsWith("@phone.zemen.app") ? email : null;

	return (
		<section className="space-y-2">
			<h2 className="text-[16px] font-bold text-foreground">{title}</h2>
			<div className="rounded-xl bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
				<div className="flex items-center gap-3">
					<UserAvatar src={image} name={name} />
					<div className="min-w-0 flex-1">
						<p className="truncate text-[15px] font-bold">{name}</p>
						{phone ? (
							<a
								href={`tel:${phone.replace(/\s+/g, "")}`}
								className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground"
							>
								<PhoneIcon className="size-3.5 shrink-0" aria-hidden />
								{phone}
							</a>
						) : null}
						{realEmail ? (
							<a
								href={`mailto:${realEmail}`}
								className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground"
							>
								<MailIcon className="size-3.5 shrink-0" aria-hidden />
								<span className="truncate">{realEmail}</span>
							</a>
						) : null}
					</div>
					{messageHref ? (
						<Link
							href={messageHref}
							aria-label={messageLabel}
							className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
						>
							<MessageSquareIcon className="size-5" aria-hidden />
						</Link>
					) : null}
				</div>
			</div>
		</section>
	);
}
