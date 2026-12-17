/**
 * The email waiting for verification, kept in sessionStorage rather than the
 * URL so the address stays out of browser history, logs and Referer headers.
 */
const KEY = "paisaspend:pending-verification-email";

export function setPendingVerificationEmail(email: string) {
	sessionStorage.setItem(KEY, email);
}

export function getPendingVerificationEmail(): string | null {
	if (typeof window === "undefined") return null;
	return sessionStorage.getItem(KEY);
}

export function clearPendingVerificationEmail() {
	sessionStorage.removeItem(KEY);
}
