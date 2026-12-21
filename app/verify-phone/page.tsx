"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EyeIcon, EyeOffIcon, Loader2Icon } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import { trackEvent } from "@/lib/analytics";
import { authHref, safeNextPath } from "@/lib/auth-links";
import { homePathForMode, type AppMode } from "@/lib/brand";
import { clearGuestBrowse } from "@/lib/guest";
import { useLocale } from "@/lib/i18n";
import { validateLoginPhoneNumber } from "@/lib/phone";
import {
	clearSignupDraft,
	parseSignupDraft,
	readRawSignupDraft,
	type SignupDraft,
} from "@/lib/signup-draft";
import { syntheticEmailFromPhone } from "@/lib/synthetic-email";
import { sendPhoneOtp, verifyPhoneOtp } from "@/services/sms/smsApi";
import {
	finishSignupLogin,
	signUpCustomer,
	stampCustomerSignupSource,
} from "@/services/auth/signupApi";
import { phoneAlreadyRegistered } from "@/services/auth/authApi";
import { resetPasswordByPhone } from "@/services/auth/passwordRecoveryApi";
import { useAuth } from "@/store/useAuth";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;
const noSubscribe = () => () => {};

function readVerificationPhone(isSignup: boolean, isReset: boolean): string {
	try {
		return isSignup ? (parseSignupDraft(readRawSignupDraft())?.phone ?? "") :
			isReset ? (window.sessionStorage.getItem("zemen_reset_phone") ?? "") : "";
	} catch { return ""; }
}

function readSignupDraft(phoneFromQuery: string): SignupDraft | null {
	const draft = parseSignupDraft(readRawSignupDraft());
	if (!draft || (phoneFromQuery && draft.phone !== phoneFromQuery)) return null;
	return draft;
}

