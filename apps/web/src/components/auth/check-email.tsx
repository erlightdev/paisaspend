import { Button } from "@paisaspend/ui/components/button";
import { MailCheck } from "lucide-react";
import { useState } from "react";

import { useCooldown } from "./use-cooldown";

export const RESEND_COOLDOWN_SECONDS = 30;

/**
 * "We sent you something" panel: a short hint, a resend button that waits
 * between sends, and a way back to change the address.
 */
export function CheckEmail({
	hint,
	resendLabel,
	onResend,
	onChangeEmail,
	showIcon = true,
}: {
	hint: string;
	resendLabel: string;
	/** Resolves true when the resend went out. */
	onResend: () => Promise<boolean>;
	onChangeEmail: () => void;
	showIcon?: boolean;
}) {
	const cooldown = useCooldown(RESEND_COOLDOWN_SECONDS);
	const [sending, setSending] = useState(false);

	return (
		<div className="grid gap-5 text-center">
			{showIcon ? (
				<MailCheck
					className="text-brand-text mx-auto size-10"
					aria-hidden="true"
				/>
			) : null}
			<p className="text-muted-foreground text-[15px] leading-relaxed">
				{hint}
			</p>
			<div className="grid gap-2">
				<Button
					type="button"
					variant="outline"
					className="w-full"
					disabled={!cooldown.ready || sending}
					onClick={async () => {
						setSending(true);
						const ok = await onResend();
						setSending(false);
						if (ok) cooldown.start(RESEND_COOLDOWN_SECONDS);
					}}
				>
					{sending
						? "Sending…"
						: cooldown.ready
							? resendLabel
							: `${resendLabel} in ${cooldown.secondsLeft}s`}
				</Button>
				<Button
					type="button"
					variant="ghost"
					className="w-full"
					onClick={onChangeEmail}
				>
					Use a different email
				</Button>
			</div>
		</div>
	);
}
