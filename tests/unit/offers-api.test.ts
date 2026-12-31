import { describe, expect, it } from "vitest";

import { mapOffer } from "@/services/offers/offersApi";

describe("mapOffer", () => {
	it("maps nested service images and booking details from backend rows", () => {
		expect(
			mapOffer({
				id: "offer-1",
				service_id: "service-1",
				service: {
					serviceName: "House cleaning",
					serviceImage: [{ public_url: "https://example.com/cleaning.jpg" }],
				},
				booking_date: "2026-01-10T10:00:00.000Z",
				booking_address: { address: "Bole", locality: "Addis Ababa" },
			}),
		).toMatchObject({
			serviceName: "House cleaning",
			serviceImage: "https://example.com/cleaning.jpg",
			bookingDate: "2026-01-10T10:00:00.000Z",
			bookingAddress: "Bole, Addis Ababa",
		});
	});

	it("does not stringify image arrays into invalid comma-separated URLs", () => {
		expect(
			mapOffer({
				id: "offer-2",
				serviceImage: ["https://example.com/one.jpg", "https://example.com/two.jpg"],
			}).serviceImage,
		).toBe("https://example.com/one.jpg");
	});
});
