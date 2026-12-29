import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import {
	isSignatureRequiredDelivery,
	normalizeProviderDocumentDelivery,
	resolveProviderDocumentUrl,
	resolveVerifyStatus,
	type IdentityDocument,
	type ProviderDocumentDelivery,
	type VerifyDocStatus,
} from "@/services/provider/documentsApi";

export type CustomerDocumentDelivery = ProviderDocumentDelivery;

export interface CustomerVerifyDocument {
	id: string;
	documentId: string | null;
	documentName: string | null;
	documentImage: string | null;
	isVerify: boolean | null;
	rejectionReason: string | null;
	createdAt: string | null;
	updatedAt: string | null;
}

export interface CustomerDocumentRequest {
	id: string;
	documentId: string;
	note: string | null;
	status: string;
	verifyDocumentId: string | null;
	createdAt: string | null;
	documentName: string | null;
	documentDescription: string | null;
}

export {
	isSignatureRequiredDelivery,
	resolveProviderDocumentUrl as resolveCustomerDocumentUrl,
	resolveVerifyStatus,
};
export type { IdentityDocument, VerifyDocStatus };

function optionalString(row: Record<string, unknown>, ...keys: string[]): string | null {
	for (const key of keys) {
		if (row[key] != null) return String(row[key]);
	}
	return null;
}

export function normalizeCustomerDocument(
	row: Record<string, unknown>,
): CustomerVerifyDocument {
	const isVerifyRaw = row.isVerify ?? row.is_verify;
	return {
		id: String(row.id ?? ""),
		documentId: optionalString(row, "documentId", "document_id"),
		documentName: optionalString(row, "documentName", "document_name"),
		documentImage: optionalString(row, "documentImage", "document_image"),
		isVerify: isVerifyRaw == null ? null : Boolean(isVerifyRaw),
		rejectionReason: optionalString(row, "rejectionReason", "rejection_reason"),
		createdAt: optionalString(row, "createdAt", "created_at"),
		updatedAt: optionalString(row, "updatedAt", "updated_at"),
	};
}

export function normalizeCustomerDocumentRequest(
	row: Record<string, unknown>,
): CustomerDocumentRequest {
	return {
		id: String(row.id ?? ""),
		documentId: String(row.documentId ?? row.document_id ?? ""),
		note: optionalString(row, "note"),
		status: String(row.status ?? ""),
		verifyDocumentId: optionalString(row, "verifyDocumentId", "verify_document_id"),
		createdAt: optionalString(row, "createdAt", "created_at"),
		documentName: optionalString(row, "documentName", "document_name"),
		documentDescription: optionalString(
			row,
			"documentDescription",
			"document_description",
		),
	};
}

export function customerDocumentStatus(doc: CustomerVerifyDocument): VerifyDocStatus {
	return resolveVerifyStatus(doc.isVerify, Boolean(doc.documentImage?.trim()));
}

export function normalizeCustomerDocumentDelivery(
	row: Record<string, unknown>,
): CustomerDocumentDelivery {
	return normalizeProviderDocumentDelivery(row);
}

function backendOnlyError(feature: string): { error: string } {
	return { error: `${feature} are unavailable outside backend mode.` };
}

export async function fetchCustomerDocuments(): Promise<{
	documents: CustomerVerifyDocument[];
	error: string | null;
}> {
	if (!isBackendMode()) return { documents: [], ...backendOnlyError("Documents") };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>("/customers/me/documents", {
			auth: true,
		});
		return {
			documents: (rows ?? []).map(normalizeCustomerDocument).filter((doc) => doc.id),
			error: null,
		};
	} catch (e) {
		return {
			documents: [],
			error: e instanceof Error ? e.message : "Failed to load documents",
		};
	}
}

export async function fetchCustomerDocumentCatalog(): Promise<{
	documents: IdentityDocument[];
	error: string | null;
}> {
	if (!isBackendMode()) return { documents: [], ...backendOnlyError("Document types") };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>("/catalog/documents");
		const documents: IdentityDocument[] = [];
		for (const row of rows ?? []) {
			const id = String(row.id ?? "").trim();
			const name = String(row.name ?? "").trim();
			if (!id || !name) continue;
			if (row.active === false || row.active === "false") continue;
			documents.push({
				id,
				name,
				description: String(row.description ?? "").trim(),
				isRequired: true,
			});
		}
		documents.sort((a, b) => a.name.localeCompare(b.name));
		return { documents, error: null };
	} catch (e) {
		return {
			documents: [],
			error: e instanceof Error ? e.message : "Failed to load document types",
		};
	}
}

