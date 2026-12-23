"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import {
	BLOG_CATEGORIES,
	type BlogCategory,
	type BlogLanguage,
} from "@/lib/blog-taxonomy";

export type BlogCardPost = {
	id: string;
	slug: string;
	title: string;
	excerpt: string | null;
	coverImage: string | null;
	date: string;
	category: BlogCategory | null;
	language: BlogLanguage;
};

const LANGUAGES: { value: BlogLanguage | "all"; label: string }[] = [
	{ value: "all", label: "All languages" },
	{ value: "en", label: "English" },
	{ value: "am", label: "አማርኛ" },
];

function Chip({
	active,
	onClick,
	children,
	lang,
}: {
	active: boolean;
	onClick: () => void;
	children: ReactNode;
	lang?: string;
}) {
	return (
		<button
			type="button"
			lang={lang}
			aria-pressed={active}
			onClick={onClick}
			className={cn(
				"shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5a0b]",
				active
					? "bg-[#174309] text-white"
					: "bg-[#f1f6ee] text-[#2d4a24] hover:bg-[#e4eedf]",
			)}
		>
			{children}
		</button>
	);
}

function Cover({
	post,
	sizes,
	priority,
}: {
	post: BlogCardPost;
	sizes: string;
	priority?: boolean;
}) {
	return (
		<div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#eef4ea]">
			{post.coverImage ? (
				<Image
					src={post.coverImage}
					alt=""
					fill
					priority={priority}
					sizes={sizes}
					className="object-cover transition duration-500 ease-out group-hover:scale-[1.02]"
				/>
			) : (
				<div className="absolute inset-0 flex items-end p-5">
					<span className="text-sm font-semibold text-[#1f5a0b]">
						{post.category ?? "Zemen Service"}
					</span>
				</div>
			)}
		</div>
	);
}

function Meta({ post }: { post: BlogCardPost }) {
	return (
		<p className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-[#5a6b54]">
			{post.category ? (
				<span className="font-semibold tracking-wide text-[#1f5a0b] uppercase">
					{post.category}
				</span>
			) : null}
			{post.category && post.date ? (
				<span className="size-1 rounded-full bg-[#b7c7b0]" aria-hidden />
			) : null}
			{post.date ? <span>{post.date}</span> : null}
			{post.language === "am" ? (
				<>
					<span className="size-1 rounded-full bg-[#b7c7b0]" aria-hidden />
					<span lang="am">አማርኛ</span>
				</>
			) : null}
		</p>
	);
}

export function BlogIndexGrid({ posts }: { posts: BlogCardPost[] }) {
	const [category, setCategory] = useState<BlogCategory | "all">("all");
	const [language, setLanguage] = useState<BlogLanguage | "all">("all");

	// Only offer filters that would return something.
	const categories = useMemo(
		() => BLOG_CATEGORIES.filter((c) => posts.some((p) => p.category === c)),
		[posts],
	);
	const hasBothLanguages =
		posts.some((p) => p.language === "am") && posts.some((p) => p.language === "en");

	const filtered = posts.filter(
		(p) =>
			(category === "all" || p.category === category) &&
			(language === "all" || p.language === language),
	);
	const [featured, ...rest] = filtered;

	return (
		<div className="mt-8 sm:mt-10">
			{categories.length > 0 || hasBothLanguages ? (
				<div className="flex flex-col gap-3 border-b border-[#e4ece0] pb-5 lg:flex-row lg:items-center lg:justify-between">
					{categories.length > 0 ? (
						<div
							role="group"
							aria-label="Filter by topic"
							className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
						>
							<Chip active={category === "all"} onClick={() => setCategory("all")}>
								All
							</Chip>
							{categories.map((c) => (
								<Chip key={c} active={category === c} onClick={() => setCategory(c)}>
									{c}
								</Chip>
							))}
						</div>
					) : (
						<span />
					)}
					{hasBothLanguages ? (
						<div
							role="group"
							aria-label="Filter by language"
							className="flex shrink-0 gap-1 self-start rounded-full bg-[#f1f6ee] p-1"
						>
							{LANGUAGES.map((l) => (
								<button
									key={l.value}
									type="button"
									lang={l.value === "am" ? "am" : undefined}
									aria-pressed={language === l.value}
									onClick={() => setLanguage(l.value)}
									className={cn(
										"rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#1f5a0b]",
										language === l.value
											? "bg-white text-[#174309] shadow-sm"
											: "text-[#52634c] hover:text-[#174309]",
									)}
								>
									{l.label}
								</button>
							))}
						</div>
					) : null}
				</div>
			) : null}

			{filtered.length === 0 ? (
				<p className="py-16 text-base text-[#52634c]" aria-live="polite">
					No articles match these filters yet.{" "}
					<button
						type="button"
						onClick={() => {
							setCategory("all");
							setLanguage("all");
						}}
						className="font-semibold text-[#1f5a0b] hover:underline"
					>
						Show all articles
					</button>
				</p>
			) : (
				<div className="mt-8 space-y-14 sm:mt-10">
					{featured ? (
						<article lang={featured.language === "am" ? "am" : undefined}>
							<Link
								href={`/blog/${featured.slug}`}
								className="group grid items-center gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12"
							>
								<Cover
									post={featured}
									priority
									sizes="(max-width: 1024px) 100vw, 640px"
								/>
								<div className="space-y-3">
									<Meta post={featured} />
									<h2 className="font-marketing-display text-2xl leading-tight font-semibold tracking-tight text-balance text-[#0f1a0c] transition group-hover:text-[#1f5a0b] sm:text-3xl">
										{featured.title}
									</h2>
									{featured.excerpt ? (
										<p className="line-clamp-3 text-base leading-relaxed text-[#52634c]">
											{featured.excerpt}
										</p>
									) : null}
									<span className="inline-flex items-center gap-2 pt-1 text-sm font-semibold text-[#1f5a0b]">
										Read article
										<ArrowRightIcon
											className="size-4 transition group-hover:translate-x-0.5"
											aria-hidden
										/>
									</span>
								</div>
							</Link>
						</article>
					) : null}

					{rest.length > 0 ? (
						<ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
							{rest.map((post) => (
								<li key={post.id}>
									<article
										className="h-full"
										lang={post.language === "am" ? "am" : undefined}
									>
										<Link href={`/blog/${post.slug}`} className="group flex h-full flex-col">
											<Cover
												post={post}
												sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
											/>
											<div className="mt-4 flex flex-1 flex-col gap-2.5">
												<Meta post={post} />
												<h2 className="font-marketing-display text-lg leading-snug font-semibold tracking-tight text-[#0f1a0c] transition group-hover:text-[#1f5a0b]">
													{post.title}
												</h2>
												{post.excerpt ? (
													<p className="line-clamp-3 text-[0.95rem] leading-relaxed text-[#52634c]">
														{post.excerpt}
													</p>
												) : null}
												<span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-sm font-semibold text-[#1f5a0b]">
													Read article
													<ArrowRightIcon
														className="size-4 transition group-hover:translate-x-0.5"
														aria-hidden
													/>
												</span>
											</div>
										</Link>
									</article>
								</li>
							))}
						</ul>
					) : null}
				</div>
			)}
		</div>
	);
}
