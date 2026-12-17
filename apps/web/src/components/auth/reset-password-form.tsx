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

const schema = z
	.object({
		password: z
			.string()
			.min(8, "Password must be at least 8 characters")
			.max(128, "Password must be at most 128 characters"),
		confirmPassword: z.string(),
	})
	.refine((v) => v.password === v.confirmPassword, {
		message: "Passwords don’t match",
		path: ["confirmPassword"],
	});

export function ResetPasswordForm({
	token,
	onInvalidToken,
}: {
	token: string;
	onInvalidToken: () => void;
}) {
	const navigate = useNavigate();
	const submit = useSubmitState();

	const form = useForm({
		defaultValues: { password: "", confirmPassword: "" },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			submit.start();
			await authClient.resetPassword(
				{ newPassword: value.password, token },
				{
					onSuccess: () => {
						submit.succeed();
						toast.success("Password updated. Log in with your new password.");
						navigate({ to: "/login", replace: true });
					},
					onError: (error) => {
						submit.fail();
						if (error.error.code === "INVALID_TOKEN") {
							onInvalidToken();
							return;
						}
						toast.error(
							error.error.status === 429
								? "Too many attempts. Please wait a few minutes and try again."
								: error.error.message || error.error.statusText,
						);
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
			<form.Field name="password">
				{(field) => (
					<div className="grid">
						<AuthField
							label="New password"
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

			<form.Field name="confirmPassword">
				{(field) => (
					<AuthField
						label="Confirm new password"
						name={field.name}
						type="password"
						autoComplete="new-password"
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
				loadingText="Saving"
				successText="Password updated"
				icon={<ArrowRight className="size-4" />}
				className={buttonVariants({
					variant: "gold",
					className: "mt-1.5 w-full short:min-h-11",
				})}
			>
				Set new password
			</StatefulButton>
		</form>
	);
}
