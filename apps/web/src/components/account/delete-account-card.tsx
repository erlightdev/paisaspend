import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/input";
import { Label } from "@paisaspend/ui/components/label";
import { MailCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/rbac/confirm-dialog";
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
		<Card size="sm" className="border-destructive/30">
			<CardHeader>
				<CardTitle className="text-destructive flex items-center gap-2 text-base">
					<Trash2 className="size-4" aria-hidden="true" />
					Delete account
				</CardTitle>
				<CardDescription>
					Permanently delete your account and everything in it. This can’t be
					undone.
				</CardDescription>
			</CardHeader>
			<CardContent className="grid gap-3">
				{sent ? (
					<p className="flex items-start gap-2 text-sm" role="status">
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
					<div className="text-sm">
						<p className="font-semibold">Before you can delete your account:</p>
						<ul className="text-muted-foreground mt-1.5 list-disc space-y-1 pl-5">
							{blockers.isLastPlatformOwner ? (
								<li>Make someone else a Platform Owner.</li>
							) : null}
							{blockers.soleOwnedOrganizations.map((org) => (
								<li key={org.id}>
									Transfer ownership of{" "}
									<span className="text-foreground">{org.name}</span>, or delete
									it.
								</li>
							))}
						</ul>
					</div>
				) : null}
				{sent ? null : (
					<Button
						type="button"
						variant="destructive"
						className="justify-self-start"
						disabled={blocked}
						onClick={() => setOpen(true)}
					>
						Delete my account
					</Button>
				)}
			</CardContent>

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
		</Card>
	);
}
