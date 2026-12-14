import { cn } from "@paisaspend/ui/lib/utils";

/** Horizontal lockup. Both colourways render; CSS picks one so SSR never flashes. */
export default function Logo({
	className,
	variant = "auto",
}: {
	className?: string;
	variant?: "auto" | "white";
}) {
	if (variant === "white") {
		return (
			<img
				src="/brand/paisaspend-horizontal-white.svg"
				alt="PaisaSpend"
				width={160}
				height={36}
				className={cn("h-9 w-auto", className)}
			/>
		);
	}
	return (
		<>
			<img
				src="/brand/paisaspend-horizontal.svg"
				alt="PaisaSpend"
				width={160}
				height={36}
				className={cn("h-9 w-auto dark:hidden", className)}
			/>
			<img
				src="/brand/paisaspend-horizontal-white.svg"
				alt="PaisaSpend"
				width={160}
				height={36}
				className={cn("hidden h-9 w-auto dark:block", className)}
			/>
		</>
	);
}
