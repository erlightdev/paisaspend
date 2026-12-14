import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import z from "zod";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";

export const Route = createFileRoute("/_guest/login")({
	// Better Auth sends people back here with ?error=... when Google sign-in fails.
	validateSearch: z.object({ error: z.string().optional() }),
	head: () => ({ meta: [{ title: "Log in · PaisaSpend" }] }),
	component: LoginPage,
});

function LoginPage() {
	const { error } = Route.useSearch();
	const navigate = Route.useNavigate();

	useEffect(() => {
		if (!error) return;
		toast.error(
			error === "access_denied"
				? "Google sign-in was cancelled."
				: "Google sign-in failed. Please try again.",
		);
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
