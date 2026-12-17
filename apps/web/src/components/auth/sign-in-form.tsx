import { buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import z from "zod";

import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { setPendingVerificationEmail } from "@/lib/pending-verification";

import { AuthField } from "./auth-field";
import { useSubmitState } from "./use-submit-state";

const schema = z.object({
	email: z.email("Enter a valid email address"),
	password: z.string().min(8, "Password must be at least 8 characters"),
});

export function SignInForm() {
	const navigate = useNavigate();
	const submit = useSubmitState();

	const form = useForm({
		defaultValues: { email: "", password: "" },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			submit.start();
			await authClient.signIn.email(
				{ email: value.email.trim(), password: value.password },
				{
					onSuccess: (ctx) => {
						// Password was right; the account also needs its authenticator code.
						if (
							(ctx.data as { twoFactorRedirect?: boolean }).twoFactorRedirect
						) {
							submit.succeed();
							navigate({ to: "/two-factor" });
							return;
						}
						submit.succeed();
						navigate({ to: "/app/user/dashboard" });
					},
					onError: (error) => {
						submit.fail();
						// The server has just emailed a fresh verification code.
						if (error.error.code === "EMAIL_NOT_VERIFIED") {
							setPendingVerificationEmail(value.email.trim().toLowerCase());
							navigate({ to: "/verify-email" });
							return;
						}
						toast.error(authErrorMessage(error.error));
					},
				},
			);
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

			<form.Field name="password">
				{(field) => (
					<AuthField
						label="Password"
						labelAction={
							<Link
								to="/forgot-password"
								className="text-muted-foreground hover:text-foreground focus-visible:outline-ring rounded-sm text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2"
							>
								Forgot?
							</Link>
						}
						name={field.name}
						type="password"
						autoComplete="current-password"
						placeholder="At least 8 characters"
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
				loadingText="Logging in"
				successText="Welcome back"
				icon={<ArrowRight className="size-4" />}
				className={buttonVariants({
					variant: "gold",
					className: "mt-1.5 w-full short:min-h-11",
				})}
			>
				Log in
			</StatefulButton>
			<Link
				to="/email-login"
				className="text-muted-foreground hover:text-foreground mt-3 justify-self-center rounded-sm text-sm font-medium transition-colors duration-150 ease-out"
			>
				Log in with an email code instead
			</Link>
		</form>
	);
}
