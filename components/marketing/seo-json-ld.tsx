import { BRAND_NAME } from "@/lib/brand";
import { blogLanguage } from "@/lib/blog-taxonomy";
import { OFFICE, WHATSAPP_PHONE } from "@/lib/marketing";
import { getMetadataBaseUrl, SEO_DESCRIPTION, SEO_GEO } from "@/lib/seo";

const AREA_SERVED = [
	{ "@type": "City", name: "Addis Ababa" },
	{ "@type": "Country", name: "Ethiopia" },
];

/** JSON for a <script> tag: `<` is escaped so content such as a blog title cannot close the tag. */
export function serializeJsonLd(data: unknown): string {
	return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
	return (
		<script
			type="application/ld+json"
			dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
		/>
	);
}

export function breadcrumbJsonLd(
	items: { name: string; path: string }[],
): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: item.name,
			item: `${base}${item.path}`,
		})),
	};
}

export function serviceJsonLd(input: {
	name: string;
	description: string;
	path: string;
}): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	return {
		"@context": "https://schema.org",
		"@type": "Service",
		name: input.name,
		description: input.description,
		url: `${base}${input.path}`,
		provider: {
			"@type": "Organization",
			"@id": `${base}/#organization`,
			name: BRAND_NAME,
			url: base,
		},
		areaServed: AREA_SERVED,
		serviceType: input.name,
		category: "Premium home services",
	};
}

export function faqJsonLd(
	faqs: { question: string; answer: string }[],
): Record<string, unknown> | null {
	if (!faqs.length) return null;
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: faqs.map((faq) => ({
			"@type": "Question",
			name: faq.question,
			acceptedAnswer: {
				"@type": "Answer",
				text: faq.answer,
			},
		})),
	};
}

/** A free browser tool (calculator or checklist). */
export function webApplicationJsonLd(input: {
	name: string;
	description: string;
	path: string;
	language: string;
}): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	return {
		"@context": "https://schema.org",
		"@type": "WebApplication",
		name: input.name,
		description: input.description,
		url: `${base}${input.path}`,
		applicationCategory: "UtilitiesApplication",
		operatingSystem: "Any",
		browserRequirements: "Requires JavaScript",
		inLanguage: input.language,
		isAccessibleForFree: true,
		offers: { "@type": "Offer", price: 0, priceCurrency: "ETB" },
		publisher: { "@id": `${base}/#organization` },
	};
}

export function localBusinessJsonLd(): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	return {
		"@context": "https://schema.org",
		"@type": ["LocalBusiness", "HomeAndConstructionBusiness"],
		"@id": `${base}/#localbusiness`,
		name: BRAND_NAME,
		description: SEO_DESCRIPTION,
		url: base,
		image: `${base}/og-image.jpg`,
		logo: `${base}/app-icon.png`,
		// Same number as the Google Business Profile; 8323 is listed on the Organization.
		telephone: `+${WHATSAPP_PHONE}`,
		// Matches the "Open 24 hours" shown on the Google Business Profile.
		openingHoursSpecification: {
			"@type": "OpeningHoursSpecification",
			dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
			opens: "00:00",
			closes: "23:59",
		},
		parentOrganization: { "@id": `${base}/#organization` },
		areaServed: AREA_SERVED,
		hasMap: OFFICE.mapsUrl,
		address: {
			"@type": "PostalAddress",
			streetAddress: OFFICE.building,
			addressLocality: OFFICE.city,
			addressRegion: OFFICE.city,
			postalCode: OFFICE.postalCode,
			addressCountry: "ET",
		},
		geo: {
			"@type": "GeoCoordinates",
			latitude: SEO_GEO.latitude,
			longitude: SEO_GEO.longitude,
		},
	};
}

export function blogPostingJsonLd(post: {
	title: string;
	slug: string;
	excerpt: string | null;
	coverImage: string | null;
	authorName: string | null;
	publishedAt: string | null;
	updatedAt: string;
}): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	const url = `${base}/blog/${post.slug}`;
	return {
		"@context": "https://schema.org",
		"@type": "BlogPosting",
		headline: post.title,
		description: post.excerpt ?? undefined,
		image: post.coverImage ?? `${base}/og-image.jpg`,
		url,
		mainEntityOfPage: url,
		datePublished: post.publishedAt ?? undefined,
		dateModified: post.updatedAt,
		inLanguage: blogLanguage(post),
		author: post.authorName
			? { "@type": "Person", name: post.authorName }
			: { "@id": `${base}/#organization` },
		publisher: { "@id": `${base}/#organization` },
		about: { "@type": "City", name: "Addis Ababa" },
	};
}

export function videoJsonLd(video: {
	slug: string;
	title: string;
	description: string;
	src: string;
	poster: string;
	uploadDate: string;
	durationSeconds: number;
}): Record<string, unknown> {
	const base = getMetadataBaseUrl().origin;
	return {
		"@context": "https://schema.org",
		"@type": "VideoObject",
		name: video.title,
		description: video.description,
		url: `${base}/videos/${video.slug}`,
		thumbnailUrl: `${base}${video.poster}`,
		contentUrl: `${base}${video.src}`,
		uploadDate: video.uploadDate,
		duration: `PT${Math.round(video.durationSeconds)}S`,
		publisher: { "@id": `${base}/#organization` },
	};
}
