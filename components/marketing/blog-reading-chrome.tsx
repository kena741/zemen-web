"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/** Thin top bar tracking article scroll progress. */
export function BlogReadingProgress() {
	const [progress, setProgress] = useState(0);

	useEffect(() => {
		function onScroll() {
			const el = document.documentElement;
			const max = el.scrollHeight - el.clientHeight;
			setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
		}
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		};
	}, []);

	return (
		<div
			className="pointer-events-none fixed inset-x-0 top-0 z-[var(--z-header,50)] h-0.5 bg-transparent"
			aria-hidden
		>
			<div
				className="h-full origin-left bg-[#174309] transition-[width] duration-75 ease-out"
				style={{ width: `${progress * 100}%` }}
			/>
		</div>
	);
}

type TocItem = { id: string; text: string };

/** In-article jump links for h2 TOC. */
export function BlogJumpNav({
	items,
	className,
}: {
	items: TocItem[];
	className?: string;
}) {
	if (items.length < 2) return null;

	return (
		<nav
			aria-label="On this page"
			className={cn("pt-2", className)}
		>
			<p className="font-mono text-[0.65rem] font-semibold tracking-[0.14em] text-[#5a6b54] uppercase">
				On this page
			</p>
			<ul className="mt-2 flex flex-col gap-1.5">
				{items.map((item) => (
					<li key={item.id}>
						<a
							href={`#${item.id}`}
							className="text-sm leading-snug text-[#1f5a0b] underline-offset-2 hover:underline"
						>
							{item.text}
						</a>
					</li>
				))}
			</ul>
		</nav>
	);
}
