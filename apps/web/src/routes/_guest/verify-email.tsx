import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { CheckEmail } from "@/components/auth/check-email";
import { CodeForm } from "@/components/auth/code-form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import {
	clearPendingVerificationEmail,
	getPendingVerificationEmail,
} from "@/lib/pending-verification";

/**
 * Confirms the email after sign-up, or after a password log-in by an account
 * that never verified. The server has already sent the code; entering it
 * verifies the address and signs the user in.
 */
export const Route = createFileRoute("/_guest/verify-email")({
	ssr: false,
	beforeLoad: () => {
		if (!getPendingVerificationEmail()) {
			throw redirect({ to: "/sign-up", replace: true });
		}
	},
	head: () => ({ meta: [{ title: "Confirm your email · PaisaSpend" }] }),
	component: VerifyEmailPage,
});

function VerifyEmailPage() {
	const navigate = Route.useNavigate();
	const [email] = useState(() => getPendingVerificationEmail() ?? "");

	return (
		<AuthShell
			title="Confirm your email"
			subtitle={
				<>
					Check <span className="text-foreground font-medium">{email}</span> for
					a code.
				</>
			}
			showSocialAuth={false}
			showLegalNote={false}
			footer={
				<>
					Already confirmed? <AuthSwitchLink to="/login">Log in</AuthSwitchLink>
				</>
			}
		>
			<CodeForm
				label="Verification code"
				submitLabel="Confirm email"
				successText="Email confirmed"
				onVerify={async (otp) =>
					(await authClient.emailOtp.verifyEmail({ email, otp })).error
				}
				onVerified={() => {
					clearPendingVerificationEmail();
					// The app layout sends new users on to onboarding.
					navigate({ to: "/app/user/dashboard", replace: true });
				}}
			/>
			<div className="mt-4">
				<CheckEmail
					showIcon={false}
					hint="Expires in 10 minutes. Check spam if it’s not there."
					resendLabel="Resend code"
					onResend={async () => {
						const { error } = await authClient.emailOtp.sendVerificationOtp({
							email,
							type: "email-verification",
						});
						if (error) {
							toast.error(authErrorMessage(error));
							return false;
						}
						toast.success("Sent again.");
						return true;
					}}
					onChangeEmail={() => {
						clearPendingVerificationEmail();
						navigate({ to: "/sign-up", replace: true });
					}}
				/>
			</div>
		</AuthShell>
	);
}
