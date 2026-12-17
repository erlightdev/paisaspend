import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Checkbox } from "@paisaspend/ui/components/checkbox";
import { PasswordStrengthMeter } from "@paisaspend/ui/components/motion/password-strength";
import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import z from "zod";

import { AuthField } from "@/components/auth/auth-field";
import { requestPasswordReset } from "@/components/auth/forgot-password-form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

const schema = z
	.object({
		currentPassword: z.string().min(1, "Enter your current password"),
		newPassword: z
			.string()
			.min(8, "Password must be at least 8 characters")
			.max(128, "Password must be at most 128 characters"),
		confirmPassword: z.string(),
		signOutOthers: z.boolean(),
	})
	.refine((v) => v.newPassword === v.confirmPassword, {
		message: "Passwords don’t match",
		path: ["confirmPassword"],
	})
	.refine((v) => v.newPassword !== v.currentPassword, {
		message: "Choose a password you haven’t used here",
		path: ["newPassword"],
	});

// Settings-sized fields; the auth pages keep the larger default.
const COMPACT_INPUT = "min-h-10 py-2 pr-12 text-sm";

export function PasswordCard({
	email,
	hasPassword,
}: {
	email: string;
	hasPassword: boolean;
}) {
	return (
		<Card size="sm">
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-base">
					<KeyRound className="size-4" aria-hidden="true" />
					Password
				</CardTitle>
				<CardDescription>
					{hasPassword
						? "Change the password you use to log in. You’ll get an email confirming it."
						: "You log in with Google or an email code. Set a password to log in with it too."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{hasPassword ? <ChangePasswordForm /> : <SetPassword email={email} />}
			</CardContent>
		</Card>
	);
}

function SetPassword({ email }: { email: string }) {
	const [sending, setSending] = useState(false);
	const [sent, setSent] = useState(false);

	if (sent) {
		return (
			<p className="text-muted-foreground text-sm" role="status">
				We sent a link to{" "}
				<span className="text-foreground font-semibold">{email}</span>. Open it
				to choose your password. It expires in 1 hour.
			</p>
		);
	}

	return (
		<Button
			type="button"
			variant="outline"
			disabled={sending}
			onClick={async () => {
				setSending(true);
				const { error } = await requestPasswordReset(email);
				setSending(false);
				if (error) {
					toast.error(authErrorMessage(error));
					return;
				}
				setSent(true);
			}}
		>
			{sending ? "Sending…" : "Email me a link to set a password"}
		</Button>
	);
}

function ChangePasswordForm() {
	const queryClient = useQueryClient();

	const form = useForm({
		defaultValues: {
			currentPassword: "",
			newPassword: "",
			confirmPassword: "",
			signOutOthers: true,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			const { error } = await authClient.changePassword({
				currentPassword: value.currentPassword,
				newPassword: value.newPassword,
				revokeOtherSessions: value.signOutOthers,
			});
			if (error) {
				if (error.code === "INVALID_PASSWORD") {
					formApi.setFieldMeta("currentPassword", (meta) => ({
						...meta,
						errorMap: { onSubmit: { message: "That password isn’t right" } },
					}));
					return;
				}
				toast.error(authErrorMessage(error));
				return;
			}
			toast.success(
				value.signOutOthers
					? "Password changed. Other devices were signed out."
					: "Password changed.",
			);
			formApi.reset();
			queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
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
			className="grid max-w-xl gap-x-3 gap-y-0.5 sm:grid-cols-2"
		>
			{/* Lets password managers match the change to the right account. */}
			<input
				type="text"
				name="username"
				autoComplete="username"
				hidden
				readOnly
			/>
			<form.Field name="currentPassword">
				{(field) => (
					<div className="sm:col-span-2 sm:max-w-[calc(50%-0.375rem)]">
						<AuthField
							label="Current password"
							name={field.name}
							type="password"
							className={COMPACT_INPUT}
							autoComplete="current-password"
							value={field.state.value}
							onBlur={field.handleBlur}
							onChange={(e) => field.handleChange(e.target.value)}
							errors={field.state.meta.errors}
						/>
					</div>
				)}
			</form.Field>
			<form.Field name="newPassword">
				{(field) => (
					<div className="grid">
						<AuthField
							label="New password"
							name={field.name}
							type="password"
							className={COMPACT_INPUT}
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
						className={COMPACT_INPUT}
						autoComplete="new-password"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={field.state.meta.errors}
					/>
				)}
			</form.Field>
			<div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
				<form.Field name="signOutOthers">
					{(field) => (
						<div className="flex items-center gap-2.5">
							<Checkbox
								id="sign-out-others"
								checked={field.state.value}
								onCheckedChange={(checked) => field.handleChange(checked)}
								className="size-5 rounded-[6px] [&_svg]:size-3.5"
							/>
							<label
								htmlFor="sign-out-others"
								className="text-muted-foreground cursor-pointer text-sm"
							>
								Sign out of all other devices
							</label>
						</div>
					)}
				</form.Field>
				<form.Subscribe selector={(s) => s.isSubmitting}>
					{(isSubmitting) => (
						<Button
							type="submit"
							variant="lime"
							size="xs"
							disabled={isSubmitting}
							className="h-9 rounded-full px-4"
						>
							{isSubmitting ? "Saving…" : "Change password"}
						</Button>
					)}
				</form.Subscribe>
			</div>
		</form>
	);
}
