import { apiFetch } from "@/lib/backend/client";
import { isBackendMode } from "@/lib/env";
import { getSupabase } from "@/lib/supabase/client";

export interface IdentityDocument {
	id: string;
	name: string;
	description: string;
	isRequired: boolean;
}

export type VerifyDocStatus = "required" | "pending" | "approved" | "rejected";

export interface ProviderVerifyDoc {
	documentId: string;
	isVerify: boolean | null;
	documentImage: string | null;
	status: VerifyDocStatus;
}

export interface ProviderDocumentDelivery {
	id: string;
	documentId: string;
	deliveryType: string;
	status: string;
	note: string | null;
	signedDocumentUrl: string | null;
	sentAt: string | null;
	acknowledgedAt: string | null;
	respondedAt: string | null;
	documentTitle: string | null;
	documentCategory: string | null;
	fileName: string | null;
	storagePath: string | null;
}

export interface ProviderDocumentRequest {
	id: string;
	documentId: string;
	note: string | null;
	status: string;
	verifyDocumentId: string | null;
	createdAt: string | null;
	documentName: string | null;
	documentDescription: string | null;
}

function optionalString(row: Record<string, unknown>, ...keys: string[]): string | null {
	for (const key of keys) {
		if (row[key] != null) return String(row[key]);
	}
	return null;
}

export function normalizeProviderDocumentDelivery(
	row: Record<string, unknown>,
): ProviderDocumentDelivery {
	return {
		id: String(row.id ?? ""),
		documentId: String(row.documentId ?? row.document_id ?? ""),
		deliveryType: String(row.deliveryType ?? row.delivery_type ?? ""),
		status: String(row.status ?? ""),
		note: optionalString(row, "note"),
		signedDocumentUrl: optionalString(
			row,
			"signedDocumentUrl",
			"signed_document_url",
		),
		sentAt: optionalString(row, "sentAt", "sent_at"),
		acknowledgedAt: optionalString(row, "acknowledgedAt", "acknowledged_at"),
		respondedAt: optionalString(row, "respondedAt", "responded_at"),
		documentTitle: optionalString(row, "documentTitle", "document_title"),
		documentCategory: optionalString(row, "documentCategory", "document_category"),
		fileName: optionalString(row, "fileName", "file_name"),
		storagePath: optionalString(row, "storagePath", "storage_path"),
	};
}

