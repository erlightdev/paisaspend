import { createFileRoute } from "@tanstack/react-router";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const Route = createFileRoute("/_guest/sign-up")({
	head: () => ({ meta: [{ title: "Sign up · PaisaSpend" }] }),
	component: SignUpPage,
});

function SignUpPage() {
	return (
		<AuthShell
			title="Meet your piggy"
			subtitle="Create an account and start counting every cent."
			showLegalNote={false}
			footer={
				<>
					Already have an account?{" "}
					<AuthSwitchLink to="/login">Log in</AuthSwitchLink>
				</>
			}
		>
			<SignUpForm />
		</AuthShell>
	);
}
