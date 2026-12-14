import { Card } from "@paisaspend/ui/components/card";
import { Chip } from "@paisaspend/ui/components/chip";
import { Coin } from "@paisaspend/ui/components/coin";
import { ProgressBar } from "@paisaspend/ui/components/progress-bar";

import { Wrap } from "./wrap";

export function Bento() {
	return (
		<section
			id="how-it-works"
			aria-labelledby="how-title"
			className="border-border bg-card scroll-mt-4 border-t py-(--space-section)"
		>
			<Wrap>
				<h2 id="how-title" className="text-headline mb-13 max-w-[760px]">
					Tiny taps. Big <span className="text-brand-text">clarity.</span>
				</h2>
				<div className="wide:grid-cols-12 grid gap-6 md:grid-cols-2">
					<Card
						tone="lime"
						className="wide:col-span-7 min-h-80 content-between justify-between gap-6 px-(--card-spacing) md:col-span-2"
					>
						<div className="flex flex-wrap items-start justify-between gap-4">
							<Chip badge="1">Auto-sort</Chip>
							<div className="grid gap-2.5">
								<Chip badge="🍜">
									Food <span className="tabular-nums">$184</span>
								</Chip>
								<Chip badge="🚌">
									Travel <span className="tabular-nums">$62</span>
								</Chip>
								<Chip badge="🎬">
									Fun <span className="tabular-nums">$98</span>
								</Chip>
							</div>
						</div>
						<div>
							<h3 className="text-title mb-2.5">Spends sort themselves</h3>
							<p className="max-w-[460px]">
								Swipe a payment into a bucket. The app learns your habits, and
								next time it just knows.
							</p>
						</div>
					</Card>

					<Card
						tone="pink"
						className="wide:col-span-5 min-h-85 justify-between gap-6 px-(--card-spacing)"
					>
						<Chip badge="2">Piggy goals</Chip>
						<div>
							<h3 className="text-title mb-4">Feed the pig</h3>
							<ProgressBar value={68} label="Lisbon trip savings progress" />
							<p className="mt-3">
								<b className="tabular-nums">$3,400</b> of{" "}
								<span className="tabular-nums">$5,000</span> · Lisbon trip{" "}
								<span aria-hidden="true">🏝️</span>
							</p>
						</div>
					</Card>

					<Card className="wide:col-span-4 min-h-70 gap-0 px-(--card-spacing)">
						<Chip badge="3">Streaks</Chip>
						<div className="text-amount mt-5 text-[84px] leading-none">
							12<span aria-hidden="true">🔥</span>
						</div>
						<p className="mt-2">days under budget</p>
					</Card>

					<Card
						tone="gold"
						className="wide:col-span-4 min-h-70 gap-0 px-(--card-spacing)"
					>
						<Chip badge="4">Rewards</Chip>
						<h3 className="mt-5 text-[32px]">Unlock badges as you save</h3>
						<div className="mt-5 flex gap-2.5" aria-hidden="true">
							<Coin>★</Coin>
							<Coin className="bg-pink">♥</Coin>
							<Coin className="bg-lime">✓</Coin>
						</div>
					</Card>

					<Card
						tone="ink"
						className="wide:col-span-4 min-h-70 gap-0 px-(--card-spacing) md:col-span-2"
					>
						<Chip badge="5">Private</Chip>
						<h3 className="mt-5 text-[32px]">Your data stays yours.</h3>
						<p className="mt-3 opacity-85">
							No ads. No selling. Works with cards &amp; banks worldwide.
						</p>
					</Card>
				</div>
			</Wrap>
		</section>
	);
}
