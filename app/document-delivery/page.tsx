import { DocumentsEntryRedirect } from "@/components/documents/documents-entry-redirect";
import { buildDocumentEntryQuery } from "@/lib/provider-document-entry";

export default async function DocumentDeliveryEntryPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	return <DocumentsEntryRedirect query={buildDocumentEntryQuery(params)} />;
}
