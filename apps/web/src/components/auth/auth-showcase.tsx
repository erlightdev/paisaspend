import { NumberTicker } from "@paisaspend/ui/components/motion/number-ticker";
import { ProgressBar } from "@paisaspend/ui/components/progress-bar";
import { cn } from "@paisaspend/ui/lib/utils";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { FloatingCoin } from "../home/wrap";

const spends = [
	{ icon: "🛒", name: "Trader Joe’s", amount: 64, kind: "Need" },
	{ icon: "☕", name: "Blue Bottle", amount: 7, kind: "Want" },
	{ icon: "🚌", name: "Metro Transit", amount: 12, kind: "Need" },
	{ icon: "🎬", name: "Cinema", amount: 18, kind: "Want" },
	{ icon: "🥐", name: "Bakery", amount: 9, kind: "Want" },
] as const;

const START_LEFT = 1840;
const BUDGET = 2700;
const CYCLE_MS = 2800;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/**
 * Brand panel for the auth pages: a big tilted pig, bobbing coins and a live
 * "spend card" that auto-sorts a new payment every few seconds while the
 * safe-to-spend total rolls down. Static when reduced motion is requested.
 */
export function AuthShowcase({ className }: { className?: string }) {
	const reduce = useReducedMotion();
	const [step, setStep] = useState(0);

	useEffect(() => {
		if (reduce) return;
		const id = setInterval(() => setStep((s) => s + 1), CYCLE_MS);
		return () => clearInterval(id);
	}, [reduce]);

	const spend = spends[step % spends.length];
	const spent = Array.from(
		{ length: step },
		(_, i) => spends[i % spends.length].amount,
	).reduce((a, b) => a + b, 0);
	// Loop back to the starting balance before the number gets silly.
	const left = Math.max(1200, START_LEFT - (spent % 600));

	return (
		<aside
			aria-label="PaisaSpend preview"
			data-slot="auth-showcase"
			className={cn(
				"tone-bright rounded-panel bg-lime relative isolate overflow-hidden",
				className,
			)}
		>
			{/* Decorative layers */}
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 -z-10"
			>
				<div className="bg-lime-light/70 absolute -top-24 -right-24 size-[420px] rounded-full blur-3xl" />
				<div className="bg-pink/50 absolute -bottom-32 -left-20 size-[380px] rounded-full blur-3xl" />
				<img
					src="/brand/paisaspend-pig.svg"
					alt=""
					width={560}
					height={560}
					className="motion-safe:animate-wobble absolute -right-[22%] -bottom-[34%] w-[72%] max-w-[600px] rotate-[-8deg] opacity-20"
				/>
				<FloatingCoin className="top-[14%] left-[12%]" />
				<FloatingCoin
					className="top-[22%] right-[16%] size-11 text-lg"
					style={{ animationDelay: "-1.2s" }}
				/>
				<FloatingCoin
					className="bottom-[18%] left-[18%] size-10 text-base"
					style={{ animationDelay: "-2.1s" }}
				/>
			</div>

			{/* Purely illustrative preview: hidden from assistive tech so the rolling digits are not read out. */}
			<div
				aria-hidden="true"
				className="flex h-full flex-col items-center justify-center gap-8 px-10 py-16"
			>
				<div className="rounded-card border-ink/10 shadow-float w-full max-w-[460px] border bg-white p-5">
					<div className="flex items-baseline justify-between gap-3">
						<span className="font-heading text-ink-muted text-xs font-bold tracking-[0.06em] uppercase">
							Safe to spend
						</span>
						<span className="font-heading text-ink-muted text-sm font-bold">
							This week
						</span>
					</div>
					<div className="text-ink mt-1 mb-3 flex items-baseline gap-2">
						<NumberTicker
							value={left}
							prefix="$"
							format={(n) => n.toLocaleString("en-US")}
							className="font-heading text-[40px] leading-none font-extrabold tabular-nums"
						/>
						<span className="font-heading text-xl font-bold">left</span>
					</div>
					<ProgressBar
						value={(left / BUDGET) * 100}
						label="Weekly budget remaining"
						className="h-4"
					/>

					<div className="border-ink/10 bg-cream mt-4 h-[68px] overflow-hidden rounded-2xl border">
						<AnimatePresence mode="popLayout" initial={false}>
							<motion.div
								key={step}
								initial={{ opacity: 0, y: 16, filter: "blur(4px)" }}
								animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
								exit={{ opacity: 0, y: -16, filter: "blur(4px)" }}
								transition={{ duration: 0.32, ease: EASE_OUT }}
								className="flex h-full items-center gap-3 px-4"
							>
								<span aria-hidden="true" className="text-2xl">
									{spend.icon}
								</span>
								<div className="min-w-0 flex-1">
									<div className="text-ink truncate font-bold">
										{spend.name}
									</div>
									<div className="text-ink-muted text-[13px]">
										Sorted automatically
									</div>
								</div>
								<span
									className={cn(
										"rounded-pill font-heading text-ink px-3 py-1 text-[13px] font-bold",
										spend.kind === "Need" ? "bg-lime" : "bg-pink",
									)}
								>
									{spend.kind}
								</span>
								<span className="font-heading text-ink text-lg font-extrabold tabular-nums">
									−${spend.amount}
								</span>
							</motion.div>
						</AnimatePresence>
					</div>
				</div>

				<div className="max-w-[400px] text-center">
					<p className="font-heading text-ink text-[28px] leading-tight font-extrabold">
						Every cent, counted &amp; happy.
					</p>
					<p className="text-ink-muted mt-2 text-[16px]">
						Tap to categorise, watch your piggy fill up, keep your streak alive.
					</p>
				</div>
			</div>
		</aside>
	);
}
