import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useThemeColor } from "heroui-native";

export default function TabLayout() {
  const themeColorForeground = useThemeColor("foreground");
  const themeColorBackground = useThemeColor("background");
  const themeColorAccent = useThemeColor("accent");
  const themeColorMuted = useThemeColor("muted");
  const themeColorBorder = useThemeColor("border");

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        headerStyle: {
          backgroundColor: themeColorBackground,
        },
        headerTintColor: themeColorForeground,
        headerTitleStyle: {
          color: themeColorForeground,
          fontFamily: "BricolageGrotesque_800ExtraBold",
        },
        tabBarActiveTintColor: themeColorAccent,
        tabBarInactiveTintColor: themeColorMuted,
        tabBarLabelStyle: { fontFamily: "BricolageGrotesque_700Bold" },
        tabBarStyle: {
          backgroundColor: themeColorBackground,
          borderTopColor: themeColorBorder,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} style={{ color: color ?? themeColorForeground }} />
          ),
        }}
      />
      <Tabs.Screen
        name="two"
        options={{
          title: "Explore",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="compass" size={size} style={{ color: color ?? themeColorForeground }} />
          ),
        }}
      />
    </Tabs>
  );
}
