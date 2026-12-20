"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, useSyncExternalStore } from "react";
import { EyeIcon, EyeOffIcon, Loader2Icon } from "lucide-react";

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
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import { trackEvent } from "@/lib/analytics";
import { authHref, modeForNextPath, safeNextPath } from "@/lib/auth-links";
import { type AppMode } from "@/lib/brand";
import { createSignupSchema } from "@/lib/auth-validation";
import { clearGuestBrowse } from "@/lib/guest";
import { useLocale } from "@/lib/i18n";
import {
	parseSignupDraft,
	readRawSignupDraft,
	saveSignupDraft,
	type SignupDraft,
} from "@/lib/signup-draft";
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
	| "terms";

const FIELD_ORDER: SignupField[] = [
	"firstName",
	"lastName",
	"phone",
	"email",
	"password",
	"terms",
];

const noSubscribe = () => () => {};

/** Coming back from the code screen to fix a number (?edit=1) keeps what was typed. */
function SignupWithDraft() {
	const editing = useSearchParams().get("edit") === "1";
	const raw = useSyncExternalStore(
		noSubscribe,
		() => (editing ? readRawSignupDraft() : null),
		() => null,
	);
	return <SignupForm key={raw ? "draft" : "new"} draft={parseSignupDraft(raw)} />;
}

