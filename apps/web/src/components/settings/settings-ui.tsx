import { cn } from "@paisaspend/ui/lib/utils";
import { Crown, Globe, Headset } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Bento building blocks shared by every Settings page: soft elevated cards
 * with large radii, tinted icon tiles, chunky recessed inputs and tactile
 * buttons with a pressable "lip". Colours come from the brand tokens.
 */

/* ------------------------------------------------------------------------- */
/* Class recipes                                                             */
/* ------------------------------------------------------------------------- */

export const BENTO =
	"rounded-2xl bg-card ring-1 ring-ink/5 dark:ring-white/7 shadow-[0_2px_12px_-2px_rgb(42_20_32/0.05),0_1px_0_0_rgb(42_20_32/0.04)] dark:shadow-[0_4px_20px_-4px_rgb(0_0_0/0.45)]";

/** Blush card for destructive actions. */
export const BENTO_DANGER =
	"rounded-2xl bg-[#fff2f5] ring-1 ring-pink-deep/30 dark:bg-[#2a131c] dark:ring-destructive/25";

/** Recessed well inside a bento card (rows, list items). */
export const WELL = "rounded-xl bg-muted/70";

/** Pressable buttons with a bottom lip; pass to `Button className`. */
export const TACTILE = {
	base: "rounded-lg border-0 font-sans font-semibold text-sm outline-none transition-[transform,box-shadow,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:translate-y-0.5 active:shadow-none motion-safe:active:scale-100",
	lime: "bg-lime text-ink hover:bg-lime-hover shadow-[0_3px_0_0_var(--ps-lime-deep)]",
	plum: "bg-ink text-white hover:bg-ink-hover shadow-[0_3px_0_0_var(--ps-ink-night)] dark:bg-lime dark:text-ink dark:hover:bg-lime-hover dark:shadow-[0_3px_0_0_var(--ps-lime-deep)]",
	soft: "bg-muted text-foreground hover:bg-accent shadow-[0_2px_0_0_rgb(42_20_32/0.08)] dark:shadow-[0_2px_0_0_rgb(0_0_0/0.4)]",
	danger:
		"bg-[#ff4d6d] text-white hover:bg-[#f0385b] shadow-[0_3px_0_0_#b81d3b]",
} as const;

export function tactile(kind: Exclude<keyof typeof TACTILE, "base">) {
	return cn(TACTILE.base, TACTILE[kind]);
}

/** Field label above every input: quiet, sentence case. */
export const FIELD_LABEL = "text-[13px] font-medium text-muted-foreground";

/** `classNames` for the beUI Input: a chunky recessed field. */
export const TACTILE_INPUT = {
	label: cn(FIELD_LABEL, "px-0"),
	field:
		"h-10 rounded-lg border-2 border-transparent bg-muted transition-[background-color,border-color,box-shadow] data-[state=focused]:border-lime data-[state=focused]:bg-card data-[state=focused]:ring-3 data-[state=focused]:ring-lime/15",
	input: "text-sm font-medium",
};

/** Same look for plain inputs and select triggers. */
export const TACTILE_FIELD =
	"h-10 rounded-lg border-2 border-transparent bg-muted px-3 text-sm font-medium outline-none transition-[background-color,border-color,box-shadow] focus-visible:border-lime focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-lime/15";

/* ------------------------------------------------------------------------- */
/* Icon tiles                                                                */
/* ------------------------------------------------------------------------- */

export type Tint = "lime" | "pink" | "gold" | "violet" | "orange" | "sky";

export const TINTS: Record<Tint, string> = {
	lime: "bg-lime-mist text-lime-deep dark:bg-lime/15 dark:text-lime",
	pink: "bg-[#ffe4ec] text-[#b82555] dark:bg-pink-deep/15 dark:text-pink",
	gold: "bg-[#fff3cc] text-[#9a6700] dark:bg-gold/15 dark:text-gold",
	violet:
		"bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300",
	orange:
		"bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
	sky: "bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
};

export function IconTile({
	tint = "lime",
	size = "md",
	children,
	className,
}: {
	tint?: Tint;
	size?: "sm" | "md" | "lg";
	children: ReactNode;
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"grid shrink-0 place-items-center",
				size === "sm" && "size-7 rounded-lg [&_svg]:size-3.5",
				size === "md" && "size-8 rounded-lg [&_svg]:size-4",
				size === "lg" && "size-10 rounded-xl [&_svg]:size-5",
				TINTS[tint],
				className,
			)}
		>
			{children}
		</span>
	);
}

/** Back-compat alias: a neutral tile used in rows (devices). */
export function SettingsIconTile({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"bg-card text-foreground grid size-8 shrink-0 place-items-center rounded-lg shadow-xs [&_svg]:size-4",
				className,
			)}
		>
			{children}
		</span>
	);
}

