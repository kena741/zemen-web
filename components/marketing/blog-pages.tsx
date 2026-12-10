import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, PhoneIcon } from "lucide-react";

import { BlogEngagement } from "@/components/marketing/blog-engagement";
import {
	BlogIndexGrid,
	type BlogCardPost,
} from "@/components/marketing/blog-index-grid";
import {
	BlogJumpNav,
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

/** Inject ids into h2s for TOC anchors; return toc items. */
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
			// ponytail: skip CMS "lede as h2" noise in TOC; ids still land for deep links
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
						className="text-2xl font-semibold tracking-tight text-[#0f1a0c] sm:text-3xl"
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
					<h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#0f1a0c] sm:text-4xl">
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
	// The page title is the only <h1>; demote any headings authored as h1 in the CMS.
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
			<article lang={lang} className="bg-[#fafcf8]">
				{/* Signature: full-bleed cover, then paper sheet overlapping it */}
				{post.coverImage ? (
					<div className="relative h-[42vw] min-h-[220px] max-h-[420px] w-full bg-[#0f1a0c] sm:h-[38vw] sm:min-h-[280px]">
						<Image
							src={post.coverImage}
							alt=""
							fill
							priority
							sizes="100vw"
							className="object-cover opacity-95"
						/>
						<div
							className="absolute inset-0 bg-gradient-to-t from-[#0f1a0c]/70 via-[#0f1a0c]/15 to-transparent"
							aria-hidden
						/>
					</div>
				) : (
					<div className="h-16 bg-gradient-to-b from-[#eef4ea] to-[#fafcf8] sm:h-24" aria-hidden />
				)}

				<div
					className={[
						"relative mx-auto max-w-[42rem] px-4 sm:px-6",
						post.coverImage ? "-mt-16 sm:-mt-24" : "pt-6",
					].join(" ")}
				>
					<div
						className="rounded-t-2xl bg-[#fafcf8] px-4 pt-6 sm:px-8 sm:pt-8 md:px-10"
						style={{ boxShadow: "0 -12px 40px rgba(15,26,12,0.12)" }}
					>
						<MarketingBreadcrumbs
							items={[
								{ label: "Home", href: "/home" },
								{ label: "Blog", href: "/blog" },
								{ label: post.title },
							]}
							className="[&_li:last-child]:hidden sm:[&_li:last-child]:inline-flex"
						/>

						<header className="mt-6 space-y-4 border-b border-[#dfe8d8] pb-8">
							<p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.7rem] tracking-[0.04em] text-[#5a6b54] sm:text-xs">
								{category ? (
									<span className="rounded bg-[#174309] px-2 py-0.5 font-semibold tracking-wide text-white uppercase">
										{category}
									</span>
								) : null}
								{[date, author, `${minutes} min`]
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
							<h1 className="blog-title text-[1.85rem] leading-[1.15] font-semibold tracking-[-0.035em] text-balance text-[#0f1a0c] sm:text-[2.75rem] sm:leading-[1.1]">
								{post.title}
							</h1>
							{post.excerpt ? (
								<p className="max-w-[38ch] text-lg leading-relaxed text-[#52634c] sm:text-xl">
									{post.excerpt}
								</p>
							) : null}
							<BlogJumpNav items={toc} />
						</header>

						<div className="py-10 sm:py-12">
							<div
								className="blog-prose"
								dangerouslySetInnerHTML={{ __html: contentHtml }}
							/>

							{/* Work-order ticket — marketplace action without a sticky sales card */}
							<aside
								aria-label="Book this service"
								lang="en"
								className="mt-12 border border-dashed border-[#174309]/45 bg-[#f4f8f1] p-5 sm:p-6"
							>
								<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
									<div>
										<p className="font-mono text-[0.7rem] font-semibold tracking-[0.12em] text-[#1f5a0b] uppercase">
											Service ticket
										</p>
										<p className="mt-2 text-base leading-relaxed text-[#2d4a24]">
											{category && category !== "Company News"
												? `Ready for ${category.toLowerCase()} help at home?`
												: "Ready for help at home?"}{" "}
											<span className="text-[#52634c]">
												Verified pros in Addis Ababa.
											</span>
										</p>
									</div>
									<div className="flex shrink-0 flex-wrap gap-2">
										<Link
											href={booking.href}
											className="inline-flex items-center justify-center gap-2 rounded-full bg-[#174309] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f5a0b]"
										>
											{booking.label}
											<ArrowRightIcon className="size-4" aria-hidden />
										</Link>
										<a
											href={`tel:${SHORT_CODE}`}
											className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#174309] ring-1 ring-[#cfdcc9] transition hover:ring-[#1f5a0b]"
										>
											<PhoneIcon className="size-4" aria-hidden />
											{SHORT_CODE}
										</a>
									</div>
								</div>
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
					className={`${CONTAINER} border-t border-[#e4ece0] bg-white py-12 sm:py-16`}
				>
					<div className="flex items-end justify-between gap-4">
						<h2
							id="related-articles"
							className="text-2xl font-semibold tracking-tight text-[#0f1a0c]"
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
												className="object-cover transition duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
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
