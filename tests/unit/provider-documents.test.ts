import { describe, expect, it } from "vitest";

import {
	isSignatureRequiredDelivery,
	normalizeProviderDocumentDelivery,
	normalizeProviderDocumentRequest,
	resolveProviderDocumentUrl,
	resolveVerifyStatus,
} from "@/services/provider/documentsApi";

describe("resolveVerifyStatus", () => {
	it("maps empty / pending / approved / rejected", () => {
		expect(resolveVerifyStatus(null, false)).toBe("required");
		expect(resolveVerifyStatus(null, true)).toBe("pending");
		expect(resolveVerifyStatus(true, true)).toBe("approved");
		expect(resolveVerifyStatus(false, true)).toBe("rejected");
	});

	describe("provider document delivery mapping", () => {
		it("normalizes delivery and request responses from the API", () => {
			expect(
				normalizeProviderDocumentDelivery({
					id: "delivery-1",
					document_id: "document-1",
					delivery_type: "signature_required",
					status: "signed_uploaded",
					signed_document_url: "https://storage.example/signed.pdf",
					storage_path: "internal/provider-agreement.pdf",
				}),
			).toMatchObject({
				documentId: "document-1",
				deliveryType: "signature_required",
				status: "signed_uploaded",
				signedDocumentUrl: "https://storage.example/signed.pdf",
				storagePath: "internal/provider-agreement.pdf",
			});
			expect(isSignatureRequiredDelivery("SIGNATURE_REQUIRED")).toBe(true);
			expect(
				normalizeProviderDocumentRequest({
					id: "request-1",
					documentId: "document-1",
					documentName: "Business license",
					status: "pending",
					createdAt: "2026-12-25T08:04:58Z",
				}),
			).toMatchObject({
				documentId: "document-1",
				documentName: "Business license",
				status: "pending",
			});
		});

		it("resolves relative storage paths safely and accepts secure URLs", () => {
			expect(resolveProviderDocumentUrl("internal/legal agreement.pdf")).toBe(
				"https://storage.googleapis.com/zemen_services/internal/legal%20agreement.pdf",
			);
			expect(
				resolveProviderDocumentUrl("https://storage.example/legal.pdf"),
			).toBe("https://storage.example/legal.pdf");
			expect(resolveProviderDocumentUrl("../private.pdf")).toBeNull();
			expect(resolveProviderDocumentUrl("http://storage.example/legal.pdf")).toBeNull();
		});
	});
});
