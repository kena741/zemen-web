import { expect, test } from "./fixtures";

const SERVICE_ID = "svc-1";
const BOOKING_ID = "bk-1";
const TX_REF = "tx-mock-1";

test.describe("telebirr booking payment", () => {
	test("provider phone shows after Telebirr platform fee payment", async ({ page }) => {
		// Inject a stored session so the app treats the user as logged in.
		await page.addInitScript(() => {
			window.localStorage.setItem("zemen_access_token", "test-access-token");
			window.localStorage.setItem("zemen_refresh_token", "test-refresh-token");
			window.localStorage.setItem("zemen.locale", "en");
		});

		// Auth endpoints.
		await page.route("**/api/v1/auth/me", (route) =>
			route.fulfill({
				json: { userId: "user-1", email: "cust@test.com" },
			}),
		);
		await page.route("**/api/v1/auth/session/restore", (route) =>
			route.fulfill({ status: 404, json: {} }),
		);
		await page.route("**/api/v1/customers/me", (route) =>
			route.fulfill({
				json: {
					id: "cust-1",
					userId: "user-1",
					fullName: "Test Customer",
					email: "cust@test.com",
					phone: "0911223344",
					walletAmount: "0",
					active: true,
					customerAddresses: [
						{ id: "addr-1", address: "Addis Ababa", isDefault: true },
					],
				},
			}),
		);

		// Service detail.
		await page.route(`**/api/v1/catalog/services/${SERVICE_ID}`, (route) =>
			route.fulfill({
				json: {
					id: SERVICE_ID,
					providerId: "prov-1",
					serviceName: "Test Service",
					price: "100",
					type: "fixed",
					status: true,
					approved: true,
					archived: false,
					allowsCustomOffer: false,
					discount: null,
					description: "A test service",
					pricingType: "one_time",
					prePayment: false,
					prePaymentPercent: null,
					billingInterval: null,
					billingIntervalCount: null,
					serviceImage: [],
				},
			}),
		);

		// Coupons + settings.
		await page.route("**/api/v1/catalog/coupons", (route) =>
			route.fulfill({ json: [] }),
		);
		await page.route("**/api/v1/config/settings/constant", (route) =>
			route.fulfill({ json: { data: {} } }),
		);
		await page.route("**/api/v1/config/banners", (route) =>
			route.fulfill({ json: [] }),
		);

		// Telebirr create order.
		await page.route("**/api/pay/telebirr", (route) =>
			route.fulfill({
				json: {
					status: "success",
					checkout_url: `/pay/done?purpose=booking&amount=100&bookingId=&tx_ref=${TX_REF}`,
					tx_ref: TX_REF,
					mode: "h5",
				},
			}),
		);

		// Telebirr verify -> creates booking.
		await page.route("**/api/pay/verify", (route) =>
			route.fulfill({
				json: {
					status: "success",
					purpose: "booking",
					gateway: "telebirr",
					tx_ref: TX_REF,
					bookingId: BOOKING_ID,
				},
			}),
		);

		// Booking detail after payment.
		await page.route(`**/api/v1/customers/me/bookings/${BOOKING_ID}`, (route) =>
			route.fulfill({
				json: {
					id: BOOKING_ID,
					customerId: "cust-1",
					providerId: "prov-1",
					serviceId: SERVICE_ID,
					firstName: "Test",
					lastName: "Customer",
					phoneNumber: "0911223344",
					providerName: "Test Provider",
					providerPhone: "+251911000000",
					status: "pending",
					paymentCompleted: true,
					paymentStatus: "payment_completed",
					paymentType: "telebirr",
					totalAmount: "100",
					subTotal: "100",
					quantity: "1",
					description: "test",
					bookingDate: new Date().toISOString(),
					startTime: new Date().toISOString(),
					createdAt: new Date().toISOString(),
					bookingAddress: { address: "Addis Ababa" },
					serviceDetails: {
						id: SERVICE_ID,
						serviceName: "Test Service",
						serviceImage: [],
					},
				},
			}),
		);
		// Also handle list endpoint just in case.
		await page.route("**/api/v1/customers/me/bookings", (route) =>
			route.fulfill({ json: { items: [], meta: {} } }),
		);

		await page.goto(`/service/book/${SERVICE_ID}`);
		await expect(page).toHaveURL(new RegExp(`/service/book/${SERVICE_ID}`));

		// Step 1: address is auto-filled from saved addresses; ensure description.
		const addrBox = page.getByPlaceholder(/street/i).first();
		if (await addrBox.count()) {
			if (!(await addrBox.inputValue())) await addrBox.fill("Addis Ababa");
		}
		const desc = page.locator("textarea").first();
		await desc.fill("This is a test booking description long enough");

		// Move to step 2.
		await page.getByRole("button", { name: /continue|next/i }).first().click();

		// Open payment dialog.
		await page.getByRole("button", { name: /confirm/i }).first().click();

		// Submit payment (Telebirr).
		await page.getByRole("button", { name: /pay now/i }).first().click();

		// Should redirect to /pay/done then to booking detail.
		await expect(page).toHaveURL(/\/service\/bookings\//, { timeout: 30_000 });

		// Provider phone should show.
		await expect(page.getByText("+251911000000")).toBeVisible({ timeout: 15_000 });
	});
});
