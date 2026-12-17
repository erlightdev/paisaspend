import { buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import {
	OTPInput,
	type OTPStatus,
} from "@paisaspend/ui/components/motion/otp-input";
import { ArrowRight } from "lucide-react";
import { useRef, useState } from "react";

import { authErrorMessage } from "@/lib/auth-errors";

import { useSubmitState } from "./use-submit-state";

export const CODE_LENGTH = 6;

type AuthError = Parameters<typeof authErrorMessage>[0];

function codeErrorMessage(error: AuthError): string {
	switch (error.code) {
		case "INVALID_OTP":
			return "That code isn’t right. Try again.";
		case "OTP_EXPIRED":
			return "That code has expired. Send a new one.";
		case "TOO_MANY_ATTEMPTS":
			return "Too many tries. Send a new code.";
		case "INVALID_CODE":
			return "That code isn’t right. Check your app and try again.";
		case "ACCOUNT_TEMPORARILY_LOCKED":
			return "Too many wrong codes. Wait a few minutes and try again.";
		case "INVALID_TWO_FACTOR_COOKIE":
			return "This login timed out. Go back and log in again.";
		default:
			return authErrorMessage(error);
	}
}

/**
 * Six-digit code entry shared by email log-in and email verification. Submits
 * as soon as the last digit lands (typed, pasted or autofilled).
 */
export function CodeForm({
	label,
	submitLabel,
	successText,
	onVerify,
	onVerified,
}: {
	label: string;
	submitLabel: string;
	successText: string;
	/** Resolves with the error, or null when the code was accepted. */
	onVerify: (code: string) => Promise<AuthError | null>;
	onVerified: () => void;
}) {
	const submit = useSubmitState();
	const [code, setCode] = useState("");
	const [status, setStatus] = useState<OTPStatus>("idle");
	const [message, setMessage] = useState("");
	const verifying = useRef(false);

	async function verify(otp: string) {
		if (verifying.current) return;
		verifying.current = true;
		submit.start();
		const error = await onVerify(otp);
		verifying.current = false;
		if (!error) {
			submit.succeed();
			setStatus("success");
			onVerified();
			return;
		}
		submit.fail();
		setStatus("error");
		setMessage(codeErrorMessage(error));
		// Let the shake play, then clear the slots for the next try.
		setTimeout(() => setCode(""), 600);
	}

	return (
		<form
			noValidate
			onSubmit={(e) => {
				e.preventDefault();
				if (code.length === CODE_LENGTH) {
					verify(code);
				} else {
					setStatus("error");
					setMessage(`Enter all ${CODE_LENGTH} digits.`);
				}
			}}
			className="grid justify-items-center gap-4"
		>
			<OTPInput
				length={CODE_LENGTH}
				value={code}
				status={status}
				errorMessage={message}
				successMessage="Code accepted."
				aria-label={label}
				autoFocus
				disabled={submit.state === "loading"}
				className="max-w-full"
				onChange={(next) => {
					setCode(next);
					if (status !== "idle") setStatus("idle");
				}}
				onComplete={verify}
			/>
			<StatefulButton
				type="submit"
				state={submit.state}
				loadingText="Checking"
				successText={successText}
				icon={<ArrowRight className="size-4" />}
				className={buttonVariants({
					variant: "gold",
					className: "w-full short:min-h-11",
				})}
			>
				{submitLabel}
			</StatefulButton>
		</form>
	);
}
