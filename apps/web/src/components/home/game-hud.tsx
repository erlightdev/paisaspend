import { Button } from "@paisaspend/ui/components/button";
import { Card } from "@paisaspend/ui/components/card";
import { Chip } from "@paisaspend/ui/components/chip";
import { ProgressBar } from "@paisaspend/ui/components/progress-bar";
import { useRef, useState } from "react";

import { FloatingCoin, Wrap } from "./wrap";

type FeedItem = { id: number; icon: string; label: string; amount: number };

const initialFeed: FeedItem[] = [
	{ id: 1, icon: "🛒", label: "Trader Joe’s", amount: 64 },
	{ id: 2, icon: "🚌", label: "Metro", amount: 12 },
	{ id: 3, icon: "🎬", label: "Cinema", amount: 18 },
];

const samples = [
	{ icon: "☕", label: "Blue Bottle", amount: 7 },
	{ icon: "🚕", label: "City Cab", amount: 22 },
	{ icon: "🥐", label: "Bakery", amount: 9 },
];

const orbit = "wide:absolute wide:w-68 p-5.5 gap-0";

function Phone() {
	const [feed, setFeed] = useState(initialFeed);
	const [left, setLeft] = useState(1842);
	const nextId = useRef(initialFeed.length + 1);
	const sampleIndex = useRef(0);

	function addSpend() {
		const sample = samples[sampleIndex.current % samples.length];
		sampleIndex.current += 1;
		setLeft((l) => Math.max(0, l - sample.amount));
		setFeed((f) => [{ ...sample, id: nextId.current++ }, ...f].slice(0, 3));
	}

	return (
		<section
			aria-label="Interactive PaisaSpend phone preview"
			className="bg-ink shadow-float wide:absolute wide:top-0 wide:left-1/2 wide:-translate-x-1/2 relative z-2 h-[540px] w-[320px] max-w-full rounded-[42px] p-2.75 dark:border dark:border-white/16 dark:bg-[#0e050a]"
		>
			<div className="tone-bright bg-lime-mist grid h-full grid-rows-[auto_auto_1fr_auto] gap-2.5 overflow-hidden rounded-[33px] px-3.75 py-4">
				<div
					className="font-heading flex justify-between text-sm font-bold"
					aria-hidden="true"
				>
					<span>9:41</span>
					<span>●●●</span>
				</div>
				<div className="bg-pink grid justify-items-center overflow-hidden rounded-[20px] pt-2 pb-0.5">
					<img
						src="/brand/paisaspend-pig.svg"
						alt=""
						width={128}
						height={128}
						className="motion-safe:animate-wobble w-32"
					/>
					<div className="text-amount pb-2 text-[26px]" aria-live="polite">
						${left.toLocaleString("en-US")} left
					</div>
				</div>
				<ul className="grid content-start gap-2">
					{feed.map((item, i) => (
						<li
							key={item.id}
							className={`border-border bg-card shadow-soft flex justify-between rounded-lg border px-3.5 py-2.5 text-sm tabular-nums ${
								i === 0 && item.id > initialFeed.length
									? "motion-safe:animate-pop"
									: ""
							}`}
						>
							<span>
								<span aria-hidden="true">{item.icon} </span>
								{item.label}
							</span>
							<b>−${item.amount}</b>
						</li>
					))}
				</ul>
				<Button variant="gold" className="w-full" onClick={addSpend}>
					+ Add spend
				</Button>
			</div>
		</section>
	);
}

export function GameHud() {
	return (
		<section
			id="game-hud"
			aria-labelledby="hud-title"
			className="border-border bg-lime text-ink dark:bg-background dark:text-foreground scroll-mt-4 border-b pb-16"
		>
			<div className="bg-surface-ink border-b border-white/12 text-white">
				<Wrap className="font-heading flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm font-bold">
					<div className="flex flex-wrap gap-2.5">
						<Chip badge="$">
							<span className="tabular-nums">$124,000</span> saved
						</Chip>
						<Chip badge="🔥">
							<span className="tabular-nums">12</span>-day streak
						</Chip>
					</div>
					<span className="opacity-85">paisaspend.com · early access open</span>
				</Wrap>
			</div>

			<Wrap>
				<div className="grid justify-items-center gap-3 pt-11 pb-7 text-center">
					<h2 id="hud-title" className="text-headline max-w-[960px]">
						Your wallet's
						<br />
						favourite game.
					</h2>
					<p className="text-lead max-w-[640px]">
						Spend smart, earn coins, keep the pig smiling.
					</p>
				</div>

				<div className="wide:block wide:min-h-[560px] relative mx-auto grid max-w-[1120px] justify-items-center gap-7">
					<Phone />
					<div className="wide:contents grid w-full gap-6 md:grid-cols-2">
						<Card tone="soft" className={`${orbit} wide:top-6 wide:left-4`}>
							<Chip badge="1">Auto-sort</Chip>
							<h3 className="mt-3 mb-1 text-[22px]">Swipe, done.</h3>
							<p className="text-[15px]">Categorise in one tap.</p>
						</Card>
						<Card tone="pink" className={`${orbit} wide:top-64 wide:left-10`}>
							<Chip badge="2">Goals</Chip>
							<h3 className="mt-3 mb-2 text-[22px]">Feed the pig</h3>
							<ProgressBar value={68} label="Piggy goal progress" />
						</Card>
						<Card tone="gold" className={`${orbit} wide:top-6 wide:right-4`}>
							<Chip badge="3">Streaks</Chip>
							<div className="text-amount mt-2 text-5xl leading-none">
								12<span aria-hidden="true">🔥</span>
							</div>
							<p className="text-[15px]">days under budget</p>
						</Card>
						<Card className={`${orbit} wide:top-64 wide:right-10`}>
							<Chip badge="4">Private</Chip>
							<h3 className="mt-3 mb-1 text-[22px]">No ads. Ever.</h3>
							<p className="text-[15px]">Your data stays on your side.</p>
						</Card>
					</div>
					<FloatingCoin className="max-wide:hidden top-[-10px] left-[28%] z-3" />
					<FloatingCoin
						className="max-wide:hidden top-[460px] right-[28%] z-3"
						style={{ animationDelay: "-1.4s" }}
					/>
					<FloatingCoin
						className="max-wide:hidden top-[470px] left-[25%] z-3 size-10.5 text-lg"
						style={{ animationDelay: "-2s" }}
					/>
				</div>
			</Wrap>
		</section>
	);
}
