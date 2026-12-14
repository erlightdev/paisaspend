import { cn } from "heroui-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

/**
 * Pill label with an optional round gold badge. `onColor` pins it to white/ink
 * for use on lime, pink or gold surfaces in both themes.
 */
export function BrandChip({
	label,
	badge,
	onColor = false,
	className,
}: {
	label: ReactNode;
	badge?: string;
	onColor?: boolean;
	className?: string;
}) {
	return (
		<View
			className={cn(
				"flex-row items-center gap-2 self-start rounded-full border py-1 pr-3.5",
				badge ? "pl-1.5" : "pl-3.5",
				onColor ? "border-ink/15 bg-white" : "border-border bg-chip",
				className,
			)}
		>
			{badge ? (
				<View className="bg-gold h-6 w-6 items-center justify-center rounded-full">
					<Text className="font-heading text-ink text-xs">{badge}</Text>
				</View>
			) : null}
			<Text
				className={cn(
					"font-heading-bold text-sm",
					onColor ? "text-ink" : "text-chip-foreground",
				)}
			>
				{label}
			</Text>
		</View>
	);
}
