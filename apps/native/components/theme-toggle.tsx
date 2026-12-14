import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Platform, Pressable } from "react-native";
import Animated, { FadeOut, Keyframe } from "react-native-reanimated";
import { withUniwind } from "uniwind";

import { easeOutFn } from "@/components/brand/motion";
import { useAppTheme } from "@/contexts/app-theme-context";

// Icon swap: scale from 0.25 (never 0) with a fade, 200ms ease-out.
const iconIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.25 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: easeOutFn },
}).duration(200);
const iconOut = FadeOut.duration(120);

const StyledIonicons = withUniwind(Ionicons);

export function ThemeToggle() {
  const { toggleTheme, isLight } = useAppTheme();

  return (
    <Pressable
      onPress={() => {
        if (Platform.OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        toggleTheme();
      }}
      accessibilityRole="button"
      accessibilityLabel={isLight ? "Switch to dark mode" : "Switch to light mode"}
      hitSlop={8}
      className="px-2.5"
    >
      {isLight ? (
        <Animated.View key="moon" entering={iconIn} exiting={iconOut}>
          <StyledIonicons name="moon" size={20} className="text-foreground" />
        </Animated.View>
      ) : (
        <Animated.View key="sun" entering={iconIn} exiting={iconOut}>
          <StyledIonicons name="sunny" size={20} className="text-foreground" />
        </Animated.View>
      )}
    </Pressable>
  );
}