export function normalizeProviderDocumentRequest(
	row: Record<string, unknown>,
): ProviderDocumentRequest {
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

export function isSignatureRequiredDelivery(deliveryType: string): boolean {
	return deliveryType.trim().toLowerCase() === "signature_required";
}

export function resolveProviderDocumentUrl(
	storagePath: string | null,
): string | null {
	const path = storagePath?.trim();
	if (!path) return null;

	try {
		const url = new URL(path);
		return url.protocol === "https:" ? url.href : null;
	} catch {
		const cleanPath = path.replace(/^\/+/, "");
		if (
			!cleanPath ||
			cleanPath.split("/").some((part) => part === "." || part === "..")
		) {
			return null;
		}
		// Internal documents are uploaded by lolelink-admin-staging to this public GCS bucket.
		const encodedPath = cleanPath
			.split("/")
			.map((part) => encodeURIComponent(part))
			.join("/");
		return `https://storage.googleapis.com/zemen_services/${encodedPath}`;
	}
}

function isSignupIdentityDocument(name: string): boolean {
	const lower = name.toLowerCase();
	return lower.includes("national") && lower.includes("id");
}

function sortIdentityDocs(a: IdentityDocument, b: IdentityDocument): number {
	const rank = (name: string) => {
		const lower = name.toLowerCase();
		if (lower.includes("front")) return 0;
		if (lower.includes("back")) return 1;
		return 2;
	};
	const diff = rank(a.name) - rank(b.name);
	return diff !== 0 ? diff : a.name.localeCompare(b.name);
}

export function resolveVerifyStatus(
	isVerify: boolean | null,
	hasImage: boolean,
): VerifyDocStatus {
	if (!hasImage) return "required";
	if (isVerify === true) return "approved";
	if (isVerify === false) return "rejected";
	return "pending";
}

function mapCatalogDoc(row: Record<string, unknown>): IdentityDocument | null {
	const id = String(row.id ?? "").trim();
	const name = String(row.name ?? "").trim();
	if (!id || !name) return null;
	const active = row.active;
	if (active === false || active === "false") return null;
	return {
		id,
		name,
		description: String(row.description ?? "").trim(),
		isRequired: true,
	};
}

export async function fetchSignupIdentityDocuments(): Promise<{
	documents: IdentityDocument[];
	error: string | null;
}> {
	if (isBackendMode()) {
		try {
			const rows = await apiFetch<Record<string, unknown>[]>(
				"/catalog/documents",
			);
			const documents = (rows ?? [])
				.map((row) => mapCatalogDoc(row))
				.filter((d): d is IdentityDocument => Boolean(d))
				.filter((d) => isSignupIdentityDocument(d.name))
				.sort(sortIdentityDocs);
			return { documents, error: null };
		} catch (e) {
			return {
				documents: [],
				error: e instanceof Error ? e.message : "Failed to load documents",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("documents")
		.select("id, name, active")
		.eq("active", true);

	if (error) return { documents: [], error: error.message };

	const documents = (data ?? [])
		.map((row) => {
			const r = row as Record<string, unknown>;
			const name = String(r.name ?? "").trim();
			return {
				id: String(r.id ?? ""),
				name,
				description: "",
				isRequired: true,
			};
		})
		.filter((d) => d.id && d.name && isSignupIdentityDocument(d.name))
		.sort(sortIdentityDocs);

	return { documents, error: null };
}

/** The catalog document used for the provider's business license, if configured. */
export async function fetchBusinessLicenseDocument(): Promise<IdentityDocument | null> {
	const isLicense = (name: string) => /licen[sc]e/i.test(name);
	if (isBackendMode()) {
		try {
			const rows = await apiFetch<Record<string, unknown>[]>("/catalog/documents");
			for (const row of rows ?? []) {
				const doc = mapCatalogDoc(row);
				if (doc && isLicense(doc.name)) return doc;
			}
		} catch {
			/* optional section */
		}
		return null;
	}
	const { data } = await getSupabase()
		.from("documents")
		.select("id, name, active")
		.eq("active", true);
	for (const row of data ?? []) {
		const r = row as Record<string, unknown>;
		const name = String(r.name ?? "").trim();
		const id = String(r.id ?? "");
		if (id && name && isLicense(name)) {
			return { id, name, description: "", isRequired: true };
		}
	}
	return null;
}

export async function fetchDocumentsBySubCategory(
	subCategoryId: string,
): Promise<{ documents: IdentityDocument[]; error: string | null }> {
	if (!subCategoryId) return { documents: [], error: null };

	if (isBackendMode()) {
		try {
			const rows = await apiFetch<Record<string, unknown>[]>(
				`/catalog/sub-categories/${subCategoryId}/documents`,
			);
			const documents: IdentityDocument[] = [];
			for (const row of rows ?? []) {
				const doc =
					row.document && typeof row.document === "object"
						? (row.document as Record<string, unknown>)
						: row;
				const mapped = mapCatalogDoc(doc);
				if (!mapped) continue;
				mapped.description = String(row.description ?? mapped.description).trim();
				mapped.isRequired = row.isRequired !== false && row.is_required !== false;
				documents.push(mapped);
			}
			documents.sort(sortIdentityDocs);
			return { documents, error: null };
		} catch (e) {
			return {
				documents: [],
				error: e instanceof Error ? e.message : "Failed to load documents",
			};
		}
	}

	const { data: linkRows, error: linkErr } = await getSupabase()
		.from("sub_category_documents")
		.select("documentId, description, isRequired")
		.eq("subCategoryId", subCategoryId)
		.or("isRequired.is.null,isRequired.eq.true");

	if (linkErr) return { documents: [], error: linkErr.message };

	const descById = new Map<string, string>();
	const ids: string[] = [];
	for (const row of linkRows ?? []) {
		const r = row as Record<string, unknown>;
		const id = String(r.documentId ?? "").trim();
		if (!id || descById.has(id)) continue;
		ids.push(id);
		descById.set(id, String(r.description ?? "").trim());
	}
	if (ids.length === 0) return { documents: [], error: null };

	const { data, error } = await getSupabase()
		.from("documents")
		.select("id, name, active")
		.eq("active", true)
		.in("id", ids);

	if (error) return { documents: [], error: error.message };

	const byId = new Map(
		(data ?? []).map((row) => {
			const r = row as Record<string, unknown>;
			return [String(r.id ?? ""), r] as const;
		}),
	);

	const documents: IdentityDocument[] = [];
	for (const id of ids) {
		const r = byId.get(id);
		if (!r) continue;
		const name = String(r.name ?? "").trim();
		if (!name) continue;
		documents.push({
			id,
			name,
			description: descById.get(id) ?? "",
			isRequired: true,
		});
	}
	documents.sort(sortIdentityDocs);
	return { documents, error: null };
}

export async function fetchProviderVerifyDocuments(providerId: string): Promise<{
	byDocumentId: Record<string, ProviderVerifyDoc>;
	error: string | null;
}> {
	if (isBackendMode()) {
		try {
			const rows = await apiFetch<Record<string, unknown>[]>(
				"/providers/me/documents",
				{ auth: true },
			);
			const byDocumentId: Record<string, ProviderVerifyDoc> = {};
			for (const row of rows ?? []) {
				const id = String(row.documentId ?? row.document_id ?? "");
				if (!id || byDocumentId[id]) continue;
				const isVerifyRaw = row.isVerify ?? row.is_verify;
				const isVerify =
					isVerifyRaw == null ? null : Boolean(isVerifyRaw);
				const imageRaw = row.documentImage ?? row.document_image;
				const documentImage =
					imageRaw != null && String(imageRaw).trim()
						? String(imageRaw)
						: null;
				byDocumentId[id] = {
					documentId: id,
					isVerify,
					documentImage,
					status: resolveVerifyStatus(isVerify, Boolean(documentImage)),
				};
			}
			return { byDocumentId, error: null };
		} catch (e) {
			return {
				byDocumentId: {},
				error: e instanceof Error ? e.message : "Failed to load verify docs",
			};
		}
	}

	const { data, error } = await getSupabase()
		.from("verify_documents")
		.select("documentId, isVerify, documentImage")
		.eq("providerId", providerId)
		.order("createdAt", { ascending: false });

	if (error) return { byDocumentId: {}, error: error.message };

	const byDocumentId: Record<string, ProviderVerifyDoc> = {};
	for (const row of data ?? []) {
		const r = row as Record<string, unknown>;
		const id = String(r.documentId ?? "");
		if (!id || byDocumentId[id]) continue;
		const isVerify = r.isVerify == null ? null : Boolean(r.isVerify);
		const documentImage =
			r.documentImage != null && String(r.documentImage).trim()
				? String(r.documentImage)
				: null;
		byDocumentId[id] = {
			documentId: id,
			isVerify,
			documentImage,
			status: resolveVerifyStatus(isVerify, Boolean(documentImage)),
		};
	}
	return { byDocumentId, error: null };
}

export async function fetchProviderDocumentDeliveries(): Promise<{
	deliveries: ProviderDocumentDelivery[];
	error: string | null;
}> {
	if (!isBackendMode()) {
		return {
			deliveries: [],
			error: "Document deliveries are unavailable outside backend mode.",
		};
	}
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/providers/me/document-deliveries",
			{ auth: true },
		);
		const deliveries = (rows ?? [])
			.map(normalizeProviderDocumentDelivery)
			.filter((delivery) => delivery.id);
		return { deliveries, error: null };
	} catch (e) {
		return {
			deliveries: [],
			error: e instanceof Error ? e.message : "Failed to load deliveries",
		};
	}
}

export async function fetchProviderDocumentRequests(
	status = "pending",
): Promise<{
	requests: ProviderDocumentRequest[];
	error: string | null;
}> {
	if (!isBackendMode()) {
		return {
			requests: [],
			error: "Document requests are unavailable outside backend mode.",
		};
	}
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/providers/me/document-requests",
			{ auth: true, query: { status } },
		);
		const requests = (rows ?? [])
			.map(normalizeProviderDocumentRequest)
			.filter((request) => request.id);
		return { requests, error: null };
	} catch (e) {
		return {
			requests: [],
			error: e instanceof Error ? e.message : "Failed to load requests",
		};
	}
}

