import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, PhoneIcon } from "lucide-react";

import { BlogEngagement } from "@/components/marketing/blog-engagement";
import {
	BlogIndexGrid,
	type BlogCardPost,
} from "@/components/marketing/blog-index-grid";
import {
	BlogArticleAside,
	BlogReadingProgress,
} from "@/components/marketing/blog-reading-chrome";
import { MarketingBreadcrumbs } from "@/components/marketing/breadcrumbs";
import { MarketingShell } from "@/components/marketing/site-chrome";
import { BRAND_NAME } from "@/lib/brand";
import {
	blogBookingAction,
	blogCategory,
	blogLanguage,
} from "@/lib/blog-taxonomy";
import { SHORT_CODE } from "@/lib/marketing";
import type {
	PublicBlogComment,
	PublicBlogPost,
} from "@/services/blog/publicBlog";

const CONTAINER = "mx-auto max-w-[1200px] px-4 sm:px-6";

function formatDate(iso: string | null): string {
	if (!iso) return "";
	try {
		return new Intl.DateTimeFormat("en-GB", {
			day: "numeric",
			month: "long",
			year: "numeric",
		}).format(new Date(iso));
	} catch {
		return "";
	}
}

function readingMinutes(html: string, excerpt?: string | null): number {
	const text = `${excerpt ?? ""} ${html}`
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	const words = text ? text.split(" ").length : 0;
	return Math.max(1, Math.round(words / 200));
}


function slugifyHeading(text: string, used: Set<string>): string {
	const base =
		text
			.toLowerCase()
			.replace(/<[^>]+>/g, "")
			.replace(/&[^;]+;/g, "")
			.replace(/[^a-z0-9\u1200-\u137F]+/gi, "-")
			.replace(/^-+|-+$/g, "")
			.slice(0, 64) || "section";
	let id = base;
	let n = 2;
	while (used.has(id)) {
		id = `${base}-${n}`;
		n += 1;
	}
	used.add(id);
	return id;
}

function withHeadingIds(html: string): {
	html: string;
	toc: { id: string; text: string }[];
} {
	const used = new Set<string>();
	const toc: { id: string; text: string }[] = [];
	const next = html.replace(
		/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi,
		(_m, attrs = "", inner) => {
			const text = String(inner)
				.replace(/<[^>]+>/g, "")
				.trim();
			if (!text) return `<h2${attrs}>${inner}</h2>`;
			const existing = /\sid=["']([^"']+)["']/i.exec(String(attrs));
			const id = existing?.[1] ?? slugifyHeading(text, used);
			if (!existing) used.add(id);
			if (text.length <= 90) toc.push({ id, text });
			const attrsOut = existing ? attrs : `${attrs} id="${id}"`;
			return `<h2${attrsOut}>${inner}</h2>`;
		},
	);
	return { html: next, toc };
}

function toCard(post: PublicBlogPost): BlogCardPost {
	return {
		id: post.id,
		slug: post.slug,
		title: post.title,
		excerpt: post.excerpt,
		coverImage: post.coverImage,
		date: formatDate(post.publishedAt),
		category: blogCategory(post),
		language: blogLanguage(post),
	};
}

/** Shared pre-footer on the blog index and every article. */
function BlogHelpCta() {
	return (
		<section aria-labelledby="blog-help" className="bg-[#f4f8f1]">
			<div
				className={`${CONTAINER} flex flex-col gap-6 py-12 sm:py-14 md:flex-row md:items-center md:justify-between`}
			>
				<div className="max-w-xl">
					<h2
						id="blog-help"
						className="font-marketing-display text-2xl font-semibold tracking-tight text-[#0f1a0c] sm:text-3xl"
					>
						Need Professional Help at Home?
					</h2>
					<p className="mt-2 text-base leading-relaxed text-[#52634c]">
						Book verified service professionals in Addis Ababa with {BRAND_NAME}.
					</p>
				</div>
				<div className="flex flex-wrap gap-3">
					<Link
						href="/services"
						className="inline-flex items-center justify-center gap-2 rounded-full bg-[#174309] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1f5a0b]"
					>
						Browse Services
						<ArrowRightIcon className="size-4" aria-hidden />
					</Link>
					<a
						href={`tel:${SHORT_CODE}`}
						className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#174309] ring-1 ring-[#cfdcc9] transition hover:ring-[#1f5a0b]"
					>
						<PhoneIcon className="size-4" aria-hidden />
						Call {SHORT_CODE}
					</a>
				</div>
			</div>
		</section>
	);
}

