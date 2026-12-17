import { buttonVariants } from "@paisaspend/ui/components/button";
import { Checkbox } from "@paisaspend/ui/components/checkbox";
import { Input } from "@paisaspend/ui/components/input";
import { Label } from "@paisaspend/ui/components/label";
import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { CodeForm } from "@/components/auth/code-form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

const AFTER_LOGIN = "/app/user/dashboard";

/**
 * Second step of a password log-in for accounts with two-factor turned on.
 * The server holds the pending login in a short-lived cookie (10 minutes).
 */
export const Route = createFileRoute("/_guest/two-factor")({
	ssr: false,
	head: () => ({ meta: [{ title: "Two-factor check · PaisaSpend" }] }),
	component: TwoFactorPage,
});

function TwoFactorPage() {
	const navigate = Route.useNavigate();
	const [useBackup, setUseBackup] = useState(false);
	const [trustDevice, setTrustDevice] = useState(false);
	// Read inside the verify callbacks, so a late toggle still counts.
	const trustRef = useRef(trustDevice);
	trustRef.current = trustDevice;

	const done = () => navigate({ to: AFTER_LOGIN, replace: true });

	const trustToggle = (
		<div className="flex items-center justify-center gap-2.5 pt-4">
			<Checkbox
				id="trust-device"
				checked={trustDevice}
				onCheckedChange={setTrustDevice}
				className="size-5 rounded-[6px] [&_svg]:size-3.5"
			/>
			<label
				htmlFor="trust-device"
				className="text-muted-foreground cursor-pointer text-sm"
			>
				Don’t ask again on this device for 30 days
			</label>
		</div>
	);

	return (
		<AuthShell
			title="Two-factor check"
			subtitle={
				useBackup
					? "Enter one of the backup codes you saved when you turned on two-factor."
					: "Enter the 6-digit code from your authenticator app."
			}
			showSocialAuth={false}
			showLegalNote={false}
			footer={
				<>
					Not you? <AuthSwitchLink to="/login">Back to log in</AuthSwitchLink>
				</>
			}
		>
			{useBackup ? (
				<BackupCodeForm trustRef={trustRef} onDone={done} />
			) : (
				<CodeForm
					label="Authenticator code"
					submitLabel="Verify"
					successText="Welcome back"
					onVerify={async (code) =>
						(
							await authClient.twoFactor.verifyTotp({
								code,
								trustDevice: trustRef.current,
							})
						).error
					}
					onVerified={done}
				/>
			)}
			{trustToggle}
			<button
				type="button"
				onClick={() => setUseBackup((v) => !v)}
				className="text-muted-foreground hover:text-foreground mx-auto mt-3 block cursor-pointer rounded-sm text-sm font-medium transition-colors duration-150 ease-out"
			>
				{useBackup
					? "Use my authenticator app"
					: "Lost your phone? Use a backup code"}
			</button>
		</AuthShell>
	);
}

function BackupCodeForm({
	trustRef,
	onDone,
}: {
	trustRef: React.RefObject<boolean>;
	onDone: () => void;
}) {
	const [code, setCode] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	return (
		<form
			noValidate
			className="grid gap-3"
			onSubmit={async (e) => {
				e.preventDefault();
				const trimmed = code.trim();
				if (!trimmed) {
					setError("Enter a backup code.");
					return;
				}
				setBusy(true);
				setError(null);
				const { error: apiError } = await authClient.twoFactor.verifyBackupCode(
					{
						code: trimmed,
						trustDevice: trustRef.current,
					},
				);
				setBusy(false);
				if (apiError) {
					setError(
						apiError.code === "INVALID_BACKUP_CODE"
							? "That backup code isn’t right, or it was already used."
							: authErrorMessage(apiError),
					);
					return;
				}
				onDone();
			}}
		>
			<div className="grid gap-1.5">
				<Label htmlFor="backup-code">Backup code</Label>
				<Input
					id="backup-code"
					autoComplete="one-time-code"
					autoCapitalize="none"
					spellCheck={false}
					autoFocus
					value={code}
					onChange={(e) => setCode(e.target.value)}
					aria-invalid={error ? true : undefined}
					aria-describedby="backup-code-error"
					className="font-mono tracking-wider"
				/>
				<p
					id="backup-code-error"
					className="text-destructive min-h-4 text-[13px] leading-4 font-semibold"
					aria-live="polite"
				>
					{error}
				</p>
			</div>
			<button
				type="submit"
				disabled={busy}
				className={buttonVariants({ variant: "gold", className: "w-full" })}
			>
				{busy ? "Checking…" : "Verify"}
			</button>
		</form>
	);
}
