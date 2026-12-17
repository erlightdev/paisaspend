/** Turns a Better Auth client error into a message people can act on. */
export function authErrorMessage(error: {
	status: number;
	code?: string;
	message?: string;
	statusText: string;
}): string {
	if (error.status === 429) {
		return "Too many attempts. Please wait a few minutes and try again.";
	}
	if (
		error.code === "USER_ALREADY_EXISTS" ||
		error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
	) {
		return "An account with this email already exists. Log in instead.";
	}
	return error.message || error.statusText || "Something went wrong.";
}
