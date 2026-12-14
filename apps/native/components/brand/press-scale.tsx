import { cn } from "heroui-native";
import type { ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

import { duration, easeOut } from "./motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Pressable that scales to 0.97 while held, so every tap gets instant
 * physical feedback. Transform only, so it stays on the UI thread.
 */
export function PressScale({
	className,
	children,
	scaleTo = 0.97,
	onPressIn,
	onPressOut,
	style,
	...props
}: Omit<PressableProps, "children"> & {
	className?: string;
	children?: ReactNode;
	scaleTo?: number;
}) {
	const scale = useSharedValue(1);
	const animatedStyle = useAnimatedStyle(() => ({
		transform: [{ scale: scale.value }],
	}));

	return (
		<AnimatedPressable
			accessibilityRole="button"
			className={cn(className)}
			style={[animatedStyle, style as object]}
			onPressIn={(e) => {
				scale.value = withTiming(scaleTo, {
					duration: duration.press,
					easing: easeOut,
				});
				onPressIn?.(e);
			}}
			onPressOut={(e) => {
				scale.value = withTiming(1, { duration: duration.ui, easing: easeOut });
				onPressOut?.(e);
			}}
			{...props}
		>
			{children}
		</AnimatedPressable>
	);
}
