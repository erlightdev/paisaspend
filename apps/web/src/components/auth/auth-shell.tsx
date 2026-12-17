import { buttonVariants } from "@paisaspend/ui/components/button";
import { TextReveal } from "@paisaspend/ui/components/motion/text-reveal";
import { Link } from "@tanstack/react-router";
import { House } from "lucide-react";
import type { ReactNode } from "react";

import Logo from "../logo";
import ThemeToggle from "../theme-toggle";
import { AuthShowcase } from "./auth-showcase";
import { AuthDivider, GoogleButton } from "./google-button";

/**
 * Two-column auth layout: the form on the left, a brand panel on the right.
 * No site header or footer. The panel drops away below the lg breakpoint.
 */
export function AuthShell({
	title,
	subtitle,
	children,
	footer,
	showSocialAuth = true,
	headerActions,
	showLegalNote = true,
}: {
	title: string;
	subtitle: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	showSocialAuth?: boolean;
	headerActions?: ReactNode;
	/** Hide the footnote when the form has its own consent checkbox. */
	showLegalNote?: boolean;
}) {
	return (
		<div className="bg-background grid min-h-svh p-3 lg:h-svh lg:grid-cols-2 lg:gap-3">
			<section className="relative flex flex-col px-5 py-[clamp(12px,2.6vh,24px)] sm:px-10 lg:min-h-0 lg:overflow-y-auto">
				<div className="flex items-center justify-between">
					<Link
						to="/"
						aria-label="PaisaSpend home"
						className="inline-flex rounded-sm"
					>
						<Logo />
					</Link>
					<div className="flex items-center gap-2">
						{headerActions ?? (
							<Link
								to="/"
								aria-label="Back to home"
								className={buttonVariants({ variant: "outline", size: "icon" })}
							>
								<House className="size-4.5" />
							</Link>
						)}
						<ThemeToggle />
					</div>
				</div>

				<div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-[clamp(12px,3vh,40px)]">
					{/* Keyed on the title so the heading replays when switching between log in and sign up. */}
					<TextReveal
						key={title}
						as="h1"
						text={title}
						stagger={0.04}
						blur={6}
						className="font-heading text-center text-[clamp(2rem,1.1rem+2.4vh,2.75rem)] leading-[1.05] font-extrabold tracking-[-0.02em]"
					/>
					<p className="text-muted-foreground motion-safe:animate-enter short:text-[15px] mt-2 text-center text-base [animation-delay:120ms]">
						{subtitle}
					</p>
					<div className="motion-safe:animate-enter mt-[clamp(16px,3.2vh,32px)] [animation-delay:180ms]">
						{showSocialAuth ? (
							<>
								<GoogleButton />
								<AuthDivider />
							</>
						) : null}
						{children}
					</div>
					{footer ? (
						<div className="text-muted-foreground mt-[clamp(10px,2.2vh,24px)] text-center text-[15px]">
							{footer}
						</div>
					) : null}
				</div>

				{showLegalNote ? (
					<p className="text-muted-foreground text-center text-[13px]">
						By continuing, you agree to our{" "}
						<Link
							to="/legal/$slug"
							params={{ slug: "terms-of-service" }}
							className="underline underline-offset-4"
						>
							Terms
						</Link>{" "}
						and{" "}
						<Link
							to="/legal/$slug"
							params={{ slug: "privacy-policy" }}
							className="underline underline-offset-4"
						>
							Privacy Policy
						</Link>
						.
					</p>
				) : null}
			</section>

			<AuthShowcase className="max-lg:hidden lg:order-first" />
		</div>
	);
}

/** Text link styled for the auth footer ("Don't have an account? Sign up"). */
export function AuthSwitchLink({
	to,
	children,
}: {
	to: "/login" | "/sign-up" | "/forgot-password" | "/email-login";
	children: ReactNode;
}) {
	return (
		<Link
			to={to}
			className="font-heading text-brand-text rounded-sm font-bold underline-offset-4 hover:underline"
		>
			{children}
		</Link>
	);
}
