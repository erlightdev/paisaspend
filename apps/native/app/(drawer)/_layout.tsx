import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Drawer } from "expo-router/drawer";
import { useThemeColor } from "heroui-native";
import React, { useCallback } from "react";
import { Pressable, Text } from "react-native";

import { ThemeToggle } from "@/components/theme-toggle";

function DrawerLayout() {
  const themeColorForeground = useThemeColor("foreground");
  const themeColorBackground = useThemeColor("background");
  const themeColorAccent = useThemeColor("accent");
  const themeColorActiveBg = useThemeColor("surface-secondary");

  const renderThemeToggle = useCallback(() => <ThemeToggle />, []);

  return (
    <Drawer
      screenOptions={{
        headerTintColor: themeColorForeground,
        headerStyle: { backgroundColor: themeColorBackground },
        headerTitleStyle: {
          fontFamily: "BricolageGrotesque_800ExtraBold",
          fontSize: 20,
          color: themeColorForeground,
        },
        headerShadowVisible: false,
        drawerActiveTintColor: themeColorAccent,
        drawerActiveBackgroundColor: themeColorActiveBg,
        drawerLabelStyle: { fontFamily: "BricolageGrotesque_700Bold" },
        headerRight: renderThemeToggle,
        drawerStyle: { backgroundColor: themeColorBackground },
      }}
    >
      <Drawer.Screen
        name="index"
        options={{
          headerTitle: "PaisaSpend",
          drawerLabel: ({ color, focused }) => (
            <Text
              style={{
                fontFamily: "BricolageGrotesque_700Bold",
                color: focused ? color : themeColorForeground,
              }}
            >Home</Text>
          ),
          drawerIcon: ({ size, color, focused }) => (
            <Ionicons
              name="home-outline"
              size={size}
              style={{ color: focused ? color : themeColorForeground }}
            />
          ),
        }}
      />
      <Drawer.Screen
        name="(tabs)"
        options={{
          headerTitle: "Tabs",
          drawerLabel: ({ color, focused }) => (
            <Text
              style={{
                fontFamily: "BricolageGrotesque_700Bold",
                color: focused ? color : themeColorForeground,
              }}
            >Tabs</Text>
          ),
          drawerIcon: ({ size, color, focused }) => (
            <MaterialIcons
              name="border-bottom"
              size={size}
              style={{ color: focused ? color : themeColorForeground }}
            />
          ),
          headerRight: () => (
            <Link href="/modal" asChild>
              <Pressable className="mr-4">
                <Ionicons name="add-outline" size={24} style={{ color: themeColorForeground }} />
              </Pressable>
            </Link>
          ),
        }}
      />
    </Drawer>
  );
}

export default DrawerLayout;
