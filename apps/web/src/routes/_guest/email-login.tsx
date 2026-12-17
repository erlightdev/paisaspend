import { buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { useForm } from "@tanstack/react-form";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import z from "zod";

import { AuthField } from "@/components/auth/auth-field";
import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { CheckEmail } from "@/components/auth/check-email";
import { CodeForm } from "@/components/auth/code-form";
import { useSubmitState } from "@/components/auth/use-submit-state";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

const AFTER_LOGIN = "/app/user/dashboard";

/**
 * Passwordless log-in for existing accounts: a 6-digit code (default) or a
 * one-click link, both sent by email. The magic-link endpoint sends people
 * back here with ?error=... when a link is expired or already used.
 */
export const Route = createFileRoute("/_guest/email-login")({
	validateSearch: z.object({ error: z.string().optional() }),
	head: () => ({ meta: [{ title: "Log in with email · PaisaSpend" }] }),
	component: EmailLoginPage,
});

type Step =
	| { kind: "email" }
	| { kind: "code"; email: string }
	| { kind: "link"; email: string };

type Method = "code" | "link";

async function sendCode(email: string) {
	return authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
}

async function sendLink(email: string) {
	const origin = window.location.origin;
	return authClient.signIn.magicLink({
		email,
		callbackURL: `${origin}${AFTER_LOGIN}`,
		errorCallbackURL: `${origin}/email-login`,
	});
}

const footer = (
	<>
		Prefer your password? <AuthSwitchLink to="/login">Log in</AuthSwitchLink>
	</>
);

function EmailLoginPage() {
	const { error } = Route.useSearch();
	const navigate = Route.useNavigate();
	const [step, setStep] = useState<Step>({ kind: "email" });
	const [lastEmail, setLastEmail] = useState("");

	useEffect(() => {
		if (!error) return;
		toast.error(
			error === "new_user_signup_disabled"
				? "There’s no account for that email. Sign up first."
				: error === "TWO_FACTOR_REQUIRED"
					? "Your account uses two-factor authentication. Log in with your password."
					: "That login link has expired or was already used. Send a new one.",
		);
		navigate({ search: {}, replace: true });
	}, [error, navigate]);

	const changeEmail = (email: string) => {
		setLastEmail(email);
		setStep({ kind: "email" });
	};

	if (step.kind === "code") {
		return (
			<AuthShell
				title="Enter your code"
				subtitle={
					<>
						Check{" "}
						<span className="text-foreground font-medium">{step.email}</span>{" "}
						for a code.
					</>
				}
				showSocialAuth={false}
				footer={footer}
			>
				<CodeForm
					label="Login code"
					submitLabel="Log in"
					successText="Welcome back"
					onVerify={async (otp) =>
						(await authClient.signIn.emailOtp({ email: step.email, otp })).error
					}
					onVerified={() => navigate({ to: AFTER_LOGIN, replace: true })}
				/>
				<div className="mt-4">
					<CheckEmail
						showIcon={false}
						hint="Expires in 10 minutes. Check spam if it’s not there."
						resendLabel="Resend code"
						onResend={() => resend(sendCode, step.email)}
						onChangeEmail={() => changeEmail(step.email)}
					/>
				</div>
			</AuthShell>
		);
	}

	if (step.kind === "link") {
		return (
			<AuthShell
				title="Check your email"
				subtitle={
					<>
						Check{" "}
						<span className="text-foreground font-medium">{step.email}</span>{" "}
						for a login link.
					</>
				}
				showSocialAuth={false}
				footer={footer}
			>
				<CheckEmail
					hint="Open it on this device. Expires in 10 minutes."
					resendLabel="Resend link"
					onResend={() => resend(sendLink, step.email)}
					onChangeEmail={() => changeEmail(step.email)}
				/>
			</AuthShell>
		);
	}

	return (
		<AuthShell
			title="Log in with email"
			subtitle="No password needed. We’ll email you a code."
			showSocialAuth={false}
			footer={footer}
		>
			<EmailForm
				defaultEmail={lastEmail}
				onSent={(email, method) => setStep({ kind: method, email })}
			/>
		</AuthShell>
	);
}

async function resend(
	send: (
		email: string,
	) => Promise<{ error: Parameters<typeof authErrorMessage>[0] | null }>,
	email: string,
): Promise<boolean> {
	const { error } = await send(email);
	if (error) {
		toast.error(authErrorMessage(error));
		return false;
	}
	toast.success("Sent again.");
	return true;
}

function EmailForm({
	defaultEmail,
	onSent,
}: {
	defaultEmail: string;
	onSent: (email: string, method: Method) => void;
}) {
	const submit = useSubmitState();
	const method = useRef<Method>("code");

	const form = useForm({
		defaultValues: { email: defaultEmail },
		validators: {
			onSubmit: z.object({ email: z.email("Enter a valid email address") }),
		},
		onSubmit: async ({ value }) => {
			submit.start();
			const email = value.email.trim().toLowerCase();
			const chosen = method.current;
			const { error } = await (chosen === "code"
				? sendCode(email)
				: sendLink(email));
			if (error) {
				submit.fail();
				toast.error(authErrorMessage(error));
				return;
			}
			submit.succeed();
			onSent(email, chosen);
		},
	});

	return (
		<form
			noValidate
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
			className="grid gap-1"
		>
			<form.Field name="email">
				{(field) => (
					<AuthField
						label="Email address"
						name={field.name}
						type="email"
						autoComplete="email"
						placeholder="you@domain.com"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={field.state.meta.errors}
					/>
				)}
			</form.Field>

			<StatefulButton
				type="submit"
				state={submit.state}
				loadingText="Sending"
				successText="Sent"
				icon={<ArrowRight className="size-4" />}
				onClick={() => {
					method.current = "code";
				}}
				className={buttonVariants({
					variant: "gold",
					className: "mt-1.5 w-full short:min-h-11",
				})}
			>
				Email me a code
			</StatefulButton>
			<button
				type="submit"
				disabled={submit.state === "loading"}
				onClick={() => {
					method.current = "link";
				}}
				className="text-muted-foreground hover:text-foreground mt-3 cursor-pointer justify-self-center rounded-sm text-sm font-medium transition-colors duration-150 ease-out disabled:opacity-50"
			>
				Send me a login link instead
			</button>
		</form>
	);
}
