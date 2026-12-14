import { buttonVariants } from "@paisaspend/ui/components/button";
import { Link, useRouterState } from "@tanstack/react-router";

import Logo from "./logo";
import ThemeToggle from "./theme-toggle";
import UserMenu from "./user-menu";

const sectionLinks = [
	{ hash: "how-it-works", label: "How it works" },
	{ hash: "quest-path", label: "Quest path" },
	{ hash: "game-hud", label: "Live HUD" },
] as const;

const navLink =
	"inline-flex min-h-10 items-center rounded-md px-3.5 py-2 font-heading text-[15px] font-bold text-foreground no-underline transition-[transform,background-color] duration-140 ease-out hover:bg-accent motion-safe:active:scale-[0.97] max-md:px-2.5 max-md:text-sm";

function AnnouncementBar() {
	return (
		<section
			aria-label="Early access announcement"
			className="bg-surface-ink border-b border-white/12 text-sm text-white max-sm:text-[13px]"
		>
			<div className="mx-auto flex max-w-[1200px] items-center justify-center gap-2.5 px-[clamp(16px,3.5vw,40px)] py-1.75 text-center whitespace-nowrap">
				<span className="rounded-pill bg-lime font-heading text-ink px-2.5 py-0.75 text-[11px] font-extrabold tracking-[0.08em] uppercase max-sm:hidden">
					Early access
				</span>
				<span className="max-sm:hidden">
					Now on iOS and Android. The first 1,000 members get a golden pig
					badge.
				</span>
				<span className="sm:hidden">First 1,000 get a golden pig badge.</span>
				<Link
					to="/"
					hash="waitlist"
					className="font-heading text-gold focus-visible:outline-gold inline-flex items-center gap-1 rounded-sm font-bold no-underline hover:underline hover:underline-offset-3"
				>
					Join the waitlist <span aria-hidden="true">→</span>
				</Link>
			</div>
		</section>
	);
}

export default function Header() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const isHome = pathname === "/";
	const isApp = pathname.startsWith("/app");

	return (
		<>
			{isHome && <AnnouncementBar />}
			<header className="border-border bg-background border-b">
				<nav
					aria-label="Primary"
					className="mx-auto grid max-w-[1200px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-[clamp(20px,3.5vw,40px)] py-3 max-md:flex max-md:flex-wrap max-md:justify-between max-md:gap-2.5"
				>
					<Link
						to="/"
						aria-label="PaisaSpend home"
						className="inline-flex justify-self-start rounded-sm"
					>
						<Logo className="max-md:h-8.5" />
					</Link>
					{isApp ? (
						<div className="justify-self-center max-md:hidden" />
					) : (
						<div className="max-md:border-border flex flex-wrap items-center justify-center gap-1.5 justify-self-center max-md:order-3 max-md:w-full max-md:border-t max-md:pt-1">
							{sectionLinks.map(({ hash, label }) => (
								<Link key={hash} to="/" hash={hash} className={navLink}>
									{label}
								</Link>
							))}
						</div>
					)}
					<div className="flex items-center gap-2 justify-self-end">
						<ThemeToggle />
						<UserMenu />
						{isHome && (
							<Link
								to="/"
								hash="waitlist"
								className={buttonVariants({
									size: "sm",
									className: "max-sm:hidden",
								})}
							>
								Get the app
							</Link>
						)}
					</div>
				</nav>
			</header>
		</>
	);
}
