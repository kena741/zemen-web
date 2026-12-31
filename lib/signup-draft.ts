/** Customer sign-up details held in this tab until the phone code is confirmed. */
const DRAFT_KEY = "zemen_signup_draft";

export interface SignupDraft {
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
	password: string;
	signupSource?: string | null;
	next?: string | null;
}

export function readRawSignupDraft(): string | null {
	try {
		return window.sessionStorage.getItem(DRAFT_KEY);
	} catch {
		return null;
	}
}

export function parseSignupDraft(raw: string | null): SignupDraft | null {
	if (!raw) return null;
	try {
		const draft = JSON.parse(raw) as SignupDraft;
		return draft.phone && draft.password ? draft : null;
	} catch {
		return null;
	}
}

export function saveSignupDraft(draft: SignupDraft) {
	window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearSignupDraft() {
	window.sessionStorage.removeItem(DRAFT_KEY);
}
