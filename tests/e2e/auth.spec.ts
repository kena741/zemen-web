import { ensureEnglish, expect, test } from "./fixtures";

test.describe("auth pages", () => {
	test("login shows customer/provider toggle and form", async ({ page }) => {
		await page.goto("/login");
		await ensureEnglish(page);
		await expect(page.getByRole("tab", { name: /^customer$/i })).toBeVisible();
		await expect(page.getByRole("tab", { name: /^provider$/i })).toBeVisible();
		await expect(page.getByRole("button", { name: /sign in as/i })).toBeVisible();
		await expect(
			page.getByRole("link", { name: /forgot password/i }),
		).toBeVisible();
	});

	test("forgot password supports email and phone", async ({ page }) => {
		await page.goto("/forgot-password");
		await ensureEnglish(page);
		await expect(page.getByRole("button", { name: /send code/i })).toBeVisible();

		await page.getByRole("button", { name: /^phone$/i }).click();
		await expect(page.getByPlaceholder("+251…")).toBeVisible();

		await page.getByRole("button", { name: /^email$/i }).click();
		await expect(page.locator('input[type="email"]')).toBeVisible();
	});

	test("signup page loads", async ({ page }) => {
		await page.goto("/signup");
		await ensureEnglish(page);
		await expect(
			page.getByRole("button", { name: /^continue$/i }).first(),
		).toBeVisible();
	});

	test("login empty submit stays on login", async ({ page }) => {
		await page.goto("/login");
		await ensureEnglish(page);
		await page.getByRole("button", { name: /sign in as/i }).click();
		await expect(page).toHaveURL(/\/login/);
	});
});

test.describe("sign-up flow", () => {
	test("sign in carries the booking over to sign up", async ({ page }) => {
		await page.goto("/login?next=%2Fservice%2Fbook%2Fabc");
		await ensureEnglish(page);
		await expect(page.getByRole("tab", { name: /^customer$/i })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await page.getByRole("link", { name: /create a free account/i }).click();
		await expect(page).toHaveURL(/\/signup\?mode=service&next=%2Fservice%2Fbook%2Fabc/);
	});

	test("customer sign up reaches the code screen and can change the number", async ({ page }) => {
		// No real SMS or database lookups from this test.
		await page.route("**/rest/v1/customer**", (route) => route.fulfill({ json: [] }));
		await page.route("**/api/sms/send-otp", (route) =>
			route.fulfill({ json: { acknowledge: "success", response: { verificationId: "v1" } } }),
		);
		await page.route("**/api/sms/verify-otp", (route) =>
			route.fulfill({ status: 400, json: { success: false, error: "Invalid code" } }),
		);

		await page.goto("/signup");
		await ensureEnglish(page);
		await page.getByRole("button", { name: /^continue$/i }).click();
		await expect(page.locator("#firstName")).toBeFocused();

		await page.locator("#firstName").fill("Ada");
		await page.locator("#lastName").fill("Lovelace");
		await page.locator("#phone").fill("0911223344");
		await page.locator("#password").fill("secret1");
		await page.locator("#terms").check();
		await page.getByRole("button", { name: /^continue$/i }).click();

		await expect(page).toHaveURL(/\/verify-phone/);
		await expect(page.getByText(/texted a 6-digit code/i)).toBeVisible();
		await page.locator("#otp").fill("123456");
		await expect(page.getByText("Invalid code")).toBeVisible();

		await page.getByRole("link", { name: /change number/i }).click();
		await expect(page.locator("#firstName")).toHaveValue("Ada");
		await expect(page.locator("#phone")).toHaveValue("0911223344");
	});
});
