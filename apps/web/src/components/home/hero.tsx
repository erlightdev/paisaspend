import { Button, buttonVariants } from "@paisaspend/ui/components/button";
import { Eyebrow } from "@paisaspend/ui/components/eyebrow";
import { ProgressBar } from "@paisaspend/ui/components/progress-bar";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { FloatingCoin, Wrap } from "./wrap";

const transactions = [
	{
		name: "🛒 Trader Joe’s",
		amount: 64,
		meta: "Card · Today, 6:15 PM · Tap to sort",
	},
	{
		name: "☕ Blue Bottle",
		amount: 7,
		meta: "Wallet · Today, 3:40 PM · Tap to sort",
	},
	{
		name: "🚌 Metro Transit",
		amount: 12,
		meta: "Wallet · Today, 9:05 AM · Tap to sort",
	},
	{ name: "🎬 Cinema", amount: 18, meta: "Card · Yesterday · Tap to sort" },
];

// Staggered entrance for the hero copy. Short delays keep it from feeling slow.
const stagger = (i: number) => ({ animationDelay: `${i * 60}ms` });

function SpendSorter() {
	const [index, setIndex] = useState(0);
	const [streak, setStreak] = useState(12);
	const [percent, setPercent] = useState(68);
	const tx = transactions[index];

	function sort(kind: "need" | "want") {
		setIndex((i) => (i + 1) % transactions.length);
		setStreak((s) => s + 1);
		setPercent((p) => Math.min(96, p + (kind === "need" ? 4 : 2)));
	}

	return (
		<section
			aria-label="Interactive spend sorter preview"
			className="motion-safe:animate-enter relative w-full max-w-[460px] justify-self-center lg:justify-self-end"
			style={stagger(2)}
		>
			<FloatingCoin className="-top-4.5 -left-4 z-2 max-md:hidden" />
			<FloatingCoin
				className="right-3.5 -bottom-5.5 z-2 size-12 text-xl max-md:hidden"
				style={{ animationDelay: "-1.4s" }}
			/>
			<div className="rounded-card border-border bg-card shadow-lift relative z-1 grid gap-3 border p-4">
				<div className="tone-bright bg-pink grid items-center gap-3.5 rounded-[18px] px-4 py-3.5 max-md:justify-items-center max-md:text-center md:grid-cols-[auto_1fr]">
					<img
						src="/brand/paisaspend-pig.svg"
						alt=""
						width={80}
						height={80}
						className="motion-safe:animate-wobble w-20"
					/>
					<div className="w-full">
						<div className="flex items-baseline justify-between gap-2">
							<span className="font-heading text-muted-foreground text-xs font-bold tracking-[0.06em] uppercase">
								Safe to spend
							</span>
							<span className="text-amount text-sm">
								{streak}-day streak <span aria-hidden="true">🔥</span>
							</span>
						</div>
						<div className="text-amount mt-0.5 mb-2 text-[32px] leading-tight">
							$1,840 left
						</div>
						<ProgressBar
							value={percent}
							label="Weekly budget remaining"
							className="h-4"
						/>
					</div>
				</div>

				<div className="border-border bg-background grid gap-2.5 rounded-2xl border px-4 py-3.5">
					{/* Keyed on the transaction so each new one plays a short enter animation. */}
					<div key={index} className="motion-safe:animate-enter grid gap-1">
						<div className="flex items-baseline justify-between gap-3">
							<strong className="text-[19px]">{tx.name}</strong>
							<span className="text-amount text-[22px]">−${tx.amount}</span>
						</div>
						<div className="text-muted-foreground text-[13px]">{tx.meta}</div>
					</div>
					<div className="grid grid-cols-2 gap-2.5">
						<Button variant="lime" size="sm" onClick={() => sort("need")}>
							Need
						</Button>
						<Button variant="pink" size="sm" onClick={() => sort("want")}>
							Want
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}

export function Hero() {
	return (
		<div className="bg-background">
			<Wrap className="grid items-center gap-[clamp(28px,4vw,56px)] pt-8 pb-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,460px)] lg:pt-[clamp(24px,3vw,40px)] lg:pb-[clamp(36px,4.5vw,56px)]">
				<section
					className="grid justify-items-start gap-4"
					aria-labelledby="hero-title"
				>
					<Eyebrow className="motion-safe:animate-enter" style={stagger(0)}>
						<span aria-hidden="true">🪙</span> Spending, but make it fun
					</Eyebrow>
					<h1
						id="hero-title"
						className="text-display motion-safe:animate-enter"
						style={stagger(1)}
					>
						Every cent,
						<br />
						counted &amp;{" "}
						<span className="tone-bright bg-pink inline-block rounded-[0.18em] px-[0.14em]">
							happy.
						</span>
					</h1>
					<p
						className="text-lead motion-safe:animate-enter max-w-[560px]"
						style={stagger(2)}
					>
						Track what you spend, tap to categorise, and watch your piggy fill
						up. A personal finance app for cards, banks, and wallets worldwide.
					</p>
					<div
						className="motion-safe:animate-enter flex flex-wrap gap-3.5"
						style={stagger(3)}
					>
						<Link
							to="/"
							hash="waitlist"
							className={buttonVariants({ variant: "gold" })}
						>
							Join the waitlist <span aria-hidden="true">→</span>
						</Link>
						<Link
							to="/"
							hash="how-it-works"
							className={buttonVariants({ variant: "outline" })}
						>
							See how it works
						</Link>
					</div>
					<ul
						className="text-muted-foreground motion-safe:animate-enter flex flex-wrap gap-4 text-sm font-semibold"
						style={stagger(4)}
					>
						<li>✓ Read-only bank sync</li>
						<li>✓ 140+ currencies</li>
						<li>✓ Zero ads</li>
					</ul>
				</section>
				<SpendSorter />
			</Wrap>
		</div>
	);
}
