import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { CheckEmail } from "@/components/auth/check-email";
import {
	ForgotPasswordForm,
	requestPasswordReset,
} from "@/components/auth/forgot-password-form";
import { authErrorMessage } from "@/lib/auth-errors";

export const Route = createFileRoute("/_guest/forgot-password")({
	head: () => ({ meta: [{ title: "Forgot password · PaisaSpend" }] }),
	component: ForgotPasswordPage,
});

const backToLogin = <AuthSwitchLink to="/login">Back to log in</AuthSwitchLink>;

function ForgotPasswordPage() {
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [lastEmail, setLastEmail] = useState("");

	if (sentTo) {
		return (
			<AuthShell
				title="Check your email"
				subtitle={
					<>
						Check <span className="text-foreground font-medium">{sentTo}</span>{" "}
						for a reset link.
					</>
				}
				showSocialAuth={false}
				showLegalNote={false}
				footer={backToLogin}
			>
				<CheckEmail
					hint="Expires in 1 hour. Check spam if it’s not there."
					resendLabel="Resend link"
					onResend={async () => {
						const { error } = await requestPasswordReset(sentTo);
						if (error) {
							toast.error(authErrorMessage(error));
							return false;
						}
						toast.success("Sent again.");
						return true;
					}}
					onChangeEmail={() => {
						setLastEmail(sentTo);
						setSentTo(null);
					}}
				/>
			</AuthShell>
		);
	}

	return (
		<AuthShell
			title="Forgot password?"
			subtitle="Enter your email and we’ll send you a reset link."
			showSocialAuth={false}
			showLegalNote={false}
			footer={backToLogin}
		>
			<ForgotPasswordForm defaultEmail={lastEmail} onSent={setSentTo} />
		</AuthShell>
	);
}
