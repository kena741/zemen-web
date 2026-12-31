import { HUB_COPY, ToolsHubView } from "@/components/marketing/tools/tool-pages";
import { buildToolMetadata } from "@/lib/tools/metadata";

export const metadata = buildToolMetadata({
	locale: "am",
	title: HUB_COPY.am.title,
	description: HUB_COPY.am.description,
});

export default function ToolsPage() {
	return <ToolsHubView locale="am" />;
}