/* ------------------------------------------------------------------------- */
/* Page scaffolding                                                          */
/* ------------------------------------------------------------------------- */

export function SettingsPageHeader({
	title,
	description,
	aside,
}: {
	title: ReactNode;
	description?: ReactNode;
	aside?: ReactNode;
}) {
	return (
		<header className="mb-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
			<div className="grid min-w-0 gap-1">
				{/* The Settings layout owns the page's <h1>. */}
				<h2 className="font-heading text-xl font-extrabold tracking-tight text-balance">
					{title}
				</h2>
				{description ? (
					<p className="text-muted-foreground text-sm text-pretty">
						{description}
					</p>
				) : null}
			</div>
			{aside ? (
				<div className="flex shrink-0 flex-wrap items-center gap-1.5">
					{aside}
				</div>
			) : null}
		</header>
	);
}

export function SettingsPage({
	children,
	className,
	wide = false,
}: {
	children: ReactNode;
	className?: string;
	/** Use the full content width (grids, tables, matrices). */
	wide?: boolean;
}) {
	return (
		<div
			className={cn(
				"grid min-w-0 content-start gap-3",
				wide ? "max-w-5xl" : "max-w-4xl",
				className,
			)}
		>
			{children}
		</div>
	);
}

/**
 * A bento card with an optional heading row (tinted icon, title,
 * description, right-side actions) and an optional footer.
 */
export function SettingsSection({
	title,
	description,
	icon,
	tint = "lime",
	aside,
	footer,
	tone = "default",
	children,
	className,
	bodyClassName,
}: {
	title?: ReactNode;
	description?: ReactNode;
	icon?: ReactNode;
	tint?: Tint;
	aside?: ReactNode;
	footer?: ReactNode;
	tone?: "default" | "danger";
	children?: ReactNode;
	className?: string;
	bodyClassName?: string;
}) {
	const danger = tone === "danger";
	return (
		<section
			className={cn(
				danger ? BENTO_DANGER : BENTO,
				"grid min-w-0 content-start gap-4 p-5",
				className,
			)}
		>
			{title || description || aside ? (
				<div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
					<div className="flex min-w-0 items-center gap-2.5">
						{icon ? (
							<IconTile
								tint={danger ? "pink" : tint}
								className={cn(
									danger &&
										"dark:bg-destructive/20 bg-[#ffe0e8] text-[#d62849]",
								)}
							>
								{icon}
							</IconTile>
						) : null}
						<div className="grid min-w-0 gap-0.5">
							{title ? (
								<h3
									className={cn(
										"font-heading text-[15px] font-bold",
										danger && "dark:text-pink text-[#b81d3b]",
									)}
								>
									{title}
								</h3>
							) : null}
							{description ? (
								<p className="text-muted-foreground text-xs text-pretty">
									{description}
								</p>
							) : null}
						</div>
					</div>
					{aside ? (
						<div className="flex shrink-0 flex-wrap items-center gap-2">
							{aside}
						</div>
					) : null}
				</div>
			) : null}
			{children ? (
				<div className={cn("min-w-0", bodyClassName)}>{children}</div>
			) : null}
			{footer ? <SettingsFooter>{footer}</SettingsFooter> : null}
		</section>
	);
}

/** Ruled action row at the bottom of a bento card. */
export function SettingsFooter({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"border-border/60 flex flex-col justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center",
				className,
			)}
		>
			{children}
		</div>
	);
}

/** Lime badge naming the viewer's organization role. */
export function RolePill({
	label,
	tone = "org",
}: {
	label: string;
	/** org: organization role. platform: platform role. support: support session. */
	tone?: "org" | "platform" | "support";
}) {
	const Icon =
		tone === "platform" ? Globe : tone === "support" ? Headset : Crown;
	return (
		<span
			className={cn(
				"inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold capitalize ring-1",
				tone === "org" &&
					"bg-lime-mist text-lime-deep ring-lime/40 dark:bg-lime/15 dark:text-lime",
				tone === "platform" &&
					"bg-gold/20 ring-gold/50 dark:text-gold text-[#8a5a00]",
				tone === "support" &&
					"bg-pink/25 ring-pink/50 dark:text-pink text-[#b81d3b]",
			)}
		>
			<Icon className="size-3.5" aria-hidden="true" />
			{label}
		</span>
	);
}

/** Small rounded status chip (Verified, Active, This device). */
export function Chip({
	tone = "lime",
	children,
	className,
}: {
	tone?: "lime" | "pink" | "muted";
	children: ReactNode;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
				tone === "lime" &&
					"bg-lime-mist text-lime-deep dark:bg-lime/20 dark:text-lime",
				tone === "pink" &&
					"bg-pink/35 text-ink dark:bg-pink-deep/20 dark:text-pink",
				tone === "muted" && "bg-muted text-muted-foreground",
				className,
			)}
		>
			{children}
		</span>
	);
}
