import { buttonVariants } from "@paisaspend/ui/components/button";
import { Card } from "@paisaspend/ui/components/card";
import { Chip } from "@paisaspend/ui/components/chip";
import { Coin } from "@paisaspend/ui/components/coin";
import { Eyebrow } from "@paisaspend/ui/components/eyebrow";
import { ProgressBar } from "@paisaspend/ui/components/progress-bar";
import { cn } from "@paisaspend/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type * as React from "react";

import { Wrap } from "./wrap";

const stepCoin = "size-14 text-2xl md:size-22 md:text-[38px]";
const questTitle = "mt-4 mb-2.5 text-[clamp(1.65rem,1.2rem+1.4vw,2.4rem)]";

function Quest({
	coin,
	id,
	children,
}: {
	coin: React.ReactNode;
	id?: string;
	children: React.ReactNode;
}) {
	return (
		<article
			id={id}
			className="relative grid scroll-mt-6 grid-cols-[56px_1fr] gap-4 md:grid-cols-[88px_1fr] md:gap-6"
		>
			{coin}
			{children}
		</article>
	);
}

export function QuestPath() {
	return (
		<section
			id="quest-path"
			aria-labelledby="quest-title"
			className="border-border bg-surface-soft scroll-mt-4 border-y py-(--space-section)"
		>
			<Wrap className="grid items-start gap-10 lg:grid-cols-[5fr_7fr] lg:gap-[clamp(32px,5vw,56px)]">
				<aside className="grid justify-items-start gap-6 lg:sticky lg:top-7">
					<Eyebrow>
						<span aria-hidden="true">⭐</span> Level 1 · Begin
					</Eyebrow>
					<h2 id="quest-title" className="text-headline">
						Money,
						<br />
						levelled&nbsp;up.
					</h2>
					<p className="text-lead max-w-[560px]">
						Four quick quests turn messy spending into a habit you'll brag
						about. Start at level one. Pig included.
					</p>
					<Link
						to="/"
						hash="waitlist"
						className={buttonVariants({ variant: "gold" })}
					>
						Join the waitlist
					</Link>
					<Card className="w-full flex-row items-center gap-4.5 px-6 py-5">
						<img
							src="/brand/paisaspend-icon.svg"
							alt=""
							width={80}
							height={80}
							className="w-20"
						/>
						<div className="flex-1">
							<div className="font-heading flex justify-between gap-2 text-sm font-bold">
								<span>YOUR PIG</span>
								<span className="tabular-nums">LV 3 · 240 XP</span>
							</div>
							<ProgressBar
								value={55}
								label="Piggy level progress"
								className="mt-2"
							/>
						</div>
					</Card>
				</aside>

				<div className="relative grid gap-8">
					<div
						aria-hidden="true"
						className="border-ink/20 pointer-events-none absolute top-10 bottom-10 left-7 border-l-4 border-dashed md:left-11 md:border-l-2 dark:border-white/22"
					/>
					<Quest id="quest-1" coin={<Coin className={stepCoin}>1</Coin>}>
						<Card className="gap-0 px-(--card-spacing)">
							<Chip badge="🔗">Connect</Chip>
							<h3 className={questTitle}>Link your accounts</h3>
							<p className="max-w-[560px]">
								Banks, cards, and wallets. Read-only and encrypted. Takes about
								as long as making a coffee.
							</p>
							<div className="mt-5 flex flex-wrap gap-2.5">
								<Chip badge="🏦">Bank</Chip>
								<Chip badge="💳">Cards</Chip>
								<Chip badge="📱">Wallets</Chip>
							</div>
						</Card>
					</Quest>

					<Quest coin={<Coin className={cn(stepCoin, "bg-pink")}>2</Coin>}>
						<Card tone="pink" className="gap-0 px-(--card-spacing)">
							<Chip badge="👆">Sort</Chip>
							<h3 className={questTitle}>Swipe to categorise</h3>
							<p className="max-w-[560px]">
								Left for needs, right for wants. Two weeks in, it does it for
								you.
							</p>
							<div className="mt-5 flex flex-wrap gap-3.5">
								<div className="border-border bg-card shadow-soft rounded-lg border px-4.5 py-3 tabular-nums">
									<b>Trader Joe’s</b> −$64
								</div>
								<div className="border-border bg-card shadow-soft rounded-lg border px-4.5 py-3 tabular-nums">
									<b>Metro</b> −$12
								</div>
							</div>
						</Card>
					</Quest>

					<Quest coin={<Coin className={cn(stepCoin, "bg-lime")}>3</Coin>}>
						<Card tone="lime" className="gap-0 px-(--card-spacing)">
							<Chip badge="🎯">Goal</Chip>
							<h3 className={questTitle}>Set a piggy goal</h3>
							<p className="mb-5 max-w-[560px]">
								Pick a dream, set a number. Every saved dollar fills the bar.
							</p>
							<ProgressBar
								value={68}
								label="Lisbon trip savings progress"
								fillClassName="bg-gold"
							/>
							<p className="mt-2.5">
								<b className="tabular-nums">$3,400</b> /{" "}
								<span className="tabular-nums">$5,000</span> · Lisbon trip
							</p>
						</Card>
					</Quest>

					<Quest
						coin={
							<Coin
								className={cn(
									stepCoin,
									"bg-ink dark:bg-cream dark:text-ink text-white",
								)}
							>
								★
							</Coin>
						}
					>
						<Card tone="ink" className="gap-0 px-(--card-spacing)">
							<h3 className={cn(questTitle, "mt-0")}>
								Boss level: a calm month
							</h3>
							<p className="max-w-[560px] opacity-85">
								Finish a month under budget and unlock your first golden badge.
							</p>
							<Link
								to="/"
								hash="quest-1"
								className={buttonVariants({
									variant: "gold",
									className: "mt-5.5 w-fit",
								})}
							>
								Start quest 1 <span aria-hidden="true">→</span>
							</Link>
						</Card>
					</Quest>
				</div>
			</Wrap>
		</section>
	);
}
