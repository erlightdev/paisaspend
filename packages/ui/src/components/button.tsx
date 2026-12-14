import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "@paisaspend/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

/*
 * Press feedback: scale(0.97) on :active, 140ms custom ease-out.
 * Only transform and colours transition; never `transition: all`.
 * Hover styles are gated to fine pointers by Tailwind's `hover:` variant,
 * so touch devices never get a stuck hover state.
 */
const buttonVariants = cva(
	"group/button font-heading aria-invalid:border-destructive inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border font-bold whitespace-nowrap no-underline transition-[transform,background-color,border-color,color] duration-140 ease-out select-none disabled:pointer-events-none disabled:opacity-50 motion-safe:active:not-aria-[haspopup]:scale-[0.97] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground hover:bg-primary-hover border-transparent",
				gold: "border-ink/14 bg-gold text-ink hover:bg-gold-hover",
				pink: "border-ink/14 bg-pink text-ink hover:bg-pink-hover",
				lime: "border-ink/14 bg-lime text-ink hover:bg-lime-hover",
				outline:
					"border-border bg-card text-foreground hover:bg-surface-raised aria-expanded:bg-muted dark:hover:bg-surface-raised",
				secondary:
					"bg-secondary text-secondary-foreground hover:bg-accent border-transparent",
				ghost:
					"text-foreground hover:bg-accent aria-expanded:bg-accent border-transparent bg-transparent",
				destructive:
					"bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 border-transparent",
				link: "text-foreground border-transparent underline-offset-4 hover:underline motion-safe:active:scale-100",
			},
			size: {
				default: "min-h-[46px] rounded-lg px-6 py-2.5 text-[17px]",
				xs: "min-h-8 gap-1 rounded-sm px-3 text-[13px] [&_svg:not([class*='size-'])]:size-3",
				sm: "min-h-10 gap-1.5 rounded-md px-4.5 text-[15px] [&_svg:not([class*='size-'])]:size-3.5",
				lg: "min-h-[52px] rounded-lg px-7 py-3 text-lg",
				icon: "size-10 rounded-md",
				"icon-xs": "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-8 rounded-lg",
				"icon-lg": "size-12 rounded-lg",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "default",
	...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
	return (
		<ButtonPrimitive
			data-slot="button"
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Button, buttonVariants };
