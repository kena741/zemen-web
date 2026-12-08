import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon, PhoneIcon } from "lucide-react";

import { BlogEngagement } from "@/components/marketing/blog-engagement";
import {
	BlogIndexGrid,
	type BlogCardPost,
} from "@/components/marketing/blog-index-grid";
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
	const contentHtml = post.contentHtml.replace(/<(\/?)h1\b/gi, "<$1h2");
	const category = blogCategory(post);
	const lang = blogLanguage(post) === "am" ? "am" : undefined;
	const booking = blogBookingAction(category);
	const related = relatedPosts(post, allPosts).map(toCard);
	const author = post.authorName?.trim();
	const date = formatDate(post.publishedAt);

	return (
		<MarketingShell active="blog" mobileCta={booking}>
			<article lang={lang}>
				<div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
					<MarketingBreadcrumbs
						items={[
							{ label: "Home", href: "/home" },
							{ label: "Blog", href: "/blog" },
							{ label: post.title },
						]}
						className="[&_li:last-child]:hidden sm:[&_li:last-child]:inline-flex"
					/>

					<header className="mt-8 space-y-4">
						<p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#5a6b54]">
							{category ? (
								<span className="text-xs font-semibold tracking-wide text-[#1f5a0b] uppercase">
									{category}
								</span>
							) : null}
							{[date, author, `${minutes} min read`]
								.filter(Boolean)
								.map((part) => (
									<span key={part} className="inline-flex items-center gap-2">
										<span className="size-1 rounded-full bg-[#b7c7b0]" aria-hidden />
										{part}
									</span>
								))}
						</p>
						<h1 className="blog-title text-3xl leading-tight font-semibold tracking-tight text-balance text-[#0f1a0c] sm:text-[2.6rem] sm:leading-[1.15]">
							{post.title}
						</h1>
						{post.excerpt ? (
							<p className="text-lg leading-relaxed text-[#52634c] sm:text-xl">
								{post.excerpt}
							</p>
						) : null}
					</header>
				</div>

				{post.coverImage ? (
					<div className="mx-auto mt-8 max-w-4xl px-4 sm:mt-10 sm:px-6">
						<div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-[#eef4ea]">
							<Image
								src={post.coverImage}
								alt={post.title}
								fill
								priority
								sizes="(max-width: 896px) 100vw, 848px"
								className="object-cover"
							/>
						</div>
					</div>
				) : null}

				<div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
					<div
						className="blog-prose"
						dangerouslySetInnerHTML={{ __html: contentHtml }}
					/>

					<aside
						aria-label="Book this service"
						className="mt-12 flex flex-col gap-4 rounded-2xl bg-[#f4f8f1] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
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

					<div lang="en">
						<BlogEngagement
							slug={post.slug}
							postId={post.id}
							initialViewCount={post.viewCount}
							initialLikeCount={post.likeCount}
							initialComments={comments}
						/>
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
