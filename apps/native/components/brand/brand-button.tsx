import { cn } from "heroui-native";
import { type PressableProps, Text } from "react-native";

import { PressScale } from "./press-scale";

type Tone = "gold" | "pink" | "lime" | "primary" | "outline";

const toneClass: Record<Tone, string> = {
	gold: "bg-gold border-ink/15",
	pink: "bg-pink border-ink/15",
	lime: "bg-lime border-ink/15",
	primary: "bg-accent border-transparent",
	outline: "bg-surface border-border",
};

const labelClass: Record<Tone, string> = {
	gold: "text-ink",
	pink: "text-ink",
	lime: "text-ink",
	primary: "text-accent-foreground",
	outline: "text-foreground",
};

/** Chunky brand button from the prototype: heading font, 14px radius, press scale. */
export function BrandButton({
	label,
	tone = "gold",
	size = "md",
	className,
	...props
}: Omit<PressableProps, "children"> & {
	label: string;
	tone?: Tone;
	size?: "sm" | "md";
	className?: string;
}) {
	return (
		<PressScale
			accessibilityLabel={label}
			className={cn(
				"flex-row items-center justify-center border",
				size === "md"
					? "min-h-[48px] rounded-[14px] px-6"
					: "min-h-[40px] rounded-xl px-4",
				toneClass[tone],
				props.disabled && "opacity-50",
				className,
			)}
			{...props}
		>
			<Text
				className={cn(
					"font-heading-bold",
					size === "md" ? "text-[17px]" : "text-[15px]",
					labelClass[tone],
				)}
			>
				{label}
			</Text>
		</PressScale>
	);
}
