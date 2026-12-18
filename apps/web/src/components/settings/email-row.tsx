import { Button } from "@paisaspend/ui/components/button";
import { cn } from "@paisaspend/ui/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	BENTO,
	Chip,
	FIELD_LABEL,
	IconTile,
	TACTILE_FIELD,
	tactile,
} from "@/components/settings/settings-ui";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { orpc } from "@/utils/orpc";

type Step =
	| { kind: "idle" }
	| { kind: "enter" }
	| { kind: "code"; newEmail: string };

const FIELD = cn(TACTILE_FIELD, "h-11 min-w-0 flex-1");

/**
 * Email inside the profile card. Changing it sends a code to the new
 * address; nothing changes until that code is entered.
 */
export function EmailRow({ email }: { email: string }) {
	const queryClient = useQueryClient();
	const [step, setStep] = useState<Step>({ kind: "idle" });
	const [newEmail, setNewEmail] = useState("");
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);

	const reset = () => {
		setStep({ kind: "idle" });
		setNewEmail("");
		setCode("");
	};

	const sendCode = async () => {
		const target = newEmail.trim().toLowerCase();
		if (!target || target === email.toLowerCase()) {
			toast.error("Enter a different email address.");
			return;
		}
		setBusy(true);
		const { error } = await authClient.emailOtp.requestEmailChange({
			newEmail: target,
		});
		setBusy(false);
		if (error) {
			toast.error(authErrorMessage(error));
			return;
		}
		// Same reply whether or not the address is free, so it can't be used to probe accounts.
		toast.success(`If ${target} can be used, a code is on its way.`);
		setStep({ kind: "code", newEmail: target });
	};

	const confirm = async () => {
		if (step.kind !== "code") return;
		setBusy(true);
		const { error } = await authClient.emailOtp.changeEmail({
			newEmail: step.newEmail,
			otp: code.trim(),
		});
		setBusy(false);
		if (error) {
			toast.error(authErrorMessage(error));
			return;
		}
		toast.success("Email changed");
		reset();
		queryClient.invalidateQueries({
			queryKey: orpc.account.profile.queryKey(),
		});
		queryClient.invalidateQueries({
			queryKey: orpc.account.overview.queryKey(),
		});
		authClient.$store.notify("$sessionSignal");
	};

	return (
		<section className={cn(BENTO, "grid gap-3 p-5 sm:px-6")}>
			<div className="flex flex-wrap items-center gap-3.5">
				<IconTile tint="gold">
					<Mail />
				</IconTile>
				<div className="min-w-0 flex-1">
					<p className="flex items-center gap-2">
						<span className={FIELD_LABEL}>Email</span>
						<Chip className="text-[10.5px]">Verified</Chip>
					</p>
					<p className="mt-0.5 truncate text-sm font-bold">{email}</p>
				</div>
				{step.kind === "idle" ? (
					<Button
						type="button"
						size="xs"
						className={cn(tactile("soft"), "h-9 px-3.5 text-xs")}
						onClick={() => setStep({ kind: "enter" })}
					>
						Change
					</Button>
				) : null}
			</div>

			{step.kind === "enter" ? (
				<div className="flex flex-wrap items-center gap-2 sm:pl-12">
					<label htmlFor="new-email" className="sr-only">
						New email
					</label>
					<input
						id="new-email"
						type="email"
						autoComplete="email"
						placeholder="New email address"
						value={newEmail}
						onChange={(e) => setNewEmail(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								sendCode();
							}
						}}
						className={FIELD}
					/>
					<Button
						type="button"
						size="xs"
						className={cn(tactile("lime"), "h-10 px-4 text-xs")}
						disabled={busy || !newEmail.trim()}
						onClick={sendCode}
					>
						{busy ? "Sending…" : "Send code"}
					</Button>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						className="h-11 rounded-2xl text-xs"
						onClick={reset}
					>
						Cancel
					</Button>
				</div>
			) : step.kind === "code" ? (
				<div className="grid gap-2 sm:pl-12">
					<p className="text-muted-foreground text-xs">
						Enter the 6-digit code sent to{" "}
						<span className="text-foreground font-medium">{step.newEmail}</span>
						. It expires in 10 minutes.
					</p>
					<div className="flex flex-wrap items-center gap-2">
						<label htmlFor="email-code" className="sr-only">
							Code
						</label>
						<input
							id="email-code"
							inputMode="numeric"
							autoComplete="one-time-code"
							maxLength={6}
							placeholder="123456"
							value={code}
							onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									confirm();
								}
							}}
							className={`${FIELD} max-w-36 font-mono tracking-[0.3em]`}
						/>
						<Button
							type="button"
							size="xs"
							className={cn(tactile("lime"), "h-10 px-4 text-xs")}
							disabled={busy || code.length !== 6}
							onClick={confirm}
						>
							{busy ? "Checking…" : "Confirm"}
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="xs"
							className="h-11 rounded-2xl text-xs"
							onClick={reset}
						>
							Cancel
						</Button>
					</div>
				</div>
			) : null}
		</section>
	);
}
