import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

/** Round gold token used for step numbers, badges and floating decoration. */
function Coin({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="coin"
			className={cn(
				"tone-bright border-ink/14 bg-gold font-heading shadow-lift grid size-13 shrink-0 place-items-center rounded-full border text-[22px] font-extrabold tabular-nums",
				className,
			)}
			{...props}
		/>
	);
}

export { Coin };