export function BlogIndexPage({ posts }: { posts: PublicBlogPost[] }) {
	return (
		<MarketingShell active="blog">
			<section className={`${CONTAINER} pt-10 pb-16 sm:pt-14 sm:pb-20`}>
				<header className="max-w-2xl">
					<p className="text-xs font-semibold tracking-[0.14em] text-[#1f5a0b] uppercase">
						{BRAND_NAME} Blog
					</p>
					<h1 className="font-marketing-display mt-3 text-3xl font-semibold tracking-tight text-[#0f1a0c] sm:text-4xl">
						Home service tips &amp; guides
					</h1>
					<p className="mt-3 text-base leading-relaxed text-[#52634c] sm:text-lg">
						Practical advice on cleaning, housemaids, cooking, childcare, and
						home repairs in Addis Ababa, Ethiopia, plus news from the{" "}
						{BRAND_NAME} team.
					</p>
				</header>

				{posts.length === 0 ? (
					<p className="mt-12 max-w-md text-base leading-relaxed text-[#52634c]">
						New articles are on the way. Check back soon for tips on cleaning,
						cooking, babysitting, and trusted home help.
					</p>
				) : (
					<BlogIndexGrid posts={posts.map(toCard)} />
				)}
			</section>
			<BlogHelpCta />
		</MarketingShell>
	);
}

function relatedPosts(post: PublicBlogPost, all: PublicBlogPost[]): PublicBlogPost[] {
	const category = blogCategory(post);
	const others = all.filter((p) => p.id !== post.id);
	const same = others.filter((p) => category && blogCategory(p) === category);
	const rest = others.filter((p) => !same.includes(p));
	return [...same, ...rest].slice(0, 3);
}

