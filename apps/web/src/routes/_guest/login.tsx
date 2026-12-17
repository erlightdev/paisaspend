import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import z from "zod";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";

export const Route = createFileRoute("/_guest/login")({
	// Better Auth sends people back here with ?error=... when Google sign-in fails.
	validateSearch: z.object({
		error: z.string().optional(),
		// Set by the account-deletion link once the account is gone.
		deleted: z.coerce.string().optional(),
	}),
	head: () => ({ meta: [{ title: "Log in · PaisaSpend" }] }),
	component: LoginPage,
});

function LoginPage() {
	const { error, deleted } = Route.useSearch();
	const navigate = Route.useNavigate();

	useEffect(() => {
		if (!deleted) return;
		toast.success("Your account was deleted. Sorry to see you go.");
		navigate({ search: {}, replace: true });
	}, [deleted, navigate]);

	useEffect(() => {
		if (!error) return;
		const message =
			error === "access_denied"
				? "Google sign-in was cancelled."
				: error === "delete_login_required"
					? "Log in first, then open the deletion link again."
					: error === "delete_link_invalid"
						? "That deletion link has already been used or has expired."
						: "Google sign-in failed. Please try again.";
		toast.error(message);
		navigate({ search: {}, replace: true });
	}, [error, navigate]);

	return (
		<AuthShell
			title="Welcome back"
			subtitle="Log in to see what your piggy has been up to."
			footer={
				<>
					Don’t have an account?{" "}
					<AuthSwitchLink to="/sign-up">Sign up</AuthSwitchLink>
				</>
			}
		>
			<SignInForm />
		</AuthShell>
	);
}
