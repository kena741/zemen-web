import { describe, expect, it } from "vitest";

import {
	localizeCategoryName,
	localizeSubCategoryName,
} from "@/lib/i18n/catalog-names";

describe("catalog name localization", () => {
	it("translates category and subcategory labels for Amharic", () => {
		expect(localizeCategoryName("Art & Design", "am")).toBe(
			"ስነ-ጥበብ እና ዲዛይን",
		);
		expect(localizeSubCategoryName(" Waiters ", "am")).toBe("አስተናጋጅ");
	});

	it("keeps English and unknown catalog names readable", () => {
		expect(localizeCategoryName("Art & Design", "en")).toBe("Art & Design");
		expect(localizeSubCategoryName("New category", "am")).toBe("New category");
		expect(localizeSubCategoryName("toString", "am")).toBe("toString");
	});
});
