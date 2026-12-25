import { redirectToProviderDocuments } from "@/lib/provider-document-entry";

export default function DocumentsEntryPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	return redirectToProviderDocuments(searchParams);
}
