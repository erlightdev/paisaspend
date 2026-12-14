import { cn } from "@paisaspend/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/*
 * Tones map to the brand surfaces from the prototype. Bright tones (lime,
 * pink, gold) add `tone-bright`, which pins text and nested chips to Plum Ink
 * in both themes. `ink` is the dark feature card.
 */
const cardVariants = cva(
	"group/card rounded-card text-card-foreground relative flex min-w-0 flex-col gap-(--card-spacing) border py-(--card-spacing) [--card-spacing:--spacing(7)] has-data-[slot=card-footer]:pb-0 data-[size=sm]:[--card-spacing:--spacing(4)] data-[size=sm]:has-data-[slot=card-footer]:pb-0 max-sm:[--card-spacing:--spacing(6)]",
	{
		variants: {
			tone: {
				default: "border-border bg-card shadow-soft",
				soft: "border-border bg-surface-soft shadow-soft",
				lime: "tone-bright border-ink/10 bg-lime shadow-soft",
				pink: "tone-bright border-ink/8 bg-pink shadow-soft",
				gold: "tone-bright border-ink/8 bg-gold shadow-soft",
				ink: "tone-ink bg-surface-ink border-transparent dark:border-white/14",
			},
		},
		defaultVariants: { tone: "default" },
	},
);

function Card({
	className,
	size = "default",
	tone,
	...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" } & VariantProps<
		typeof cardVariants
	>) {
	return (
		<div
			data-slot="card"
			data-size={size}
			data-tone={tone ?? "default"}
			className={cn(cardVariants({ tone }), className)}
			{...props}
		/>
	);
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-header"
			className={cn(
				"group/card-header @container/card-header grid auto-rows-min items-start gap-1.5 px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
				className,
			)}
			{...props}
		/>
	);
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-title"
			className={cn(
				"font-heading text-2xl font-extrabold tracking-[-0.02em] group-data-[size=sm]/card:text-lg",
				className,
			)}
			{...props}
		/>
	);
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-description"
			className={cn(
				"text-muted-foreground text-[15px] leading-relaxed",
				className,
			)}
			{...props}
		/>
	);
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-action"
			className={cn(
				"col-start-2 row-span-2 row-start-1 self-start justify-self-end",
				className,
			)}
			{...props}
		/>
	);
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-content"
			className={cn("min-w-0 px-(--card-spacing)", className)}
			{...props}
		/>
	);
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="card-footer"
			className={cn("flex items-center border-t p-(--card-spacing)", className)}
			{...props}
		/>
	);
}

export {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	cardVariants,
};
