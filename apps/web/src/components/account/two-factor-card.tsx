import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/input";
import { Label } from "@paisaspend/ui/components/label";
import { cn } from "@paisaspend/ui/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Download, ShieldCheck, Smartphone } from "lucide-react";
import { useId, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import { CodeForm } from "@/components/auth/code-form";
import {
	BENTO,
	Chip,
	IconTile,
	tactile,
} from "@/components/settings/settings-ui";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { orpc } from "@/utils/orpc";

type Step =
	| { kind: "idle" }
	| { kind: "password"; purpose: "enable" | "disable" | "codes" }
	| { kind: "scan"; totpURI: string; backupCodes: string[] }
	| { kind: "codes"; backupCodes: string[] };

/** The base32 secret inside an otpauth:// URI, for typing in by hand. */
function secretFromUri(uri: string): string {
	try {
		return new URL(uri).searchParams.get("secret") ?? "";
	} catch {
		return "";
	}
}

function groupSecret(secret: string): string {
	return secret.replace(/(.{4})/g, "$1 ").trim();
}

export function TwoFactorCard({
	enabled,
	hasPassword,
}: {
	enabled: boolean;
	hasPassword: boolean;
}) {
	const queryClient = useQueryClient();
	const [step, setStep] = useState<Step>({ kind: "idle" });

	// Turning 2FA on or off replaces the current session, so the device list
	// needs reloading along with the overview.
	const refresh = () =>
		Promise.all([
			queryClient.invalidateQueries({
				queryKey: orpc.account.overview.queryKey(),
			}),
			queryClient.invalidateQueries({ queryKey: ["auth-sessions"] }),
		]);

	const idle = step.kind === "idle";
	const actions = !hasPassword ? null : enabled ? (
		<div className="flex flex-wrap gap-1.5">
			<Button
				type="button"
				size="xs"
				className={cn(tactile("soft"), "h-10 px-4 text-xs")}
				onClick={() => setStep({ kind: "password", purpose: "codes" })}
			>
				New backup codes
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="xs"
				className="text-muted-foreground hover:text-destructive h-10 rounded-2xl text-xs"
				onClick={() => setStep({ kind: "password", purpose: "disable" })}
			>
				Turn off
			</Button>
		</div>
	) : (
		<Button
			type="button"
			size="xs"
			className={cn(tactile("lime"), "h-10 px-5 text-xs")}
			onClick={() => setStep({ kind: "password", purpose: "enable" })}
		>
			Turn on
		</Button>
	);

	return (
		<section className={cn(BENTO, "overflow-hidden")}>
			<div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
				<div className="flex min-w-0 items-center gap-4">
					<IconTile
						size="lg"
						tint="gold"
						className={cn(
							enabled &&
								"bg-lime text-ink dark:bg-lime dark:text-ink shadow-[0_6px_18px_-4px_rgb(100_221_21/0.5)]",
						)}
					>
						{enabled ? <ShieldCheck /> : <Smartphone />}
					</IconTile>
					<div className="min-w-0">
						<p className="flex flex-wrap items-center gap-2">
							<span className="font-heading text-lg font-bold">
								Authenticator app
							</span>
							<Chip tone={enabled ? "lime" : "muted"} className="text-xs">
								{enabled ? "Protected" : "Off"}
							</Chip>
						</p>
						<p className="text-muted-foreground mt-1 text-xs text-pretty">
							{!hasPassword
								? "Set a password first. Two-factor protects password log-ins."
								: "Google Authenticator, 1Password, Authy or any TOTP app."}
						</p>
					</div>
				</div>
				{idle ? actions : null}
			</div>

			{!idle && hasPassword ? (
				<div className="border-border/60 bg-muted/40 grid gap-4 border-t p-5">
					{step.kind === "password" ? (
						<PasswordStep
							purpose={step.purpose}
							onCancel={() => setStep({ kind: "idle" })}
							onDone={(next) => setStep(next)}
							onDisabled={() => {
								setStep({ kind: "idle" });
								refresh();
								toast.success("Two-factor authentication is off.");
							}}
						/>
					) : step.kind === "scan" ? (
						<ScanStep
							totpURI={step.totpURI}
							onCancel={() => setStep({ kind: "idle" })}
							onVerified={() => {
								setStep({ kind: "codes", backupCodes: step.backupCodes });
								refresh();
							}}
						/>
					) : step.kind === "codes" ? (
						<BackupCodes
							codes={step.backupCodes}
							onDone={() => {
								setStep({ kind: "idle" });
								toast.success("Two-factor authentication is on.");
							}}
						/>
					) : null}
				</div>
			) : null}
		</section>
	);
}

function PasswordStep({
	purpose,
	onCancel,
	onDone,
	onDisabled,
}: {
	purpose: "enable" | "disable" | "codes";
	onCancel: () => void;
	onDone: (next: Step) => void;
	onDisabled: () => void;
}) {
	const id = useId();
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const label = {
		enable: "Continue",
		disable: "Turn off two-factor",
		codes: "Show new codes",
	}[purpose];

	async function submit() {
		if (!password) {
			setError("Enter your password.");
			return;
		}
		setBusy(true);
		setError(null);
		const fail = (e: Parameters<typeof authErrorMessage>[0]) => {
			setBusy(false);
			setError(
				e.code === "INVALID_PASSWORD"
					? "That password isn’t right."
					: authErrorMessage(e),
			);
		};
		if (purpose === "enable") {
			const { data, error: e } = await authClient.twoFactor.enable({
				password,
			});
			if (e) return fail(e);
			const setup = data as { totpURI?: string; backupCodes?: string[] };
			onDone({
				kind: "scan",
				totpURI: setup.totpURI ?? "",
				backupCodes: setup.backupCodes ?? [],
			});
			return;
		}
		if (purpose === "codes") {
			const { data, error: e } = await authClient.twoFactor.generateBackupCodes(
				{ password },
			);
			if (e) return fail(e);
			onDone({ kind: "codes", backupCodes: data?.backupCodes ?? [] });
			return;
		}
		const { error: e } = await authClient.twoFactor.disable({ password });
		if (e) return fail(e);
		onDisabled();
	}

	return (
		<form
			noValidate
			className="grid max-w-sm gap-3"
			onSubmit={(e) => {
				e.preventDefault();
				submit();
			}}
		>
			<div className="grid gap-1.5">
				<Label htmlFor={id}>Confirm your password</Label>
				<Input
					id={id}
					type="password"
					autoComplete="current-password"
					autoFocus
					value={password}
					onChange={(e) => setPassword(e.target.value)}
					aria-invalid={error ? true : undefined}
				/>
				<p
					className="text-destructive min-h-4 text-[13px] font-semibold"
					aria-live="polite"
				>
					{error}
				</p>
			</div>
			<div className="flex flex-wrap gap-2">
				<Button
					size="xs"
					className={cn(
						tactile(purpose === "disable" ? "danger" : "lime"),
						"h-10 px-4 text-xs",
					)}
					type="submit"
					disabled={busy}
				>
					{busy ? "Checking…" : label}
				</Button>
				<Button
					size="xs"
					className="h-10 rounded-2xl px-4 text-xs"
					type="button"
					variant="ghost"
					onClick={onCancel}
				>
					Cancel
				</Button>
			</div>
		</form>
	);
}

function ScanStep({
	totpURI,
	onCancel,
	onVerified,
}: {
	totpURI: string;
	onCancel: () => void;
	onVerified: () => void;
}) {
	const secret = secretFromUri(totpURI);

	return (
		<div className="grid gap-4">
			<ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
				<li>Open your authenticator app and add a new account.</li>
				<li>Scan this QR code, or type the setup key instead.</li>
				<li>Enter the 6-digit code the app shows.</li>
			</ol>
			<div className="flex flex-wrap items-center gap-4">
				<div className="rounded-xl border bg-white p-3">
					<QRCode
						value={totpURI}
						size={168}
						title="QR code for your authenticator app"
					/>
				</div>
				<div className="grid min-w-0 gap-1.5">
					<span className="text-muted-foreground text-sm">Setup key</span>
					<code className="bg-muted rounded-lg px-3 py-2 font-mono text-sm break-all">
						{groupSecret(secret)}
					</code>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="justify-self-start"
						onClick={async () => {
							await navigator.clipboard.writeText(secret);
							toast.success("Setup key copied.");
						}}
					>
						<Copy className="size-4" aria-hidden="true" />
						Copy key
					</Button>
				</div>
			</div>
			<div className="max-w-sm">
				<CodeForm
					label="Authenticator code"
					submitLabel="Turn on"
					successText="Two-factor on"
					onVerify={async (code) =>
						(await authClient.twoFactor.verifyTotp({ code })).error
					}
					onVerified={onVerified}
				/>
			</div>
			<Button
				size="xs"
				className="h-10 justify-self-start rounded-2xl px-4 text-xs"
				type="button"
				variant="ghost"
				onClick={onCancel}
			>
				Cancel setup
			</Button>
		</div>
	);
}

function BackupCodes({
	codes,
	onDone,
}: {
	codes: string[];
	onDone: () => void;
}) {
	const text = codes.join("\n");

	return (
		<div className="grid gap-4">
			<div>
				<p className="font-semibold">Save your backup codes</p>
				<p className="text-muted-foreground text-sm">
					Each code works once if you lose your phone. They won’t be shown
					again, and any older codes no longer work.
				</p>
			</div>
			<ul className="bg-muted grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl p-4 font-mono text-sm sm:max-w-sm">
				{codes.map((code) => (
					<li key={code}>{code}</li>
				))}
			</ul>
			<div className="flex flex-wrap gap-2">
				<Button
					size="xs"
					className={cn(tactile("soft"), "h-10 px-4 text-xs")}
					type="button"
					onClick={async () => {
						await navigator.clipboard.writeText(text);
						toast.success("Backup codes copied.");
					}}
				>
					<Copy className="size-4" aria-hidden="true" />
					Copy
				</Button>
				<Button
					size="xs"
					className={cn(tactile("soft"), "h-10 px-4 text-xs")}
					type="button"
					onClick={() => {
						const url = URL.createObjectURL(
							new Blob([`PaisaSpend backup codes\n\n${text}\n`], {
								type: "text/plain",
							}),
						);
						const link = document.createElement("a");
						link.href = url;
						link.download = "paisaspend-backup-codes.txt";
						link.click();
						URL.revokeObjectURL(url);
					}}
				>
					<Download className="size-4" aria-hidden="true" />
					Download
				</Button>
				<Button
					size="xs"
					className={cn(tactile("lime"), "h-10 px-4 text-xs")}
					type="button"
					onClick={onDone}
				>
					I’ve saved them
				</Button>
			</div>
		</div>
	);
}
