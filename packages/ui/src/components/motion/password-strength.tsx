// Source: beUI (beui.dev, MIT) — adapted from @beui/signup-form password strength meter.
"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { EASE_OUT, SPRING_LAYOUT } from "../../lib/ease";
import { cn } from "../../lib/utils";

export const MIN_PASSWORD_LENGTH = 8;

const STRENGTH_LABELS = [
	"Too short",
	"Weak",
	"Fair",
	"Good",
	"Strong",
] as const;

const STRENGTH_COLORS = [
	"bg-destructive",
	"bg-destructive",
	"bg-amber-500",
	"bg-amber-400",
	"bg-(--color-success)",
] as const;

const STRENGTH_TEXT_COLORS = [
	"text-destructive",
	"text-destructive",
	"text-amber-500",
	"text-amber-500 dark:text-amber-400",
	"text-(--color-success)",
] as const;

/**
 * Length-weighted password strength score (0-4), adapted from @beui/signup-form
 * following NIST SP 800-63B guidance.
 */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
	if (password.length < MIN_PASSWORD_LENGTH) return 0;

	let score = 1;
	if (password.length >= 12) score += 1;
	if (password.length >= 16) score += 1;

	const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
		pattern.test(password),
	).length;
	if (classes >= 3) score += 1;

	return Math.min(score, 4) as 0 | 1 | 2 | 3 | 4;
}

export function PasswordStrengthMeter({
	password,
	className,
}: {
	password: string;
	className?: string;
}) {
	const reduce = useReducedMotion();
	const strength = passwordStrength(password);
	const show = password.length > 0;
	const levelLabel = STRENGTH_LABELS[strength];

	const hint =
		strength === 0
			? `Use ${MIN_PASSWORD_LENGTH}+ characters`
			: strength < 4
				? "Mix upper, numbers & symbols or use 12+ chars"
				: "Ready to go";

	return (
		<AnimatePresence initial={false}>
			{show ? (
				<motion.div
					initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
					animate={{ opacity: 1, y: 0 }}
					exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
					transition={{ duration: 0.18, ease: EASE_OUT }}
					className={cn("flex flex-col gap-1.5 pb-1.5", className)}
				>
					<div className="flex gap-1.5" aria-hidden="true">
						{[0, 1, 2, 3].map((index) => (
							<span
								key={index}
								className="bg-muted-foreground/20 h-1 flex-1 overflow-hidden rounded-full"
							>
								<motion.span
									initial={false}
									animate={{ scaleX: index < strength ? 1 : 0 }}
									transition={reduce ? { duration: 0 } : SPRING_LAYOUT}
									className={cn(
										"block h-full w-full origin-left rounded-full",
										STRENGTH_COLORS[strength],
									)}
								/>
							</span>
						))}
					</div>
					<div
						aria-live="polite"
						className="flex items-center justify-between gap-2 text-xs"
					>
						<span className="text-muted-foreground">
							Strength:{" "}
							<span
								className={cn("font-medium", STRENGTH_TEXT_COLORS[strength])}
							>
								{levelLabel}
							</span>
						</span>
						<span className="text-muted-foreground truncate">{hint}</span>
					</div>
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
