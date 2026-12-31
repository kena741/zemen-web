import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolView } from "@/components/marketing/tools/tool-pages";
import { getTool, TOOLS } from "@/lib/tools/content";
import { fetchMaintenanceDefaults } from "@/lib/tools/live-prices";
import { buildToolMetadata } from "@/lib/tools/metadata";

export const dynamicParams = false;
export const revalidate = 86400;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
	return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const tool = getTool(slug);
	if (!tool) return {};
	return buildToolMetadata({
		locale: "en",
		slug,
		title: tool.en.title,
		description: tool.en.description,
	});
}

export default async function ToolPage({ params }: Props) {
	const { slug } = await params;
	const tool = getTool(slug);
	if (!tool) notFound();
	const fieldValues = tool.calculator === "maintenance" ? await fetchMaintenanceDefaults() : undefined;
	return <ToolView tool={tool} locale="en" fieldValues={fieldValues} />;
}
