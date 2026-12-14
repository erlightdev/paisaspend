import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

/** Small uppercase kicker that sits above a heading. */
function Eyebrow({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="eyebrow"
			className={cn(
				"rounded-pill border-chip-border bg-chip font-heading text-chip-foreground shadow-soft inline-flex items-center gap-2 border px-3.5 py-1.5 text-[13px] font-bold tracking-[0.06em] uppercase",
				className,
			)}
			{...props}
		/>
	);
}

export { Eyebrow };
