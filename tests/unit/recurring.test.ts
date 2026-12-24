import { afterEach, describe, expect, it, vi } from "vitest";

import {
	addBillingInterval,
	isNextCyclePaymentDue,
	isRecurringBookingTerminal,
} from "@/lib/recurring";

afterEach(() => {
	vi.useRealTimers();
});

describe("recurring billing periods", () => {
	it("clamps month, quarter, and year intervals to the target month", () => {
		const jan31 = new Date("2026-01-31T10:20:00.000Z");
		expect(addBillingInterval(jan31, "MONTH").toISOString()).toBe(
			"2026-02-28T10:20:00.000Z",
		);
		expect(addBillingInterval(jan31, "QUARTER").toISOString()).toBe(
			"2026-04-30T10:20:00.000Z",
		);
		expect(
			addBillingInterval(new Date("2024-02-29T10:20:00.000Z"), "YEAR").toISOString(),
		).toBe("2025-02-28T10:20:00.000Z");
	});

	it("opens the next-cycle payment window and blocks terminal bookings", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-02-25T12:00:00.000Z"));
		const booking = {
			isRecurring: true,
			paymentCompleted: true,
			currentPeriodEnd: "2026-02-28T12:00:00.000Z",
			paymentWindowDays: 3,
		};

		expect(isNextCyclePaymentDue(booking)).toBe(true);
		expect(
			isNextCyclePaymentDue({ ...booking, status: "admin_paid", nextCycleDue: true }),
		).toBe(false);
		expect(isRecurringBookingTerminal("Admin Paid")).toBe(true);
	});
});