export function BlogPostPage({
	post,
	comments,
	allPosts = [],
}: {
	post: PublicBlogPost;
	comments: PublicBlogComment[];
	allPosts?: PublicBlogPost[];
}) {
	const minutes = readingMinutes(post.contentHtml, post.excerpt);
	const demoted = post.contentHtml.replace(/<(\/?)h1\b/gi, "<$1h2");
	const { html: contentHtml, toc } = withHeadingIds(demoted);
	const category = blogCategory(post);
	const lang = blogLanguage(post) === "am" ? "am" : undefined;
	const booking = blogBookingAction(category);
	const related = relatedPosts(post, allPosts).map(toCard);
	const author = post.authorName?.trim();
	const date = formatDate(post.publishedAt);

	return (
		<MarketingShell active="blog" mobileCta={booking}>
			<BlogReadingProgress />
			<article lang={lang}>
				<header className="border-b border-[#e4ece0] bg-[#f3f6f1]">
					<div className={`${CONTAINER} py-10 sm:py-14`}>
						<MarketingBreadcrumbs
							items={[
								{ label: "Home", href: "/home" },
								{ label: "Blog", href: "/blog" },
								{ label: post.title },
							]}
							className="[&_li:last-child]:hidden sm:[&_li:last-child]:inline-flex"
						/>

						<div className="mt-8 grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
							<div>
								<p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#5a6b54]">
									{category ? (
										<span className="font-semibold text-[#1f5a0b]">{category}</span>
									) : null}
									{[date, author ? `By ${author}` : "", `${minutes} min read`]
										.filter(Boolean)
										.map((part) => (
											<span key={part} className="inline-flex items-center gap-2">
												<span className="text-[#b7c7b0]" aria-hidden>
													·
												</span>
												{part}
											</span>
										))}
								</p>
								<h1 className="blog-title font-marketing-display mt-4 text-3xl font-semibold tracking-tight text-balance text-[#0f1a0c] sm:text-5xl sm:leading-[1.08]">
									{post.title}
								</h1>
								{post.excerpt ? (
									<p className="mt-4 max-w-xl text-lg leading-relaxed text-[#52634c]">
										{post.excerpt}
									</p>
								) : null}
							</div>

							{post.coverImage ? (
								<div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#e4ece0] sm:aspect-[16/11]">
									<Image
										src={post.coverImage}
										alt=""
										fill
										priority
										sizes="(max-width: 1024px) 100vw, 480px"
										className="object-cover"
									/>
								</div>
							) : null}
						</div>
					</div>
				</header>

				<div className="bg-white">
					<div
						className={`${CONTAINER} grid gap-10 py-10 lg:grid-cols-[220px_minmax(0,40rem)] lg:justify-center lg:gap-14 lg:py-14`}
					>
						<BlogArticleAside items={toc} booking={booking} />

						<div>
							{toc.length >= 2 ? (
								<nav
									aria-label="In this article"
									className="mb-8 border-b border-[#e4ece0] pb-6 lg:hidden"
								>
									<p className="text-sm font-semibold text-[#0f1a0c]">In this article</p>
									<ol className="mt-3 space-y-2">
										{toc.map((item) => (
											<li key={item.id}>
												<a
													href={`#${item.id}`}
													className="text-sm text-[#5a6b54] hover:text-[#174309]"
												>
													{item.text}
												</a>
											</li>
										))}
									</ol>
								</nav>
							) : null}

							<div
								className="blog-prose"
								dangerouslySetInnerHTML={{ __html: contentHtml }}
							/>

							<aside
								aria-label="Book this service"
								className="mt-12 flex flex-col gap-4 rounded-2xl border border-[#e4ece0] bg-[#f4f8f1] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 lg:hidden"
								lang="en"
							>
								<p className="text-base leading-relaxed text-[#2d4a24]">
									{category && category !== "Company News"
										? `Need help with ${category.toLowerCase()} at home?`
										: "Need help at home?"}{" "}
									<span className="text-[#52634c]">
										Verified professionals in Addis Ababa.
									</span>
								</p>
								<Link
									href={booking.href}
									className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#174309] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f5a0b]"
								>
									{booking.label}
									<ArrowRightIcon className="size-4" aria-hidden />
								</Link>
							</aside>

							<div lang="en" className="mt-10">
								<BlogEngagement
									slug={post.slug}
									postId={post.id}
									initialViewCount={post.viewCount}
									initialLikeCount={post.likeCount}
									initialComments={comments}
								/>
							</div>
						</div>
					</div>
				</div>
			</article>

			{related.length > 0 ? (
				<section
					aria-labelledby="related-articles"
					className={`${CONTAINER} border-t border-[#e4ece0] py-12 sm:py-16`}
				>
					<div className="flex items-end justify-between gap-4">
						<h2
							id="related-articles"
							className="font-marketing-display text-2xl font-semibold tracking-tight text-[#0f1a0c]"
						>
							Related articles
						</h2>
						<Link
							href="/blog"
							className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1f5a0b] hover:underline"
						>
							All articles
							<ArrowRightIcon className="size-4" aria-hidden />
						</Link>
					</div>
					<ul className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
						{related.map((p) => (
							<li key={p.id}>
								<Link
									href={`/blog/${p.slug}`}
									className="group flex h-full flex-col"
									lang={p.language === "am" ? "am" : undefined}
								>
									<div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#eef4ea]">
										{p.coverImage ? (
											<Image
												src={p.coverImage}
												alt=""
												fill
												sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
												className="object-cover transition duration-500 group-hover:scale-[1.02]"
											/>
										) : null}
									</div>
									<p className="mt-4 text-xs font-medium text-[#5a6b54]">
										{p.category ? (
											<span className="font-semibold tracking-wide text-[#1f5a0b] uppercase">
												{p.category}
											</span>
										) : null}
										{p.category && p.date ? " · " : null}
										{p.date}
									</p>
									<h3 className="mt-2 text-lg leading-snug font-semibold tracking-tight text-[#0f1a0c] transition group-hover:text-[#1f5a0b]">
										{p.title}
									</h3>
								</Link>
							</li>
						))}
					</ul>
				</section>
			) : null}

			<BlogHelpCta />
		</MarketingShell>
	);
}
