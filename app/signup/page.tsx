"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Loader2Icon } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type AppMode } from "@/lib/brand";
import { createSignupSchema } from "@/lib/auth-validation";
import { useLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { sanitizeSignupRef } from "@/lib/signup-ref";
import {
	finishSignupLogin,
	signUpProvider,
} from "@/services/auth/signupApi";
import { phoneAlreadyRegistered } from "@/services/auth/authApi";
import { useAuth } from "@/store/useAuth";

type SignupField =
	| "firstName"
	| "lastName"
	| "phone"
	| "email"
	| "password"
	| "confirm"
	| "terms";

function SignupForm() {
	const router = useRouter();
	const search = useSearchParams();
	const { t } = useLocale();
	const { setMode, login } = useAuth();
	const initialMode = search.get("mode") === "provider" ? "provider" : "service";
	const signupSource = sanitizeSignupRef(search.get("ref"));
	const [mode, setLocalMode] = useState<AppMode>(initialMode);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [terms, setTerms] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [touched, setTouched] = useState<Partial<Record<SignupField, boolean>>>(
		{},
	);
	const [showAllValidation, setShowAllValidation] = useState(false);
	const signupSchema = createSignupSchema(mode, {
		requiredNames: `${t("firstName")} / ${t("lastName")}: ${t("commonRequired")}`,
		acceptTerms: t("signupAcceptTerms"),
		passwordMinLength: t("passwordMinLength"),
		passwordMismatch: t("passwordMismatch"),
	});
	const validation = signupSchema.safeParse({
		firstName,
		lastName,
		phone,
		email,
		password,
		confirm,
		terms,
	});
	const validationIssues = validation.success ? [] : validation.error.issues;

	function fieldError(field: SignupField): string | undefined {
		if (!showAllValidation && !touched[field]) return undefined;
		return validationIssues.find((issue) => issue.path[0] === field)?.message;
	}

	function touchField(field: SignupField) {
		setTouched((current) => ({ ...current, [field]: true }));
	}

	function modeLabel(option: AppMode) {
		return option === "provider" ? t("provider") : t("customer");
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setError(null);
		setShowAllValidation(true);
		if (!validation.success) {
			return;
		}
		const {
			firstName: validatedFirstName,
			lastName: validatedLastName,
			phone: validatedPhone,
			email: validatedEmail,
			password: validatedPassword,
		} = validation.data;

		if (mode === "service") {
			setBusy(true);
			try {
				const check = await phoneAlreadyRegistered(validatedPhone, "service");
				if (check.taken == null) {
					setError(t("commonError"));
					return;
				}
				if (check.taken) {
					setError(t("signupPhoneAlreadyRegistered"));
					return;
				}
			} finally {
				setBusy(false);
			}
			sessionStorage.setItem(
				"zemen_signup_draft",
				JSON.stringify({
					firstName: validatedFirstName,
					lastName: validatedLastName,
					email: validatedEmail,
					phone: validatedPhone,
					password: validatedPassword,
					signupSource,
				}),
			);
			router.push(
				`/verify-phone?mode=service&signup=1&phone=${encodeURIComponent(validatedPhone)}`,
			);
			return;
		}

		setBusy(true);
		try {
			const phoneCheck = await phoneAlreadyRegistered(validatedPhone, "provider");
			if (phoneCheck.taken == null) {
				setError(t("commonError"));
				return;
			}
			if (phoneCheck.taken) {
				setError(t("signupPhoneAlreadyRegistered"));
				return;
			}
			const result = await signUpProvider({
				firstName: validatedFirstName,
				lastName: validatedLastName,
				email: validatedEmail,
				phone: validatedPhone,
				password: validatedPassword,
				signupSource,
			});
			if (!result.userId) {
				setError(result.error);
				return;
			}
			await finishSignupLogin(validatedEmail, validatedPassword, "provider");
			setMode("provider");
			const ok = await login(validatedEmail, validatedPassword, "provider");
			if (ok) router.replace("/provider/verify-id?signup=1");
			else router.replace("/login");
		} finally {
			setBusy(false);
		}
	}

	return (
		<AuthShell
			title={t("createAccount")}
			footer={
				<>
					{t("alreadyHaveAccount")}{" "}
					<Link href="/login" className="font-medium text-primary underline-offset-2 hover:underline">
						{t("signIn")}
					</Link>
				</>
			}
		>
			<div
				className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-white/35 p-1 backdrop-blur-sm"
				role="tablist"
			>
				{(["provider", "service"] as const).map((option) => (
					<button
						key={option}
						type="button"
						onClick={() => setLocalMode(option)}
						className={cn(
							"rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
							mode === option
								? "bg-white text-foreground shadow-sm dark:bg-white dark:text-[#0f1a0c]"
								: "text-foreground/70 hover:text-foreground dark:text-white/70 dark:hover:text-white",
						)}
					>
						{modeLabel(option)}
					</button>
				))}
			</div>

			{error ? (
				<Alert variant="destructive" className="mt-6">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			<form
				noValidate
				onSubmit={(e) => void handleSubmit(e)}
				className="mt-6 flex flex-col gap-4"
			>
				<FieldGroup>
					<Field data-invalid={Boolean(fieldError("firstName"))}>
						<FieldLabel htmlFor="firstName">{t("firstName")}</FieldLabel>
						<Input
							id="firstName"
							required
							value={firstName}
							aria-invalid={Boolean(fieldError("firstName"))}
							aria-describedby={fieldError("firstName") ? "firstName-error" : undefined}
							onBlur={() => touchField("firstName")}
							onValueChange={(value) => {
								setFirstName(value);
								touchField("firstName");
							}}
						/>
						<FieldError id="firstName-error">{fieldError("firstName")}</FieldError>
					</Field>
					<Field data-invalid={Boolean(fieldError("lastName"))}>
						<FieldLabel htmlFor="lastName">{t("lastName")}</FieldLabel>
						<Input
							id="lastName"
							required
							value={lastName}
							aria-invalid={Boolean(fieldError("lastName"))}
							aria-describedby={fieldError("lastName") ? "lastName-error" : undefined}
							onBlur={() => touchField("lastName")}
							onValueChange={(value) => {
								setLastName(value);
								touchField("lastName");
							}}
						/>
						<FieldError id="lastName-error">{fieldError("lastName")}</FieldError>
					</Field>
					<Field data-invalid={Boolean(fieldError("phone"))}>
						<FieldLabel htmlFor="phone">{t("phone")}</FieldLabel>
						<Input
							id="phone"
							required
							value={phone}
							placeholder="+251…"
							aria-invalid={Boolean(fieldError("phone"))}
							aria-describedby={fieldError("phone") ? "phone-error" : undefined}
							onBlur={() => touchField("phone")}
							onValueChange={(value) => {
								setPhone(value);
								touchField("phone");
							}}
						/>
						<FieldError id="phone-error">{fieldError("phone")}</FieldError>
					</Field>
					{mode === "provider" ? (
						<Field data-invalid={Boolean(fieldError("email"))}>
							<FieldLabel htmlFor="email">{t("email")}</FieldLabel>
							<Input
								id="email"
								type="email"
								required
								value={email}
								aria-invalid={Boolean(fieldError("email"))}
								aria-describedby={fieldError("email") ? "email-error" : undefined}
								onBlur={() => touchField("email")}
								onValueChange={(value) => {
									setEmail(value);
									touchField("email");
								}}
							/>
							<FieldError id="email-error">{fieldError("email")}</FieldError>
						</Field>
					) : (
						<Field data-invalid={Boolean(fieldError("email"))}>
							<FieldLabel htmlFor="email">
								{t("email")} ({t("commonOptional")})
							</FieldLabel>
							<Input
								id="email"
								type="email"
								value={email}
								aria-invalid={Boolean(fieldError("email"))}
								aria-describedby={fieldError("email") ? "email-error" : undefined}
								onBlur={() => touchField("email")}
								onValueChange={(value) => {
									setEmail(value);
									touchField("email");
								}}
							/>
							<FieldError id="email-error">{fieldError("email")}</FieldError>
						</Field>
					)}
					<Field data-invalid={Boolean(fieldError("password"))}>
						<FieldLabel htmlFor="password">{t("password")}</FieldLabel>
						<Input
							id="password"
							type="password"
							required
							minLength={6}
							value={password}
							aria-invalid={Boolean(fieldError("password"))}
							aria-describedby={fieldError("password") ? "password-error" : undefined}
							onBlur={() => touchField("password")}
							onValueChange={(value) => {
								setPassword(value);
								touchField("password");
							}}
						/>
						<FieldError id="password-error">{fieldError("password")}</FieldError>
					</Field>
					<Field data-invalid={Boolean(fieldError("confirm"))}>
						<FieldLabel htmlFor="confirm">{t("confirmPassword")}</FieldLabel>
						<Input
							id="confirm"
							type="password"
							required
							minLength={6}
							value={confirm}
							aria-invalid={Boolean(fieldError("confirm"))}
							aria-describedby={fieldError("confirm") ? "confirm-error" : undefined}
							onBlur={() => touchField("confirm")}
							onValueChange={(value) => {
								setConfirm(value);
								touchField("confirm");
							}}
						/>
						<FieldError id="confirm-error">{fieldError("confirm")}</FieldError>
					</Field>
				</FieldGroup>
				<label
					className="flex items-start gap-2 text-sm text-muted-foreground"
					data-invalid={Boolean(fieldError("terms"))}
				>
					<input
						type="checkbox"
						checked={terms}
						aria-invalid={Boolean(fieldError("terms"))}
						aria-describedby={fieldError("terms") ? "terms-error" : undefined}
						onBlur={() => touchField("terms")}
						onChange={(e) => {
							setTerms(e.target.checked);
							touchField("terms");
						}}
						className="mt-1"
					/>
					<span>
						{t("signupTermsPrefix")}{" "}
						<Link href="/legal/terms" className="text-primary hover:underline">
							{t("legalTermsOfService")}
						</Link>{" "}
						{t("signupTermsAnd")}{" "}
						<Link href="/legal/privacy" className="text-primary hover:underline">
							{t("legalPrivacyPolicy")}
						</Link>
					</span>
				</label>
				<FieldError id="terms-error">{fieldError("terms")}</FieldError>
				<Button type="submit" disabled={busy} className="h-10 w-full">
					{busy ? <Loader2Icon className="animate-spin" /> : null}
					{t("createAccount")}
				</Button>
			</form>
		</AuthShell>
	);
}

export default function SignupPage() {
	return (
		<Suspense>
			<SignupForm />
		</Suspense>
	);
}
