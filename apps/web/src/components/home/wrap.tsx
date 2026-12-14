import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

/** Page-width container: 1200px max with fluid side padding. */
export function Wrap({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			className={cn(
				"mx-auto w-full max-w-[1200px] px-[clamp(20px,3.5vw,40px)]",
				className,
			)}
			{...props}
		/>
	);
}

/** Floating gold coin used as decoration. Bobs only when motion is allowed. */
export function FloatingCoin({
	className,
	style,
}: {
	className?: string;
	style?: React.CSSProperties;
}) {
	return (
		<span
			aria-hidden="true"
			style={style}
			className={cn(
				"tone-bright border-ink/14 bg-gold font-heading shadow-lift motion-safe:animate-bob absolute grid size-13 place-items-center rounded-full border text-[22px] font-extrabold",
				className,
			)}
		>
			$
		</span>
	);
}
