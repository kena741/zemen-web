"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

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
import { homePathForMode, type AppMode } from "@/lib/brand";
import { useLocale } from "@/lib/i18n";
import { syntheticEmailFromPhone } from "@/lib/synthetic-email";
import { sendPhoneOtp, verifyPhoneOtp } from "@/services/sms/smsApi";
import {
	finishSignupLogin,
	signUpCustomer,
	signUpProvider,
	stampCustomerSignupSource,
} from "@/services/auth/signupApi";
import { phoneAlreadyRegistered } from "@/services/auth/authApi";
import {
	checkPhoneForPasswordReset,
	resetPasswordByPhone,
} from "@/services/auth/passwordRecoveryApi";
import { useAuth } from "@/store/useAuth";

interface SignupDraft {
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
	password: string;
	signupSource?: string | null;
}

function readSignupDraft(phoneFromQuery: string): SignupDraft | null {
	try {
		const raw = sessionStorage.getItem("zemen_signup_draft");
		if (!raw) return null;
		const draft = JSON.parse(raw) as SignupDraft;
		if (!draft.phone || !draft.password) return null;
		if (phoneFromQuery && draft.phone !== phoneFromQuery) return null;
		return draft;
	} catch {
		return null;
	}
}

function VerifyPhoneForm() {
	const search = useSearchParams();
	const router = useRouter();
	const { t, te } = useLocale();
	const { login } = useAuth();
	const mode = (search.get("mode") === "provider" ? "provider" : "service") as AppMode;
	const isSignup = search.get("signup") === "1";
	const isReset = search.get("reset") === "1";
	const phone = search.get("phone") ?? "";
	const firstName = search.get("firstName") ?? "";
	const lastName = search.get("lastName") ?? "";
	const password = search.get("password") ?? "";

	const [verificationId, setVerificationId] = useState<string | null>(null);
	const [code, setCode] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const autoSendStarted = useRef(false);

	async function guardSignupPhone(): Promise<boolean> {
		if (!isSignup) return true;
		if (!phone.trim()) {
			setError(t("commonError"));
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
		if (isReset) {
			const check = await checkPhoneForPasswordReset(phone, mode);
			if (check.error) {
				setBusy(false);
				setError(te(check.error));
				return;
			}
		} else {
			const allowed = await guardSignupPhone();
			if (!allowed) {
				setBusy(false);
				return;
			}
		}
		const result = await sendPhoneOtp(phone);
		setBusy(false);
		if (!result.success) {
			setError(te(result.error) || t("commonError"));
			return;
		}
		setVerificationId(result.verificationId ?? null);
	}

	useEffect(() => {
		if ((!isSignup && !isReset) || !phone || autoSendStarted.current) return;
		autoSendStarted.current = true;
		void (async () => {
			setBusy(true);
			setError(null);
			if (isReset) {
				const check = await checkPhoneForPasswordReset(phone, mode);
				if (check.error) {
					setBusy(false);
					setError(te(check.error));
					return;
				}
			} else if (isSignup) {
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
				// Keep autoSendStarted true — never loop on failure; user can tap Send.
				setError(te(result.error) || t("commonError"));
				return;
			}
			setVerificationId(result.verificationId ?? null);
		})();
	}, [isSignup, isReset, phone, mode, t, te]);

	async function verify() {
		if (!verificationId) return;
		setBusy(true);
		setError(null);

		// Reset: check-phone → otp/send → reset/phone (no otp/verify)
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
			if (!code.trim()) {
				setBusy(false);
				setError(t("invalidCode"));
				return;
			}
			const result = await resetPasswordByPhone({
				phone,
				code,
				verificationId,
				newPassword,
				mode,
			});
			setBusy(false);
			if (result.error) {
				setError(te(result.error));
				return;
			}
			router.replace("/login?reset=1");
			return;
		}

		const verified = await verifyPhoneOtp(phone, code, verificationId);
		if (!verified.success) {
			setBusy(false);
			setError(te(verified.error) || t("invalidCode"));
			return;
		}

		if (isSignup) {
			const draft = readSignupDraft(phone);
			const signupFirst = draft?.firstName || firstName;
			const signupLast = draft?.lastName || lastName;
			const signupPassword = draft?.password || password;
			const signupEmail = draft?.email?.trim() || "";
			if (!signupFirst || !signupLast || !signupPassword) {
				setBusy(false);
				setError(t("commonError"));
				return;
			}
			if (mode === "provider" && !signupEmail) {
				setBusy(false);
				setError(t("signupEmailRequired"));
				return;
			}
			const signup =
				mode === "provider"
					? await signUpProvider({
							firstName: signupFirst,
							lastName: signupLast,
							email: signupEmail,
							phone,
							password: signupPassword,
							signupSource: draft?.signupSource,
						})
					: await signUpCustomer({
							firstName: signupFirst,
							lastName: signupLast,
							email: signupEmail || undefined,
							phone,
							password: signupPassword,
							phoneVerified: true,
							signupSource: draft?.signupSource,
						});
			if (!signup.userId) {
				setBusy(false);
				setError(te(signup.error));
				return;
			}
			const email =
				signupEmail || syntheticEmailFromPhone(phone);
			if (!email) {
				setBusy(false);
				setError(t("invalidPhone"));
				return;
			}
			sessionStorage.removeItem("zemen_signup_draft");
			await finishSignupLogin(email, signupPassword, mode);
			if (mode === "service" && draft?.signupSource) {
				await stampCustomerSignupSource(signup.userId, draft.signupSource);
			}
			const ok = await login(email, signupPassword, mode);
			setBusy(false);
			if (mode === "provider") {
				router.replace(ok ? "/provider/verify-id?signup=1" : "/login");
				return;
			}
			router.replace(ok ? homePathForMode("service") : "/login");
			return;
		}

		setBusy(false);
	}

	return (
		<AuthShell title={t("verifyCode")}>
			{error ? (
				<Alert variant="destructive" className="mt-6">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : verificationId ? (
				<Alert className="mt-6">
					<AlertDescription>{t("otpCodeSent")}</AlertDescription>
				</Alert>
			) : null}
			<div className="mt-6 flex flex-col gap-4">
				<p className="text-sm text-muted-foreground">{phone}</p>
				<Button type="button" onClick={() => void sendCode()} disabled={busy}>
					{t("sendCode")}
				</Button>
				<FieldGroup>
					<Field>
						<FieldLabel>{t("otp")}</FieldLabel>
						<Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" />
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
				<Button type="button" onClick={() => void verify()} disabled={busy || !verificationId}>
					{t("verifyCode")}
				</Button>
			</div>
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