export async function uploadSignedDocumentDelivery(
	deliveryId: string,
	file: File,
): Promise<{ error: string | null }> {
	if (!isBackendMode()) {
		return { error: "Signed document upload requires backend mode." };
	}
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
			`/providers/me/document-deliveries/${encodeURIComponent(deliveryId)}/upload-signed`,
			{
				method: "POST",
				auth: true,
				body: { signedDocumentUrl: uploadedUrl },
			},
		);
		return { error: null };
	} catch (e) {
		const message =
			e instanceof Error ? e.message : "Signed document upload failed.";
		if (uploadedUrl) {
			try {
				await apiFetch("/storage/delete", {
					method: "DELETE",
					auth: true,
					query: { url: uploadedUrl },
				});
			} catch (cleanupError) {
				const cleanupMessage =
					cleanupError instanceof Error
						? cleanupError.message
						: "File cleanup failed.";
				return { error: `${message} Uploaded file cleanup failed: ${cleanupMessage}` };
			}
		}
		return { error: message };
	}
}

export async function acknowledgeDocumentDelivery(
	deliveryId: string,
): Promise<{ error: string | null }> {
	if (!isBackendMode()) return { error: "Not available" };
	try {
		await apiFetch(
			`/providers/me/document-deliveries/${deliveryId}/acknowledge`,
			{ method: "POST", auth: true, body: {} },
		);
		return { error: null };
	} catch (e) {
		return {
			error: e instanceof Error ? e.message : "Acknowledge failed",
		};
	}
}
