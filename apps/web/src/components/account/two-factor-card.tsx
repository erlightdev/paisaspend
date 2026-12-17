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
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import { CodeForm } from "@/components/auth/code-form";
import { StatusBadge } from "@/components/rbac/status-badge";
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

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2 text-base">
					<ShieldCheck className="size-4" aria-hidden="true" />
					Two-factor authentication
					{enabled ? <StatusBadge tone="active" label="On" /> : null}
				</CardTitle>
				<CardDescription>
					After your password, ask for a code from an authenticator app such as
					Google Authenticator, 1Password or Authy.
				</CardDescription>
			</CardHeader>
			<CardContent className="grid gap-4">
				{!hasPassword ? (
					<p className="text-muted-foreground text-sm">
						Set a password first. Two-factor protects password log-ins.
					</p>
				) : step.kind === "password" ? (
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
				) : enabled ? (
					<div className="flex flex-wrap gap-2">
						<Button
							type="button"
							variant="outline"
							onClick={() => setStep({ kind: "password", purpose: "codes" })}
						>
							Get new backup codes
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={() => setStep({ kind: "password", purpose: "disable" })}
						>
							Turn off
						</Button>
					</div>
				) : (
					<Button
						type="button"
						variant="gold"
						className="justify-self-start"
						onClick={() => setStep({ kind: "password", purpose: "enable" })}
					>
						Turn on two-factor
					</Button>
				)}
			</CardContent>
		</Card>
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
					type="submit"
					variant={purpose === "disable" ? "destructive" : "gold"}
					disabled={busy}
				>
					{busy ? "Checking…" : label}
				</Button>
				<Button type="button" variant="ghost" onClick={onCancel}>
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
		<div className="grid gap-5">
			<ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
				<li>Open your authenticator app and add a new account.</li>
				<li>Scan this QR code, or type the setup key instead.</li>
				<li>Enter the 6-digit code the app shows.</li>
			</ol>
			<div className="flex flex-wrap items-center gap-5">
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
				type="button"
				variant="ghost"
				className="justify-self-start"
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
					type="button"
					variant="outline"
					onClick={async () => {
						await navigator.clipboard.writeText(text);
						toast.success("Backup codes copied.");
					}}
				>
					<Copy className="size-4" aria-hidden="true" />
					Copy
				</Button>
				<Button
					type="button"
					variant="outline"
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
				<Button type="button" variant="gold" onClick={onDone}>
					I’ve saved them
				</Button>
			</div>
		</div>
	);
}
