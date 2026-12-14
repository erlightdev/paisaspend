import { cn } from "heroui-native";
import { Text, View } from "react-native";

/** Small uppercase kicker that sits above a heading. */
export function Eyebrow({
	label,
	className,
}: {
	label: string;
	className?: string;
}) {
	return (
		<View
			className={cn(
				"border-border bg-chip self-start rounded-full border px-3.5 py-1.5",
				className,
			)}
		>
			<Text className="font-heading-bold text-chip-foreground text-xs tracking-[0.8px] uppercase">
				{label}
			</Text>
		</View>
	);
}