function SignupForm({ draft }: { draft: SignupDraft | null }) {
	const router = useRouter();
	const search = useSearchParams();
	const { t } = useLocale();
	const { setMode, login } = useAuth();
	const nextPath = safeNextPath(search.get("next")) ?? safeNextPath(draft?.next);
	const initialMode: AppMode =
		search.get("mode") === "provider" ||
		(!search.get("mode") && modeForNextPath(nextPath) === "provider")
			? "provider"
			: "service";
	const signupSource =
		sanitizeSignupRef(search.get("ref")) ?? draft?.signupSource ?? null;
	const [mode, setLocalMode] = useState<AppMode>(initialMode);
	const [firstName, setFirstName] = useState(draft?.firstName ?? "");
	const [lastName, setLastName] = useState(draft?.lastName ?? "");
	const [email, setEmail] = useState(draft?.email ?? "");
	const [phone, setPhone] = useState(draft?.phone ?? "");
	const [password, setPassword] = useState(draft?.password ?? "");
	const [showPassword, setShowPassword] = useState(false);
	const [showEmail, setShowEmail] = useState(Boolean(draft?.email));
	const [terms, setTerms] = useState(Boolean(draft));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [phoneTaken, setPhoneTaken] = useState(false);
	const started = useRef(false);
	const [touched, setTouched] = useState<Partial<Record<SignupField, boolean>>>(
		{},
	);
	const [showAllValidation, setShowAllValidation] = useState(false);
	const signupSchema = createSignupSchema(mode, {
		requiredNames: `${t("firstName")} / ${t("lastName")}: ${t("commonRequired")}`,
		acceptTerms: t("signupAcceptTerms"),
		passwordMinLength: t("passwordMinLength"),
	});
	const validation = signupSchema.safeParse({
		firstName,
		lastName,
		phone,
		email,
		password,
		terms,
	});
	const validationIssues = validation.success ? [] : validation.error.issues;

	function fieldError(field: SignupField): string | undefined {
		if (!showAllValidation && !touched[field]) return undefined;
		const message = validationIssues.find((issue) => issue.path[0] === field)?.message;
		if (!message) return undefined;
		if (field === "phone") return t("signupPhoneInvalid");
		if (field === "email") return t("signupEmailInvalid");
		return message;
	}

	/** First edit of the form, so GA4 can show how many who open sign-up begin it. */
	function markStarted() {
		if (started.current) return;
		started.current = true;
		trackEvent("sign_up_start", { method: mode === "provider" ? "provider" : "customer" });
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
		setPhoneTaken(false);
		setShowAllValidation(true);
		trackEvent("sign_up_submit", { method: mode === "provider" ? "provider" : "customer" });
		if (!validation.success) {
			trackEvent("sign_up_error", { method: mode === "provider" ? "provider" : "customer", reason: "validation" });
			const invalid = new Set(validation.error.issues.map((issue) => issue.path[0]));
			const first = FIELD_ORDER.find((field) => invalid.has(field));
			if (first) document.getElementById(first)?.focus();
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
					trackEvent("sign_up_error", { method: "customer", reason: "phone_taken" });
					setPhoneTaken(true);
					return;
				}
			} finally {
				setBusy(false);
			}
			saveSignupDraft({
				firstName: validatedFirstName,
				lastName: validatedLastName,
				email: validatedEmail,
				phone: validatedPhone,
				password: validatedPassword,
				signupSource,
				next: nextPath,
			});
			router.push(
				"/verify-phone?mode=service&signup=1",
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
				trackEvent("sign_up_error", { method: "provider", reason: "phone_taken" });
					setPhoneTaken(true);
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
				trackEvent("sign_up_error", { method: "provider", reason: "account_creation" });
				setError(result.error);
				return;
			}
			await finishSignupLogin(validatedEmail, validatedPassword, "provider");
			setMode("provider");
			const ok = await login(validatedEmail, validatedPassword, "provider");
			if (ok) {
				clearGuestBrowse();
				router.replace("/provider/verify-id?signup=1");
			} else router.replace(authHref("/login", { mode: "provider" }));
		} finally {
			setBusy(false);
		}
	}

	const loginHref = authHref("/login", { mode, next: nextPath });

	/** Errors show once a field is left, never while it is still being typed. */
	function fieldProps(field: SignupField, setValue: (value: string) => void) {
		const invalid = Boolean(fieldError(field));
		return {
			id: field,
			name: field,
			"aria-invalid": invalid,
			"aria-describedby": invalid ? `${field}-error` : undefined,
			onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
				if (e.target.value) touchField(field);
			},
			onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
				setValue(e.target.value);
			},
		};
	}

	return (
		<AuthShell
			title={t("createAccount")}
			footer={
				<>
					{t("alreadyHaveAccount")}{" "}
					<Link
						href={loginHref}
						className="font-medium text-primary underline-offset-2 hover:underline dark:text-white"
					>
						{t("signIn")}
					</Link>
				</>
			}
		>
			<p className="mt-2 text-center text-[13px] text-muted-foreground dark:text-[#c5d6bc]">
				{mode === "service" && nextPath?.startsWith("/service/book/")
					? t("signupBookingHint")
					: t("signupQuickHint")}
			</p>
			<div
				className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-muted/80 p-1 dark:bg-white/10"
				role="tablist"
			>
				{(["service", "provider"] as const).map((option) => (
					<button
						key={option}
						type="button"
						role="tab"
						aria-selected={mode === option}
						onClick={() => {
							setLocalMode(option);
							setPhoneTaken(false);
							setError(null);
						}}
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

			{error || phoneTaken ? (
				<Alert variant="destructive" className="mt-5" aria-live="polite">
					<AlertDescription>
						{phoneTaken ? (
							<>
								{t("signupPhoneAlreadyRegistered")}{" "}
								<Link href={loginHref} className="font-semibold underline underline-offset-2">
									{t("signIn")}
								</Link>
							</>
						) : (
							error
						)}
					</AlertDescription>
				</Alert>
			) : null}

			<form
				noValidate
				onChange={markStarted}
				onSubmit={(e) => void handleSubmit(e)}
				className="mt-5 flex flex-col gap-4"
			>
				<FieldGroup className="gap-4">
					<div className="grid grid-cols-2 gap-3">
						<Field data-invalid={Boolean(fieldError("firstName"))}>
							<FieldLabel htmlFor="firstName">{t("firstName")}</FieldLabel>
							<Input
								{...fieldProps("firstName", setFirstName)}
								required
								autoComplete="given-name"
								value={firstName}
								className="h-11"
							/>
							<FieldError id="firstName-error">{fieldError("firstName")}</FieldError>
						</Field>
						<Field data-invalid={Boolean(fieldError("lastName"))}>
							<FieldLabel htmlFor="lastName">{t("lastName")}</FieldLabel>
							<Input
								{...fieldProps("lastName", setLastName)}
								required
								autoComplete="family-name"
								value={lastName}
								className="h-11"
							/>
							<FieldError id="lastName-error">{fieldError("lastName")}</FieldError>
						</Field>
					</div>
					<Field data-invalid={Boolean(fieldError("phone"))}>
						<FieldLabel htmlFor="phone">{t("phone")}</FieldLabel>
						<Input
							{...fieldProps("phone", setPhone)}
							type="tel"
							inputMode="tel"
							autoComplete="tel"
							required
							value={phone}
							placeholder="0911 234 567"
							className="h-11"
						/>
						{fieldError("phone") ? (
							<FieldError id="phone-error">{fieldError("phone")}</FieldError>
						) : mode === "service" ? (
							<p className="text-[12px] text-muted-foreground dark:text-[#c5d6bc]">
								{t("signupPhoneHint")}
							</p>
						) : null}
					</Field>
					{mode === "provider" || showEmail ? (
						<Field data-invalid={Boolean(fieldError("email"))}>
							<FieldLabel htmlFor="email">
								{t("email")}
								{mode === "provider" ? null : ` (${t("commonOptional")})`}
							</FieldLabel>
							<Input
								{...fieldProps("email", setEmail)}
								type="email"
								autoComplete="email"
								required={mode === "provider"}
								value={email}
								className="h-11"
							/>
							<FieldError id="email-error">{fieldError("email")}</FieldError>
						</Field>
					) : null}
					<Field data-invalid={Boolean(fieldError("password"))}>
						<FieldLabel htmlFor="password">{t("password")}</FieldLabel>
						<InputGroup className="h-11">
							<InputGroupInput
								{...fieldProps("password", setPassword)}
								type={showPassword ? "text" : "password"}
								autoComplete="new-password"
								required
								minLength={6}
								value={password}
								placeholder={t("signupPasswordHint")}
								className="h-11"
							/>
							<InputGroupAddon align="inline-end">
								<InputGroupButton
									type="button"
									size="icon-sm"
									aria-label={showPassword ? t("hidePassword") : t("showPassword")}
									aria-pressed={showPassword}
									onClick={() => setShowPassword((v) => !v)}
								>
									{showPassword ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
								</InputGroupButton>
							</InputGroupAddon>
						</InputGroup>
						<FieldError id="password-error">{fieldError("password")}</FieldError>
					</Field>
				</FieldGroup>
				{mode === "service" && !showEmail ? (
					<button
						type="button"
						onClick={() => setShowEmail(true)}
						className="self-start text-[13px] font-medium text-primary hover:underline dark:text-white"
					>
						{t("signupAddEmail")}
					</button>
				) : null}
				<div>
					<label
						className="flex items-start gap-2.5 text-sm text-muted-foreground dark:text-[#c5d6bc]"
						data-invalid={Boolean(fieldError("terms"))}
					>
						<input
							id="terms"
							type="checkbox"
							checked={terms}
							aria-invalid={Boolean(fieldError("terms"))}
							aria-describedby={fieldError("terms") ? "terms-error" : undefined}
							onChange={(e) => setTerms(e.target.checked)}
							className="mt-0.5 size-4 shrink-0 accent-primary"
						/>
						<span>
							{t("signupTermsPrefix")}{" "}
							<Link
								href="/legal/terms"
								target="_blank"
								className="text-primary hover:underline dark:text-white"
							>
								{t("legalTermsOfService")}
							</Link>{" "}
							{t("signupTermsAnd")}{" "}
							<Link
								href="/legal/privacy"
								target="_blank"
								className="text-primary hover:underline dark:text-white"
							>
								{t("legalPrivacyPolicy")}
							</Link>
						</span>
					</label>
					<FieldError id="terms-error" className="mt-1.5">
						{fieldError("terms")}
					</FieldError>
				</div>
				<Button type="submit" disabled={busy} className="h-11 w-full text-[15px]">
					{busy ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
					{busy
						? t("signupCreating")
						: mode === "service"
							? t("signupContinue")
							: t("createAccount")}
				</Button>
			</form>
		</AuthShell>
	);
}

export default function SignupPage() {
	return (
		<Suspense fallback={<main className="min-h-svh bg-[#0e2604]" />}>
			<SignupWithDraft />
		</Suspense>
	);
}
