import { Link } from "@tanstack/react-router";

import Logo from "../logo";
import { Wrap } from "./wrap";

const links = [
	{ hash: "how-it-works", label: "How it works" },
	{ hash: "quest-path", label: "Quest path" },
	{ hash: "game-hud", label: "Live HUD" },
	{ hash: "waitlist", label: "Early access" },
] as const;

export function SiteFooter() {
	return (
		<footer className="tone-ink bg-surface-ink border-t border-black pt-12 pb-9 text-white">
			<Wrap>
				<div className="flex flex-wrap items-start justify-between gap-8 border-b border-white/14 pb-8">
					<div className="grid max-w-[340px] gap-3">
						<Logo variant="white" className="h-8.5" />
						<p className="text-[15px] leading-normal text-white/74">
							A calm, playful spend tracker for everyday cards, banks, and
							wallets.
						</p>
					</div>
					<nav
						aria-label="Footer"
						className="flex flex-wrap items-center gap-5"
					>
						{links.map(({ hash, label }) => (
							<Link
								key={hash}
								to="/"
								hash={hash}
								className="font-heading hover:text-lime py-1 text-[15px] font-bold text-white/88 no-underline transition-colors duration-140 ease-out"
							>
								{label}
							</Link>
						))}
					</nav>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-sm text-white/65">
					<span>
						© {new Date().getFullYear()} PaisaSpend. All rights reserved.
					</span>
					<span>
						Encrypted read-only sync · Zero ads · Your data stays yours
					</span>
				</div>
			</Wrap>
		</footer>
	);
}
