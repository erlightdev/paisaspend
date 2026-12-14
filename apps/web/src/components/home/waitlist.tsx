import { Button } from "@paisaspend/ui/components/button";
import { Card } from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/input";
import { cn } from "@paisaspend/ui/lib/utils";
import { type FormEvent, useId, useState } from "react";

import { Wrap } from "./wrap";

type Status =
	| { kind: "idle" }
	| { kind: "error"; text: string }
	| { kind: "ok"; text: string };

export function Waitlist() {
	const inputId = useId();
	const statusId = useId();
	const [status, setStatus] = useState<Status>({ kind: "idle" });

	// No waitlist endpoint exists yet: this validates and confirms locally only.
	function onSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const input = e.currentTarget.elements.namedItem(
			"email",
		) as HTMLInputElement;
		const value = input.value.trim();
		if (!value || !input.checkValidity()) {
			setStatus({ kind: "error", text: "Please enter a valid email address." });
			input.focus();
			return;
		}
		setStatus({
			kind: "ok",
			text: `You’re on the list! We’ll send an invite to ${value} soon.`,
		});
		input.value = "";
	}

	return (
		<section
			id="waitlist"
			aria-labelledby="waitlist-title"
			className="scroll-mt-4 py-(--space-section)"
		>
			<Wrap>
				<Card
					tone="pink"
					className="rounded-panel wide:grid-cols-[1fr_auto] grid items-center gap-8 p-[clamp(28px,4vw,48px)]"
				>
					<div>
						<h2 id="waitlist-title" className="text-headline">
							Ready to meet
							<br />
							your piggy?
						</h2>
						<p className="text-lead mt-3">
							Join the early access list for iOS and Android.
						</p>
					</div>
					<form
						noValidate
						onSubmit={onSubmit}
						className="grid w-full max-w-[520px] items-center gap-3 md:grid-cols-[1fr_auto]"
					>
						<label htmlFor={inputId} className="sr-only">
							Email address
						</label>
						<Input
							id={inputId}
							name="email"
							type="email"
							autoComplete="email"
							placeholder="you@domain.com"
							required
							aria-describedby={statusId}
							aria-invalid={status.kind === "error" || undefined}
							onChange={() =>
								status.kind === "error" && setStatus({ kind: "idle" })
							}
						/>
						<Button type="submit" variant="gold">
							Get early access
						</Button>
						<p
							id={statusId}
							aria-live="polite"
							className={cn(
								"font-heading min-h-5.5 text-[15px] font-bold md:col-span-2",
								status.kind === "error" && "text-[#8e1420]",
								status.kind === "ok" && "text-lime-deep",
							)}
						>
							{status.kind !== "idle" && (
								<span
									key={status.text}
									className="motion-safe:animate-enter inline-block"
								>
									{status.text}
								</span>
							)}
						</p>
					</form>
				</Card>
			</Wrap>
		</section>
	);
}
