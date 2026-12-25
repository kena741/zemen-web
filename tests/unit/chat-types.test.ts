import { describe, expect, it } from "vitest";

import { mapInboxRow } from "@/services/chat/types";

describe("mapInboxRow", () => {
	it("selects the other participant when the current user is either side", () => {
		expect(
			mapInboxRow(
				{ id: "thread-1", senderId: "customer-1", receiverId: "provider-1" },
				"provider-1",
			).peerId,
		).toBe("customer-1");
	});

	it("prefers an explicit peer id and never falls back to an unknown sender", () => {
		expect(
			mapInboxRow({ peer_id: "customer-1" }, "provider-1").peerId,
		).toBe("customer-1");
		expect(
			mapInboxRow(
				{ senderId: "customer-1", receiverId: "provider-1" },
				"unmatched-user",
			).peerId,
		).toBe("");
	});
});
