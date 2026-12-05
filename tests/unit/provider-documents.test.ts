import { describe, expect, it } from "vitest";

import { resolveVerifyStatus } from "@/services/provider/documentsApi";

describe("resolveVerifyStatus", () => {
	it("maps empty / pending / approved / rejected", () => {
		expect(resolveVerifyStatus(null, false)).toBe("required");
		expect(resolveVerifyStatus(null, true)).toBe("pending");
		expect(resolveVerifyStatus(true, true)).toBe("approved");
		expect(resolveVerifyStatus(false, true)).toBe("rejected");
	});
});