function VerifyPhoneForm() {
	const search = useSearchParams();
	const router = useRouter();
	const { t } = useLocale();
	const { login } = useAuth();
	const mode = (search.get("mode") === "provider" ? "provider" : "service") as AppMode;
	const isSignup = search.get("signup") === "1";
	const isReset = search.get("reset") === "1";
	const phone = useSyncExternalStore(noSubscribe, () => readVerificationPhone(isSignup, isReset), () => "");

	const [verificationId, setVerificationId] = useState<string | null>(null);
	const [code, setCode] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [resendIn, setResendIn] = useState(0);
	const autoSendStarted = useRef(false);
	const verifying = useRef(false);
	/** Code already accepted by the SMS service; codes are single use, so never re-check it. */
	const acceptedCode = useRef<string | null>(null);

	useEffect(() => {
		if (resendIn <= 0) return;
		const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
		return () => window.clearTimeout(timer);
	}, [resendIn]);

	async function guardSignupPhone(): Promise<boolean> {
		if (!isSignup) return true;
		const phoneErr = validateLoginPhoneNumber(phone);
		if (phoneErr) {
			setError(phoneErr);
			return false;
		}
		const check = await phoneAlreadyRegistered(phone, mode);
		if (check.taken == null) {
			setError(t("commonError"));
			return false;
		}
		if (check.taken) {
			setError(t("signupPhoneAlreadyRegistered"));
			return false;
		}
		return true;
	}

	async function sendCode() {
		setBusy(true);
		setError(null);
		const phoneErr = validateLoginPhoneNumber(phone);
		if (phoneErr) {
			setBusy(false);
			setError(phoneErr);
			return;
		}
		const allowed = await guardSignupPhone();
		if (!allowed) {
			setBusy(false);
			return;
		}
		const result = await sendPhoneOtp(phone);
		setBusy(false);
		if (!result.success) {
			if (isSignup) trackEvent("sign_up_error", { method: "customer", reason: "code_send" });
			setError(result.error ?? t("commonError"));
			return;
		}
		acceptedCode.current = null;
		setCode("");
		setVerificationId(result.verificationId ?? null);
		setResendIn(RESEND_SECONDS);
		if (isSignup) trackEvent("sign_up_code_sent", { method: "customer" });
	}

	useEffect(() => {
		if ((!isSignup && !isReset) || !phone || autoSendStarted.current) return;
		autoSendStarted.current = true;
		void (async () => {
			setBusy(true);
			setError(null);
			const phoneErr = validateLoginPhoneNumber(phone);
			if (phoneErr) {
				setBusy(false);
				setError(phoneErr);
				return;
			}
			if (isSignup) {
				const check = await phoneAlreadyRegistered(phone, mode);
				if (check.taken == null) {
					setBusy(false);
					setError(t("commonError"));
					return;
				}
				if (check.taken) {
					setBusy(false);
					setError(t("signupPhoneAlreadyRegistered"));
					return;
				}
			}
			const result = await sendPhoneOtp(phone);
			setBusy(false);
			if (!result.success) {
				if (isSignup) trackEvent("sign_up_error", { method: "customer", reason: "code_send" });
				// Keep autoSendStarted true — never loop on failure; user can tap Send.
				setError(result.error ?? t("commonError"));
				return;
			}
			setVerificationId(result.verificationId ?? null);
			setResendIn(RESEND_SECONDS);
			if (isSignup) trackEvent("sign_up_code_sent", { method: "customer" });
		})();
	}, [isSignup, isReset, phone, mode, t]);

	async function verify(enteredCode = code) {
		// Auto-submit and a tap on the button can land together.
		if (verifying.current) return;
		verifying.current = true;
		try {
			await submitCode(enteredCode.trim());
		} finally {
			verifying.current = false;
		}
	}

	async function submitCode(enteredCode: string) {
		if (!verificationId) return;
		setError(null);
		if (!enteredCode) {
			setError(t("invalidCode"));
			return;
		}
		setBusy(true);
		if (acceptedCode.current !== enteredCode) {
			const verified = await verifyPhoneOtp(phone, enteredCode, verificationId);
			if (!verified.success) {
				if (isSignup) trackEvent("sign_up_error", { method: "customer", reason: "code_verify" });
				setBusy(false);
				setError(verified.error ?? t("invalidCode"));
				return;
			}
			acceptedCode.current = enteredCode;
			if (isSignup) trackEvent("sign_up_code_verified", { method: "customer" });
		}

		if (isReset) {
			if (newPassword.length < 6) {
				setBusy(false);
				setError(t("passwordMinLength"));
				return;
			}
			if (newPassword !== confirmPassword) {
				setBusy(false);
				setError(t("passwordMismatch"));
				return;
			}
			const result = await resetPasswordByPhone({
				phone,
				code: enteredCode,
				verificationId,
				newPassword,
				mode,
			});
			setBusy(false);
			if (result.error) {
				setError(result.error);
				return;
			}
			window.sessionStorage.removeItem("zemen_reset_phone");
			router.replace("/login");
			return;
		}

		if (isSignup) {
			const draft = readSignupDraft(phone);
			const signupFirst = draft?.firstName;
			const signupLast = draft?.lastName;
			const signupPassword = draft?.password;
			const signupEmail = draft?.email?.trim() || "";
			if (!signupFirst || !signupLast || !signupPassword) {
				setBusy(false);
				setError(t("signupDraftMissing"));
				return;
			}
			const signup = await signUpCustomer({
				firstName: signupFirst,
				lastName: signupLast,
				email: signupEmail || undefined,
				phone,
				password: signupPassword,
				phoneVerified: true,
				signupSource: draft?.signupSource,
			});
			if (!signup.userId) {
				trackEvent("sign_up_error", { method: "customer", reason: "account_creation" });
				setBusy(false);
				setError(signup.error);
				return;
			}
			const email = signupEmail || syntheticEmailFromPhone(phone);
			if (!email) {
				setBusy(false);
				setError(t("invalidPhone"));
				return;
			}
			clearSignupDraft();
			await finishSignupLogin(email, signupPassword, "service");
			if (draft?.signupSource) {
				await stampCustomerSignupSource(signup.userId, draft.signupSource);
			}
			const ok = await login(email, signupPassword, "service");
			setBusy(false);
			const next = safeNextPath(draft?.next);
			if (ok) clearGuestBrowse();
			router.replace(
				ok
					? (next ?? homePathForMode("service"))
					: authHref("/login", { mode: "service", next }),
			);
			return;
		}

		setBusy(false);
	}

	return (
		<AuthShell title={t("otpTitle")}>
			{!phone ? <Alert variant="destructive" className="mt-6"><AlertDescription>{t("signupDraftMissing")} <Link className="underline" href={isReset ? "/forgot-password" : "/signup"}>{isReset ? t("forgotPassword") : t("createAccount")}</Link></AlertDescription></Alert> : null}
			{error ? (
				<Alert variant="destructive" className="mt-6">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			<form
				noValidate
				onSubmit={(e) => {
					e.preventDefault();
					void verify();
				}}
				className="mt-4 flex flex-col gap-4"
			>
				<p className="text-center text-sm text-muted-foreground dark:text-[#c5d6bc]" aria-live="polite">
					{verificationId
						? t("otpSentTo", { phone })
						: busy
							? t("otpSending", { phone })
							: phone}
					{isSignup ? (
						<>
							{" "}
							<Link
								href="/signup?mode=service&edit=1"
								className="font-medium whitespace-nowrap text-primary hover:underline dark:text-white"
							>
								{t("otpChangeNumber")}
							</Link>
						</>
					) : null}
				</p>
				<FieldGroup>
					<Field>
						<FieldLabel htmlFor="otp" className="sr-only">
							{t("verificationCode")}
						</FieldLabel>
						<Input
							id="otp"
							required
							autoFocus
							value={code}
							maxLength={CODE_LENGTH}
							placeholder="••••••"
							onChange={(e) => {
								const next = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
								setCode(next);
								if (isSignup && next.length === CODE_LENGTH) void verify(next);
							}}
							inputMode="numeric"
							autoComplete="one-time-code"
							className="h-14 text-center text-2xl font-semibold tracking-[0.4em] md:text-2xl"
						/>
					</Field>
					{isReset ? (
						<>
							<Field>
								<FieldLabel>{t("newPassword")}</FieldLabel>
								<InputGroup>
									<InputGroupInput
										type={showPassword ? "text" : "password"}
										autoComplete="new-password"
										required
										minLength={6}
										value={newPassword}
										onChange={(e) => setNewPassword(e.target.value)}
									/>
									<InputGroupAddon align="inline-end">
										<InputGroupButton
											type="button"
											size="icon-xs"
											aria-label={
												showPassword ? t("hidePassword") : t("showPassword")
											}
											aria-pressed={showPassword}
											onClick={() => setShowPassword((v) => !v)}
										>
											{showPassword ? (
												<EyeOffIcon aria-hidden />
											) : (
												<EyeIcon aria-hidden />
											)}
										</InputGroupButton>
									</InputGroupAddon>
								</InputGroup>
							</Field>
							<Field>
								<FieldLabel>{t("confirmPassword")}</FieldLabel>
								<InputGroup>
									<InputGroupInput
										type={showConfirmPassword ? "text" : "password"}
										autoComplete="new-password"
										required
										minLength={6}
										value={confirmPassword}
										onChange={(e) => setConfirmPassword(e.target.value)}
									/>
									<InputGroupAddon align="inline-end">
										<InputGroupButton
											type="button"
											size="icon-xs"
											aria-label={
												showConfirmPassword
													? t("hidePassword")
													: t("showPassword")
											}
											aria-pressed={showConfirmPassword}
											onClick={() => setShowConfirmPassword((v) => !v)}
										>
											{showConfirmPassword ? (
												<EyeOffIcon aria-hidden />
											) : (
												<EyeIcon aria-hidden />
											)}
										</InputGroupButton>
									</InputGroupAddon>
								</InputGroup>
							</Field>
						</>
					) : null}
				</FieldGroup>
				<Button
					type="submit"
					disabled={busy || !verificationId || code.length < CODE_LENGTH}
					className="h-11 w-full text-[15px]"
				>
					{busy ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
					{t("verifyCode")}
				</Button>
				<button
					type="button"
					onClick={() => void sendCode()}
					disabled={busy || resendIn > 0}
					className="self-center text-sm font-medium text-primary hover:underline disabled:text-muted-foreground disabled:no-underline dark:text-white dark:disabled:text-[#c5d6bc]"
				>
					{resendIn > 0
						? t("otpResendIn", { seconds: resendIn })
						: verificationId
							? t("otpResend")
							: t("sendCode")}
				</button>
			</form>
		</AuthShell>
	);
}

export default function VerifyPhonePage() {
	return (
		<Suspense>
			<VerifyPhoneForm />
		</Suspense>
	);
}
