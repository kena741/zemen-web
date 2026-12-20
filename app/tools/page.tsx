import { HUB_COPY, ToolsHubView } from "@/components/marketing/tools/tool-pages";
import { buildToolMetadata } from "@/lib/tools/metadata";

export const metadata = buildToolMetadata({
	locale: "en",
	title: HUB_COPY.en.title,
	description: HUB_COPY.en.description,
});

export default function ToolsPage() {
	return <ToolsHubView locale="en" />;
}
