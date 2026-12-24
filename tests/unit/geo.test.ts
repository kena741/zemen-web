import { describe, expect, it } from "vitest";

import { sortByDistance } from "@/lib/geo";

describe("sortByDistance", () => {
	it("orders mapped services by proximity and leaves missing coordinates last", () => {
		const services = [
			{ name: "far", latitude: 9.1, longitude: 38 },
			{ name: "unmapped", latitude: null, longitude: null },
			{ name: "near", latitude: 9.001, longitude: 38 },
		];

		expect(
			sortByDistance(services, { latitude: 9, longitude: 38 }).map(
				(service) => service.name,
			),
		).toEqual(["near", "far", "unmapped"]);
	});
});
