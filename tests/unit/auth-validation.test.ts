import { describe, expect, it } from "vitest";

import { createLoginSchema, createSignupSchema } from "@/lib/auth-validation";

const signupMessages = {
	requiredNames: "Names are required",
	acceptTerms: "Please accept the terms",
	passwordMinLength: "Password must be at least 6 characters",
	passwordMismatch: "Passwords do not match",
};

const validSignup = {
	firstName: "Ada",
	lastName: "Lovelace",
	phone: "911223344",
	email: "",
	password: "secret1",
	confirm: "secret1",
	terms: true,
};

describe("auth validation schemas", () => {
	it("accepts a customer signup without an optional email", () => {
		expect(createSignupSchema("service", signupMessages).safeParse(validSignup).success).toBe(
			true,
		);
	});

	it("requires provider email and validates phone, terms, and matching passwords", () => {
		const result = createSignupSchema("provider", signupMessages).safeParse({
			...validSignup,
			phone: "123",
			password: "secret1",
			confirm: "other1",
			terms: false,
		});

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues.map((issue) => issue.message)).toEqual(
				expect.arrayContaining([
					"Email is Required",
					"Phone number must be 9 or 10 digits",
					"Please accept the terms",
					"Passwords do not match",
				]),
			);
		}
	});

	it("validates sign-in identifier and password", () => {
		const schema = createLoginSchema("Password must be at least 6 characters");

		expect(schema.safeParse({ emailOrPhone: "911223344", password: "secret1" }).success).toBe(
			true,
		);
		expect(
			schema.safeParse({ emailOrPhone: "invalid", password: "short" }).success,
		).toBe(false);
	});
});
