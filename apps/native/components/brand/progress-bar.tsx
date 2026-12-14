import { cn } from "heroui-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

import { easeOut } from "./motion";

/*
 * Chunky rounded track. The fill slides in with translateX (not width) so it
 * animates on the UI thread and keeps its rounded end.
 */
export function ProgressBar({
	value,
	max = 100,
	label,
	className,
	fillClassName,
}: {
	value: number;
	max?: number;
	label: string;
	className?: string;
	fillClassName?: string;
}) {
	const [width, setWidth] = useState(0);
	const pct = Math.max(0, Math.min(1, value / max));
	const offset = useSharedValue(0);

	useEffect(() => {
		offset.value = withTiming((pct - 1) * width, {
			duration: 500,
			easing: easeOut,
		});
	}, [pct, width, offset]);

	const fillStyle = useAnimatedStyle(() => ({
		transform: [{ translateX: offset.value }],
	}));

	return (
		<View
			accessibilityRole="progressbar"
			accessibilityLabel={label}
			accessibilityValue={{ min: 0, max, now: Math.round(value) }}
			onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
			className={cn(
				"border-ink/15 h-3.5 overflow-hidden rounded-full border bg-white/75",
				className,
			)}
		>
			<Animated.View
				style={fillStyle}
				className={cn("bg-lime h-full w-full rounded-full", fillClassName)}
			/>
		</View>
	);
}
