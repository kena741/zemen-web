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
	documentTitle: string | null;
	fileName: string | null;
	storagePath: string | null;
}

export interface ProviderDocumentRequest {
	id: string;
	documentId: string;
	note: string | null;
	status: string;
	documentName: string | null;
	documentDescription: string | null;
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
	if (!isBackendMode()) return { deliveries: [], error: null };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/providers/me/document-deliveries",
			{ auth: true },
		);
		const deliveries = (rows ?? []).map((row) => ({
			id: String(row.id ?? ""),
			documentId: String(row.documentId ?? row.document_id ?? ""),
			deliveryType: String(row.deliveryType ?? row.delivery_type ?? ""),
			status: String(row.status ?? ""),
			note: row.note != null ? String(row.note) : null,
			signedDocumentUrl:
				row.signedDocumentUrl != null || row.signed_document_url != null
					? String(row.signedDocumentUrl ?? row.signed_document_url)
					: null,
			documentTitle:
				row.documentTitle != null || row.document_title != null
					? String(row.documentTitle ?? row.document_title)
					: null,
			fileName:
				row.fileName != null || row.file_name != null
					? String(row.fileName ?? row.file_name)
					: null,
			storagePath:
				row.storagePath != null || row.storage_path != null
					? String(row.storagePath ?? row.storage_path)
					: null,
		}));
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
	if (!isBackendMode()) return { requests: [], error: null };
	try {
		const rows = await apiFetch<Record<string, unknown>[]>(
			"/providers/me/document-requests",
			{ auth: true, query: { status } },
		);
		const requests = (rows ?? []).map((row) => ({
			id: String(row.id ?? ""),
			documentId: String(row.documentId ?? row.document_id ?? ""),
			note: row.note != null ? String(row.note) : null,
			status: String(row.status ?? ""),
			documentName:
				row.documentName != null || row.document_name != null
					? String(row.documentName ?? row.document_name)
					: null,
			documentDescription:
				row.documentDescription != null || row.document_description != null
					? String(row.documentDescription ?? row.document_description)
					: null,
		}));
		return { requests, error: null };
	} catch (e) {
		return {
			requests: [],
			error: e instanceof Error ? e.message : "Failed to load requests",
		};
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
