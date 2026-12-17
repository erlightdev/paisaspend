import { buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { useForm } from "@tanstack/react-form";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import z from "zod";

import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

import { AuthField } from "./auth-field";
import { useSubmitState } from "./use-submit-state";

export async function requestPasswordReset(email: string) {
	return authClient.requestPasswordReset({
		email,
		redirectTo: `${window.location.origin}/reset-password`,
	});
}

const schema = z.object({
	email: z.email("Enter a valid email address"),
});

export function ForgotPasswordForm({
	defaultEmail = "",
	onSent,
}: {
	defaultEmail?: string;
	onSent: (email: string) => void;
}) {
	const submit = useSubmitState();

	const form = useForm({
		defaultValues: { email: defaultEmail },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			submit.start();
			const email = value.email.trim();
			const { error } = await requestPasswordReset(email);
			if (error) {
				submit.fail();
				toast.error(authErrorMessage(error));
				return;
			}
			submit.succeed();
			onSent(email);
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
				loadingText="Sending link"
				successText="Link sent"
				icon={<ArrowRight className="size-4" />}
				className={buttonVariants({
					variant: "gold",
					className: "mt-1.5 w-full short:min-h-11",
				})}
			>
				Send reset link
			</StatefulButton>
		</form>
	);
}
