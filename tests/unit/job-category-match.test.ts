import { describe, expect, it } from "vitest";

import {
	isAdminApprovedJobRequest,
	jobMatchesProviderCategories,
	mapJobRequestRow,
} from "@/services/jobs/jobsApi";

describe("jobMatchesProviderCategories", () => {
	it("rejects same parent category with different subcategory", () => {
		expect(
			jobMatchesProviderCategories(
				{ categoryIds: ["domestic"], subCategoryIds: ["catering"] },
				{
					categoryIds: new Set(["domestic"]),
					subCategoryIds: new Set(["cleaning"]),
				},
			),
		).toBe(false);
	});

	describe("admin-approved job requests", () => {
		it("only exposes accepted requests to providers", () => {
			expect(isAdminApprovedJobRequest({ status: "accepted" })).toBe(true);
			expect(isAdminApprovedJobRequest({ status: "pending" })).toBe(false);
			expect(isAdminApprovedJobRequest({ status: null })).toBe(false);
		});

		it("maps accepted-bid payment state and bid descriptions", () => {
			const job = mapJobRequestRow({
				id: "job-1",
				status: "accepted",
				providerId: "provider-1",
				bidPrice: "500",
				is_paid: true,
				bidList: [{ providerId: "provider-1", message: "Includes materials." }],
			});

			expect(job.bidPrice).toBe("500");
			expect(job.isPaid).toBe(true);
			expect(job.bidList[0]?.note).toBe("Includes materials.");
		});
	});

	it("matches on shared subcategory id", () => {
		expect(
			jobMatchesProviderCategories(
				{ categoryIds: ["other"], subCategoryIds: ["plumber"] },
				{
					categoryIds: new Set(["maintenance"]),
					subCategoryIds: new Set(["plumber"]),
				},
			),
		).toBe(true);
	});

	it("rejects unrelated categories", () => {
		expect(
			jobMatchesProviderCategories(
				{ categoryIds: ["domestic"], subCategoryIds: ["catering"] },
				{
					categoryIds: new Set(["technical"]),
					subCategoryIds: new Set(["cctv"]),
				},
			),
		).toBe(false);
	});

	it("rejects job with no subcategory when provider has subcategories", () => {
		expect(
			jobMatchesProviderCategories(
				{ categoryIds: ["domestic"], subCategoryIds: [] },
				{
					categoryIds: new Set(["domestic"]),
					subCategoryIds: new Set(["cleaning"]),
				},
			),
		).toBe(false);
	});

	it("matches category when provider has no subcategories", () => {
		expect(
			jobMatchesProviderCategories(
				{ categoryIds: ["domestic"], subCategoryIds: ["catering"] },
				{
					categoryIds: new Set(["domestic"]),
					subCategoryIds: new Set(),
				},
			),
		).toBe(true);
	});
});
