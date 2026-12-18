import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/input";
import { Label } from "@paisaspend/ui/components/label";
import { cn } from "@paisaspend/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock, MailCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/rbac/confirm-dialog";
import { SettingsSection, tactile } from "@/components/settings/settings-ui";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

type Blockers = {
	soleOwnedOrganizations: Array<{ id: string; name: string }>;
	isLastPlatformOwner: boolean;
};

export function DeleteAccountCard({
	email,
	hasPassword,
	blockers,
}: {
	email: string;
	hasPassword: boolean;
	blockers: Blockers;
}) {
	const [open, setOpen] = useState(false);
	const [confirmEmail, setConfirmEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [sent, setSent] = useState(false);

	const blocked =
		blockers.isLastPlatformOwner || blockers.soleOwnedOrganizations.length > 0;

	function close() {
		setOpen(false);
		setConfirmEmail("");
		setPassword("");
		setError(null);
	}

	async function requestDeletion() {
		if (confirmEmail.trim().toLowerCase() !== email.toLowerCase()) {
			setError("Type your email exactly as shown.");
			return;
		}
		if (hasPassword && !password) {
			setError("Enter your password.");
			return;
		}
		setBusy(true);
		setError(null);
		const { error: apiError } = await authClient.deleteUser({
			password: hasPassword ? password : undefined,
			callbackURL: `${window.location.origin}/login?deleted=1`,
		});
		setBusy(false);
		if (apiError) {
			setError(
				apiError.code === "INVALID_PASSWORD"
					? "That password isn’t right."
					: authErrorMessage(apiError),
			);
			return;
		}
		close();
		setSent(true);
	}

	return (
		<>
			<SettingsSection
				tone="danger"
				icon={<Trash2 />}
				title="Delete account"
				className="h-full"
				bodyClassName="grid gap-4"
			>
				<p className="text-muted-foreground -mt-2 text-xs leading-relaxed">
					Permanently deletes your account and personal data.
				</p>
				{sent ? (
					<p
						className="ring-pink-deep/25 flex items-start gap-2 rounded-2xl bg-white/80 p-4 text-sm ring-1 dark:bg-black/25"
						role="status"
					>
						<MailCheck
							className="text-brand-text mt-0.5 size-4 shrink-0"
							aria-hidden="true"
						/>
						<span>
							Check <span className="font-semibold">{email}</span>. Open the
							link within 1 hour to finish deleting your account.
						</span>
					</p>
				) : blocked ? (
					<div
						className="ring-pink-deep/25 grid gap-2 rounded-2xl bg-white/80 p-4 text-xs ring-1 dark:bg-black/25"
						role="status"
					>
						<p className="dark:text-pink text-[11px] font-bold tracking-wider text-[#b81d3b] uppercase">
							Resolve first
						</p>
						<ul className="grid gap-1.5">
							{blockers.isLastPlatformOwner ? (
								<li>Assign another Platform Owner.</li>
							) : null}
							{blockers.soleOwnedOrganizations.map((org) => (
								<li key={org.id}>
									Transfer or delete{" "}
									<strong className="font-bold">{org.name}</strong>.
								</li>
							))}
						</ul>
						{blockers.soleOwnedOrganizations.length > 0 ? (
							<Link
								to="/app/admin/settings"
								className="dark:text-pink focus-visible:ring-ring inline-flex w-fit items-center gap-1.5 rounded-md font-bold text-[#d62849] underline-offset-4 outline-none hover:underline focus-visible:ring-2"
							>
								Organization → General
								<ArrowRight className="size-3.5" aria-hidden="true" />
							</Link>
						) : null}
					</div>
				) : null}
				{sent ? null : (
					<Button
						type="button"
						size="sm"
						disabled={blocked}
						onClick={() => setOpen(true)}
						className={cn(
							"h-11 w-full text-xs",
							blocked
								? "dark:text-pink rounded-2xl border-0 bg-[#ffe0e8]/80 font-bold text-[#d62849] dark:bg-[#ff4d6d]/10"
								: tactile("danger"),
						)}
					>
						{blocked ? <Lock className="size-3.5" aria-hidden="true" /> : null}
						Delete my account
					</Button>
				)}
			</SettingsSection>

			<ConfirmDialog
				open={open}
				title="Delete your account?"
				description="We’ll email you a link to confirm. Your account is deleted only when you open it."
				confirmLabel="Email me the link"
				destructive
				busy={busy}
				onClose={close}
				onConfirm={requestDeletion}
			>
				<form
					className="grid gap-3"
					onSubmit={(e) => {
						e.preventDefault();
						requestDeletion();
					}}
				>
					<div className="grid gap-1.5">
						<Label htmlFor="delete-confirm-email">
							Type <span className="font-semibold">{email}</span> to confirm
						</Label>
						<Input
							id="delete-confirm-email"
							type="email"
							autoComplete="off"
							value={confirmEmail}
							onChange={(e) => setConfirmEmail(e.target.value)}
						/>
					</div>
					{hasPassword ? (
						<div className="grid gap-1.5">
							<Label htmlFor="delete-password">Password</Label>
							<Input
								id="delete-password"
								type="password"
								autoComplete="current-password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
							/>
						</div>
					) : null}
					<p
						className="text-destructive min-h-4 text-[13px] font-semibold"
						aria-live="polite"
					>
						{error}
					</p>
					<button type="submit" hidden />
				</form>
			</ConfirmDialog>
		</>
	);
}
