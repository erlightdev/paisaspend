import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

/*
 * Chunky rounded progress track. The fill moves with `transform` (GPU,
 * interruptible) rather than `width`, and slides from the left so the rounded
 * end keeps its shape.
 */
function ProgressBar({
	value,
	max = 100,
	label,
	className,
	fillClassName,
	...props
}: Omit<React.ComponentProps<"div">, "children"> & {
	value: number;
	max?: number;
	label: string;
	fillClassName?: string;
}) {
	const pct = Math.max(0, Math.min(100, (value / max) * 100));
	return (
		<div
			data-slot="progress-bar"
			role="progressbar"
			aria-label={label}
			aria-valuemin={0}
			aria-valuemax={max}
			aria-valuenow={Math.round(value)}
			className={cn(
				"rounded-pill border-border h-3.5 overflow-hidden border bg-white/75 dark:bg-white/22",
				className,
			)}
			{...props}
		>
			<div
				className={cn(
					"rounded-pill bg-lime h-full w-full transition-transform duration-500 ease-out",
					fillClassName,
				)}
				style={{ transform: `translateX(${pct - 100}%)` }}
			/>
		</div>
	);
}

export { ProgressBar };
