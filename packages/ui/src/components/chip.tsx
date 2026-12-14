import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

/** Pill label with an optional round badge on the left (number, emoji or symbol). */
function Chip({
	className,
	badge,
	badgeClassName,
	children,
	...props
}: React.ComponentProps<"span"> & {
	badge?: React.ReactNode;
	badgeClassName?: string;
}) {
	return (
		<span
			data-slot="chip"
			className={cn(
				"rounded-pill border-chip-border bg-chip font-heading text-chip-foreground inline-flex w-fit items-center gap-2 border py-1.25 pr-3.5 pl-3.5 text-sm font-bold",
				badge != null && "pl-1.75",
				className,
			)}
			{...props}
		>
			{badge != null && (
				<i
					aria-hidden="true"
					className={cn(
						"bg-gold font-heading text-ink grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold not-italic",
						badgeClassName,
					)}
				>
					{badge}
				</i>
			)}
			{children}
		</span>
	);
}

export { Chip };
