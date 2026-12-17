// Remembers an invite link across log-in, sign-up and email verification,
// so the person lands back on the join page once they are signed in.
const KEY = "paisaspend.pendingJoinToken";

export function savePendingJoin(token: string) {
	try {
		localStorage.setItem(KEY, token);
	} catch {
		// Private mode or storage disabled: they can open the link again.
	}
}

/** Returns the saved token once, then forgets it. */
export function takePendingJoin(): string | null {
	try {
		const token = localStorage.getItem(KEY);
		if (token) localStorage.removeItem(KEY);
		return token;
	} catch {
		return null;
	}
}