export async function submitCustomerDocument(params: {
	documentId: string;
	file: File;
	customerName?: string | null;
	customerEmail?: string | null;
}): Promise<{ error: string | null }> {
	if (!isBackendMode()) return { error: "Document upload requires backend mode." };

	const formData = new FormData();
	formData.append("file", params.file);
	let uploadedUrl: string | null = null;
	try {
		const uploaded = await apiFetch<{ url?: string; publicUrl?: string }>(
			"/storage/upload",
			{
				method: "POST",
				auth: true,
				formData,
				query: { folder: `customer-documents/${params.documentId}` },
			},
		);
		uploadedUrl = uploaded.url?.trim() || uploaded.publicUrl?.trim() || null;
		if (!uploadedUrl) throw new Error("File upload returned no URL.");

		await apiFetch("/customers/me/documents", {
			method: "PUT",
			auth: true,
			body: {
				documents: [
					{
						documentId: params.documentId,
						documentImage: uploadedUrl,
					},
				],
				customerName: params.customerName ?? null,
				customerEmail: params.customerEmail ?? null,
			},
		});
		return { error: null };
	} catch (e) {
		const message = e instanceof Error ? e.message : "Document upload failed.";
		if (uploadedUrl) {
			try {
				await apiFetch("/storage/delete", {
					method: "DELETE",
					auth: true,
					query: { url: uploadedUrl },
				});
			} catch {
				/* best-effort cleanup */
			}
		}
		return { error: message };
	}
}

export async function deleteCustomerDocument(
	documentId: string,
	documentImage?: string | null,
): Promise<{ error: string | null }> {
	if (!isBackendMode()) return { error: "Document deletion requires backend mode." };
	try {
		await apiFetch(`/customers/me/documents/${encodeURIComponent(documentId)}`, {
			method: "DELETE",
			auth: true,
		});
		if (documentImage) {
			try {
				await apiFetch("/storage/delete", {
					method: "DELETE",
					auth: true,
					query: { url: documentImage },
				});
			} catch {
				/* best-effort cleanup */
			}
		}
		return { error: null };
	} catch (e) {
		return { error: e instanceof Error ? e.message : "Failed to delete document" };
	}
}

export async function fetchCustomerDocumentDeliveries(): Promise<{
	deliveries: CustomerDocumentDelivery[];
	error: string | null;
}> {
	if (!isBackendMode()) return { deliveries: [], ...backendOnlyError("Document deliveries") };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/customers/me/document-deliveries",
			{ auth: true },
		);
		return {
			deliveries: (rows ?? [])
				.map(normalizeCustomerDocumentDelivery)
				.filter((delivery) => delivery.id),
			error: null,
		};
	} catch (e) {
		return {
			deliveries: [],
			error: e instanceof Error ? e.message : "Failed to load deliveries",
		};
	}
}

export async function fetchCustomerDocumentRequests(
	status = "pending",
): Promise<{ requests: CustomerDocumentRequest[]; error: string | null }> {
	if (!isBackendMode()) return { requests: [], ...backendOnlyError("Document requests") };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/customers/me/document-requests",
			{ auth: true, query: { status } },
		);
		return {
			requests: (rows ?? [])
				.map(normalizeCustomerDocumentRequest)
				.filter((request) => request.id),
			error: null,
		};
	} catch (e) {
		return {
			requests: [],
			error: e instanceof Error ? e.message : "Failed to load requests",
		};
	}
}

export async function acknowledgeCustomerDocumentDelivery(
	deliveryId: string,
): Promise<{ error: string | null }> {
	if (!isBackendMode()) return { error: "Not available" };
	try {
		await apiFetch(
			`/customers/me/document-deliveries/${encodeURIComponent(deliveryId)}/acknowledge`,
			{ method: "POST", auth: true, body: {} },
		);
		return { error: null };
	} catch (e) {
		return { error: e instanceof Error ? e.message : "Acknowledge failed" };
	}
}

export async function uploadSignedCustomerDocumentDelivery(
	deliveryId: string,
	file: File,
): Promise<{ error: string | null }> {
	if (!isBackendMode()) return { error: "Signed document upload requires backend mode." };
	if (
		!file.name.toLowerCase().endsWith(".pdf") ||
		(file.type && file.type !== "application/pdf")
	) {
		return { error: "Select a PDF file." };
	}
	if (file.size > 10 * 1024 * 1024) {
		return { error: "The signed PDF must be no larger than 10 MB." };
	}

	const formData = new FormData();
	formData.append("file", file);
	let uploadedUrl: string | null = null;
	try {
		const uploaded = await apiFetch<{ url?: string }>("/storage/upload", {
			method: "POST",
			auth: true,
			formData,
			query: { folder: `document-deliveries/${deliveryId}` },
		});
		uploadedUrl = uploaded.url?.trim() || null;
		if (!uploadedUrl) throw new Error("File upload returned no URL.");

		await apiFetch(
			`/customers/me/document-deliveries/${encodeURIComponent(deliveryId)}/upload-signed`,
			{
				method: "POST",
				auth: true,
				body: { signedDocumentUrl: uploadedUrl },
			},
		);
		return { error: null };
	} catch (e) {
		const message = e instanceof Error ? e.message : "Signed document upload failed.";
		if (uploadedUrl) {
			try {
				await apiFetch("/storage/delete", {
					method: "DELETE",
					auth: true,
					query: { url: uploadedUrl },
				});
			} catch {
				/* best-effort cleanup */
			}
		}
		return { error: message };
	}
}
