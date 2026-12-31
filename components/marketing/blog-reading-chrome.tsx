"use client";

import Link from "next/link";
import { ArrowRightIcon, PhoneIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { SHORT_CODE } from "@/lib/marketing";
import { cn } from "@/lib/utils";

export type BlogTocItem = { id: string; text: string };

export function BlogReadingProgress() {
	const [progress, setProgress] = useState(0);

	useEffect(() => {
		const onScroll = () => {
			const el = document.documentElement;
			const max = el.scrollHeight - el.clientHeight;
			setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
		};
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	return (
		<div
			className="pointer-events-none fixed inset-x-0 h-0.5"
			style={{
				top: "calc(4rem + env(safe-area-inset-top, 0px))",
				backgroundColor: "#e8eee6",
				zIndex: 60,
			}}
			aria-hidden
		>
			<div
				className="h-full"
				style={{
					width: `${progress * 100}%`,
					backgroundColor: "#174309",
					transition: "width 150ms ease-out",
				}}
			/>
		</div>
	);
}

export function BlogArticleAside({
	items,
	booking,
}: {
	items: BlogTocItem[];
	booking: { href: string; label: string };
}) {
	const [active, setActive] = useState(items[0]?.id ?? "");
	const ids = useMemo(() => items.map((i) => i.id), [items]);

	useEffect(() => {
		if (ids.length === 0) return;
		const nodes = ids
			.map((id) => document.getElementById(id))
			.filter((n): n is HTMLElement => Boolean(n));
		if (nodes.length === 0) return;

		const obs = new IntersectionObserver(
			(entries) => {
				const visible = entries
					.filter((e) => e.isIntersecting)
					.sort((a, b) => b.intersectionRatio - a.intersectionRatio);
				const id = visible[0]?.target.id;
				if (id) setActive(id);
			},
			{ rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.25, 0.5, 1] },
		);
		nodes.forEach((n) => obs.observe(n));
		return () => obs.disconnect();
	}, [ids]);

	return (
		<aside className="hidden lg:block">
			<div className="sticky top-28 space-y-8">
				{items.length >= 2 ? (
					<nav aria-label="In this article">
						<p className="text-sm font-semibold text-[#0f1a0c]">In this article</p>
						<ol className="mt-3 space-y-2.5 border-t border-[#e4ece0] pt-3">
							{items.map((item) => (
								<li key={item.id}>
									<a
										href={`#${item.id}`}
										className={cn(
											"block text-sm leading-snug transition",
											active === item.id
												? "font-semibold text-[#174309]"
												: "text-[#5a6b54] hover:text-[#174309]",
										)}
									>
										{item.text}
									</a>
								</li>
							))}
						</ol>
					</nav>
				) : null}

				<div className="rounded-2xl border border-[#e4ece0] bg-[#f4f8f1] p-5">
					<p className="text-sm font-semibold text-[#0f1a0c]">Need help at home?</p>
					<p className="mt-1.5 text-sm leading-relaxed text-[#52634c]">
						Book verified professionals in Addis Ababa.
					</p>
					<Link
						href={booking.href}
						className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#174309] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f5a0b]"
					>
						{booking.label}
						<ArrowRightIcon className="size-4" aria-hidden />
					</Link>
					<a
						href={`tel:${SHORT_CODE}`}
						className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#174309] ring-1 ring-[#cfdcc9] transition hover:ring-[#1f5a0b]"
					>
						<PhoneIcon className="size-4" aria-hidden />
						Call {SHORT_CODE}
					</a>
				</div>
			</div>
		</aside>
	);
}
