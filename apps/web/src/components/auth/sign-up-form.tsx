import { buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { PasswordStrengthMeter } from "@paisaspend/ui/components/motion/password-strength";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import z from "zod";

import { authClient } from "@/lib/auth-client";

import { AuthField } from "./auth-field";
import { useSubmitState } from "./use-submit-state";

const schema = z.object({
	email: z.email("Enter a valid email address"),
	password: z.string().min(8, "Password must be at least 8 characters"),
});

export function SignUpForm() {
	const navigate = useNavigate();
	const submit = useSubmitState();

	const form = useForm({
		defaultValues: { email: "", password: "" },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			submit.start();
			await authClient.signUp.email(
				{
					name: "",
					email: value.email.trim(),
					password: value.password,
				},
				{
					onSuccess: () => {
						submit.succeed();
						navigate({ to: "/onboarding" });
					},
					onError: (error) => {
						submit.fail();
						toast.error(error.error.message || error.error.statusText);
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
