import type { Metadata } from "next";

import { buildPageMetadata } from "@/lib/seo-services";
import { toolPath } from "@/lib/tools/content";
import type { ToolLocale } from "@/lib/tools/types";

/** Page metadata with reciprocal en/am alternates (both pages are full translations). */
export function buildToolMetadata(input: {
	locale: ToolLocale;
	slug?: string;
	title: string;
	description: string;
}): Metadata {
	const metadata = buildPageMetadata({
		title: input.title,
		description: input.description,
		path: toolPath(input.locale, input.slug),
	});
	return {
		...metadata,
		alternates: {
			canonical: toolPath(input.locale, input.slug),
			languages: {
				en: toolPath("en", input.slug),
				am: toolPath("am", input.slug),
				"x-default": toolPath("en", input.slug),
			},
		},
		openGraph: {
			...metadata.openGraph,
			locale: input.locale === "am" ? "am_ET" : "en_ET",
		},
	};
}
