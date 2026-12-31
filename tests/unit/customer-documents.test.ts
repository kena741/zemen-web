import { describe, expect, it } from "vitest";

import { buildDocumentEntryQuery } from "@/lib/provider-document-entry";
import {
	customerDocumentStatus,
	normalizeCustomerDocument,
	normalizeCustomerDocumentDelivery,
	normalizeCustomerDocumentRequest,
} from "@/services/customer/documentsApi";

describe("customer documents API mapping", () => {
	it("maps camelCase verification documents and derives review status", () => {
		const pending = normalizeCustomerDocument({
			id: "doc-1",
			documentId: "type-1",
			documentName: "National ID front",
			documentImage: "https://storage.example/id.jpg",
			isVerify: null,
			createdAt: "2026-12-25T08:04:58Z",
		});
		expect(pending).toMatchObject({
			id: "doc-1",
			documentId: "type-1",
			documentName: "National ID front",
			isVerify: null,
		});
		expect(customerDocumentStatus(pending)).toBe("pending");

		const rejected = normalizeCustomerDocument({
			id: "doc-2",
			document_id: "type-1",
			document_image: "https://storage.example/id.jpg",
			is_verify: false,
			rejection_reason: "Blurry image",
		});
		expect(rejected.rejectionReason).toBe("Blurry image");
		expect(customerDocumentStatus(rejected)).toBe("rejected");
		expect(
			customerDocumentStatus(
				normalizeCustomerDocument({
					id: "doc-3",
					isVerify: true,
					documentImage: "https://storage.example/id.jpg",
				}),
			),
		).toBe("approved");
	});

	it("normalizes customer deliveries and requests", () => {
		const delivery = normalizeCustomerDocumentDelivery({
			id: "delivery-1",
			documentId: "document-1",
			deliveryType: "signature_required",
			status: "signed_uploaded",
			signedDocumentUrl: "https://storage.example/signed.pdf",
			storagePath: "internal/customer-agreement.pdf",
		});
		expect(delivery).toMatchObject({
			documentId: "document-1",
			deliveryType: "signature_required",
			signedDocumentUrl: "https://storage.example/signed.pdf",
		});

		expect(
			normalizeCustomerDocumentRequest({
				id: "request-1",
				document_id: "document-1",
				document_name: "National ID",
				document_description: "Clear photo",
				status: "pending",
				created_at: "2026-12-25T08:04:58Z",
			}),
		).toMatchObject({
			id: "request-1",
			documentId: "document-1",
			documentName: "National ID",
			status: "pending",
		});
	});
});

describe("buildDocumentEntryQuery", () => {
	it("preserves notification deep-link params", () => {
		expect(
			buildDocumentEntryQuery({
				delivery_id: "delivery-1",
				requestId: "request-1",
				ignored: "x",
			}),
		).toBe("delivery_id=delivery-1&requestId=request-1");
		expect(buildDocumentEntryQuery({})).toBe("");
	});
});
