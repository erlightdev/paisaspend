import { buttonVariants } from "@paisaspend/ui/components/button";
import { Checkbox } from "@paisaspend/ui/components/checkbox";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { PasswordStrengthMeter } from "@paisaspend/ui/components/motion/password-strength";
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
	acceptTerms: z.literal(true, {
		error: "Please accept the Terms and Privacy Policy",
	}),
});

export function SignUpForm() {
	const navigate = useNavigate();
	const submit = useSubmitState();

	const form = useForm({
		defaultValues: { email: "", password: "", acceptTerms: false as boolean },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			submit.start();
			const email = value.email.trim().toLowerCase();
			const { error } = await authClient.signUp.email({
				name: "",
				email,
				password: value.password,
				// Checked again on the server, which records when it was accepted.
				acceptTerms: value.acceptTerms,
			} as Parameters<typeof authClient.signUp.email>[0]);
			if (error) {
				submit.fail();
				toast.error(authErrorMessage(error));
				return;
			}
			submit.succeed();
			setPendingVerificationEmail(email);
			navigate({ to: "/verify-email" });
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
					<div className="grid">
						<AuthField
							label="Password"
							name={field.name}
							type="password"
							autoComplete="new-password"
							placeholder="At least 8 characters"
							value={field.state.value}
							onBlur={field.handleBlur}
							onChange={(e) => field.handleChange(e.target.value)}
							errors={field.state.meta.errors}
						/>
						<PasswordStrengthMeter
							password={field.state.value}
							className="-mt-2 pb-2"
						/>
					</div>
				)}
			</form.Field>

			<form.Field name="acceptTerms">
				{(field) => {
					const message = field.state.meta.errors.find(
						(e) => e?.message,
					)?.message;
					return (
						<div className="grid gap-1.5 pt-1">
							<div className="flex items-center gap-2.5">
								<Checkbox
									id="accept-terms"
									name={field.name}
									checked={field.state.value}
									onCheckedChange={(checked) => field.handleChange(checked)}
									onBlur={field.handleBlur}
									aria-invalid={message ? true : undefined}
									aria-describedby={message ? "accept-terms-error" : undefined}
									className="size-5 rounded-[6px] [&_svg]:size-3.5"
								/>
								<label
									htmlFor="accept-terms"
									className="text-muted-foreground cursor-pointer text-sm leading-5"
								>
									I agree to the{" "}
									<Link
										to="/legal/$slug"
										params={{ slug: "terms-of-service" }}
										target="_blank"
										className="text-foreground font-semibold underline underline-offset-4"
									>
										Terms
									</Link>{" "}
									and{" "}
									<Link
										to="/legal/$slug"
										params={{ slug: "privacy-policy" }}
										target="_blank"
										className="text-foreground font-semibold underline underline-offset-4"
									>
										Privacy Policy
									</Link>
									.
								</label>
							</div>
							<p
								id="accept-terms-error"
								className="text-destructive min-h-4 text-[13px] leading-4 font-semibold"
								aria-live="polite"
							>
								{message}
							</p>
						</div>
					);
				}}
			</form.Field>

			<StatefulButton
				type="submit"
				state={submit.state}
				loadingText="Creating account"
				successText="You're in"
				icon={<ArrowRight className="size-4" />}
				className={buttonVariants({
					variant: "gold",
					className: "mt-1.5 w-full short:min-h-11",
				})}
			>
				Create account
			</StatefulButton>
		</form>
	);
}
