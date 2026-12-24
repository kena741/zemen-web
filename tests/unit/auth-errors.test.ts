import { describe, expect, it } from "vitest";

import { getLoginSwitchMode, toAuthErrorKey } from "@/lib/auth/errors";
import { friendlyLoginError } from "@/services/auth/authApi";

describe("friendlyLoginError / toAuthErrorKey", () => {
	it("maps common auth failures to i18n keys", () => {
		expect(friendlyLoginError("Invalid login credentials")).toBe(
			"authErrorCredentials",
		);
		expect(friendlyLoginError("Email not confirmed")).toBe(
			"authErrorEmailNotConfirmed",
		);
		expect(friendlyLoginError("Failed to fetch")).toBe("authErrorNetwork");
		expect(friendlyLoginError("No account found for this phone")).toBe(
			"authErrorNoPhoneAccount",
		);
	});

	it("hides technical exceptions", () => {
		expect(friendlyLoginError("TypeError: exception errno")).toBe(
			"authErrorGeneric",
		);
		expect(friendlyLoginError("")).toBe("authErrorGeneric");
	});

	it("passes through known keys", () => {
		expect(toAuthErrorKey("authErrorNotProvider")).toBe("authErrorNotProvider");
		expect(toAuthErrorKey("passwordMinLength")).toBe("passwordMinLength");
	});

	it("maps unknown readable messages to generic", () => {
		expect(friendlyLoginError("Account is locked")).toBe("authErrorGeneric");
	});

	it("maps staging role mismatch messages", () => {
		expect(
			friendlyLoginError(
				"Account does not possess the required 'provider' role.",
			),
		).toBe("authErrorNotProvider");
		expect(
			friendlyLoginError(
				"Account does not possess the required 'customer' role.",
			),
		).toBe("authErrorNotCustomer");
	});

	it("offers the other account role after phone login failures", () => {
		expect(
			getLoginSwitchMode("authErrorCredentials", "provider", true),
		).toBe("service");
		expect(
			getLoginSwitchMode("authErrorNoPhoneAccount", "service", true),
		).toBe("provider");
		expect(
			getLoginSwitchMode("authErrorGeneric", "provider", true),
		).toBe("service");
		expect(
			getLoginSwitchMode("authErrorNetwork", "provider", true),
		).toBeNull();
		expect(
			getLoginSwitchMode("authErrorCredentials", "provider", false),
		).toBeNull();
	});

	it("maps backend PR #9 credential and inactive messages", () => {
		expect(friendlyLoginError("Invalid email/phone or password.")).toBe(
			"authErrorCredentials",
		);
		expect(
			friendlyLoginError(
				"This account has been deactivated. Please contact support.",
			),
		).toBe("authErrorAccountDisabled");
		expect(
			friendlyLoginError(
				"A customer account with this email or phone is already registered.",
			),
		).toBe("signupPhoneAlreadyRegistered");
		expect(friendlyLoginError("Invalid or expired OTP code.")).toBe(
			"invalidCode",
		);
		expect(friendlyLoginError("Incorrect current password.")).toBe(
			"providerPasswordIncorrect",
		);
		expect(
			friendlyLoginError(
				"New password must be different from the current password.",
			),
		).toBe("providerPasswordMustDiffer");
		expect(friendlyLoginError("Refresh token has been revoked.")).toBe(
			"authErrorSessionExpired",
		);
		expect(toAuthErrorKey("deleteAccountFailed")).toBe("deleteAccountFailed");
	});
});
