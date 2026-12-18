import { Button } from "@paisaspend/ui/components/button";
import { Checkbox } from "@paisaspend/ui/components/checkbox";
import { PasswordStrengthMeter } from "@paisaspend/ui/components/motion/password-strength";
import { cn } from "@paisaspend/ui/lib/utils";
import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import z from "zod";

import { AuthField } from "@/components/auth/auth-field";
import { requestPasswordReset } from "@/components/auth/forgot-password-form";
import {
	FIELD_LABEL,
	SettingsSection,
	TACTILE_FIELD,
	tactile,
} from "@/components/settings/settings-ui";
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

// Settings-styled fields; the auth pages keep their own look.
const COMPACT_INPUT = cn(TACTILE_FIELD, "min-h-12 py-2 pr-12");

export function PasswordCard({
	email,
	hasPassword,
}: {
	email: string;
	hasPassword: boolean;
}) {
	return (
		<SettingsSection
			icon={<KeyRound />}
			tint="lime"
			title="Password"
			description={
				hasPassword
					? "Update your password. We’ll email you a confirmation."
					: "You log in with Google or an email code. Set a password to log in with it too."
			}
		>
			{hasPassword ? <ChangePasswordForm /> : <SetPassword email={email} />}
		</SettingsSection>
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
			size="sm"
			className={cn(tactile("soft"), "h-10 text-xs")}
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
			className="grid gap-x-3 gap-y-0.5 sm:grid-cols-2"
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
					<div className="sm:col-span-2">
						<AuthField
							label="Current password"
							name={field.name}
							type="password"
							className={COMPACT_INPUT}
							labelClassName={FIELD_LABEL}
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
							labelClassName={FIELD_LABEL}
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
						labelClassName={FIELD_LABEL}
						autoComplete="new-password"
						value={field.state.value}
						onBlur={field.handleBlur}
						onChange={(e) => field.handleChange(e.target.value)}
						errors={field.state.meta.errors}
					/>
				)}
			</form.Field>
			<div className="border-border/60 mt-2 flex flex-wrap items-center justify-between gap-4 border-t pt-4 sm:col-span-2">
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
							size="xs"
							disabled={isSubmitting}
							className={cn(tactile("lime"), "h-10 px-5 text-xs")}
						>
							{isSubmitting ? "Saving…" : "Update password"}
						</Button>
					)}
				</form.Subscribe>
			</div>
		</form>
	);
}
