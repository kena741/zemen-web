import { z } from "zod";

import type { AppMode } from "@/lib/brand";
import {
	validateEmail,
	validateEmailOrPhone,
	validateLoginPhoneNumber,
} from "@/lib/phone";

export function createLoginSchema(passwordMinLengthMessage: string) {
	return z.object({
		emailOrPhone: z.string().trim().superRefine((value, context) => {
			const error = validateEmailOrPhone(value);
			if (error) {
				context.addIssue({ code: "custom", message: error });
			}
		}),
		password: z.string().min(6, passwordMinLengthMessage),
	});
}

export function createSignupSchema(
	mode: AppMode,
	messages: {
		requiredNames: string;
		acceptTerms: string;
		passwordMinLength: string;
		passwordMismatch: string;
	},
) {
	return z
		.object({
			firstName: z.string().trim().min(1, messages.requiredNames),
			lastName: z.string().trim().min(1, messages.requiredNames),
			phone: z.string().trim().superRefine((value, context) => {
				const error = validateLoginPhoneNumber(value);
				if (error) {
					context.addIssue({ code: "custom", message: error });
				}
			}),
			email: z.string().trim().superRefine((value, context) => {
				if (mode !== "provider" && !value) return;
				const error = validateEmail(value);
				if (error) {
					context.addIssue({ code: "custom", message: error });
				}
			}),
			terms: z.boolean().refine(Boolean, messages.acceptTerms),
			confirm: z.string().min(6, messages.passwordMinLength),
			password: z.string().min(6, messages.passwordMinLength),
		})
		.superRefine((values, context) => {
			if (values.password !== values.confirm) {
				context.addIssue({
					code: "custom",
					path: ["confirm"],
					message: messages.passwordMismatch,
				});
			}
		});
}
