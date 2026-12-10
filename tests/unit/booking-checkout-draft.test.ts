import { describe, expect, it } from "vitest";
import { isBookingCheckoutDraft } from "@/lib/booking-checkout-draft";

describe("isBookingCheckoutDraft", () => {
	it("accepts a full draft", () => {
		expect(
			isBookingCheckoutDraft({
				customerId: "c1",
				providerId: "p1",
				serviceId: "s1",
				firstName: "A",
				lastName: "B",
				phoneNumber: "09",
				bookingDate: "2026-01-01",
				startTime: "2026-01-01T10:00:00",
				address: "Addis",
				quantity: 1,
				price: 100,
			}),
		).toBe(true);
	});

	it("rejects incomplete payload", () => {
		expect(isBookingCheckoutDraft({ customerId: "c1" })).toBe(false);
		expect(isBookingCheckoutDraft(null)).toBe(false);
	});
});
