import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useThemeColor } from "heroui-native";
import { useEffect, useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import Animated, {
	Easing,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withRepeat,
	withTiming,
} from "react-native-reanimated";

import { BrandButton } from "@/components/brand/brand-button";
import { BrandChip } from "@/components/brand/chip";
import { Eyebrow } from "@/components/brand/eyebrow";
import { enterUp } from "@/components/brand/motion";
import { ProgressBar } from "@/components/brand/progress-bar";
import { Container } from "@/components/container";
import { SignIn } from "@/components/sign-in";
import { SignUp } from "@/components/sign-up";
import { authClient } from "@/lib/auth-client";
import { orpc, queryClient } from "@/utils/orpc";

const pig = require("@/assets/brand/pig.png");

const transactions = [
	{
		name: "🛒 Trader Joe’s",
		amount: 64,
		meta: "Card · Today, 6:15 PM · Tap to sort",
	},
	{
		name: "☕ Blue Bottle",
		amount: 7,
		meta: "Wallet · Today, 3:40 PM · Tap to sort",
	},
	{
		name: "🚌 Metro Transit",
		amount: 12,
		meta: "Wallet · Today, 9:05 AM · Tap to sort",
	},
	{ name: "🎬 Cinema", amount: 18, meta: "Card · Yesterday · Tap to sort" },
];

/** Gentle idle wobble for the mascot. Skipped when the OS asks for less motion. */
function WobblingPig({ size }: { size: number }) {
	const reduceMotion = useReducedMotion();
	const rotation = useSharedValue(-3);

	useEffect(() => {
		if (reduceMotion) return;
		rotation.value = withRepeat(
			withTiming(3, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
			-1,
			true,
		);
	}, [reduceMotion, rotation]);

	const style = useAnimatedStyle(() => ({
		transform: [{ rotate: `${reduceMotion ? 0 : rotation.value}deg` }],
	}));

	return (
		<Animated.View style={style}>
			<Image
				source={pig}
				style={{ width: size, height: size }}
				accessibilityIgnoresInvertColors
			/>
		</Animated.View>
	);
}

function SpendSorter() {
	const [index, setIndex] = useState(0);
	const [streak, setStreak] = useState(12);
	const [percent, setPercent] = useState(68);
	const tx = transactions[index];

	function sort(kind: "need" | "want") {
		if (Platform.OS === "ios") Haptics.selectionAsync();
		setIndex((i) => (i + 1) % transactions.length);
		setStreak((s) => s + 1);
		setPercent((p) => Math.min(96, p + (kind === "need" ? 4 : 2)));
	}

	return (
		<Animated.View
			entering={enterUp(120)}
			className="border-border bg-surface gap-3 rounded-[24px] border p-4"
		>
			<View className="bg-pink flex-row items-center gap-3.5 rounded-[18px] px-4 py-3.5">
				<WobblingPig size={72} />
				<View className="flex-1">
					<View className="flex-row items-baseline justify-between gap-2">
						<Text className="font-heading-bold text-ink-muted text-[11px] tracking-[0.7px] uppercase">
							Safe to spend
						</Text>
						<Text
							className="font-heading text-ink text-[13px]"
							style={{ fontVariant: ["tabular-nums"] }}
						>
							{streak}-day streak 🔥
						</Text>
					</View>
					<Text className="font-heading text-ink mt-0.5 mb-2 text-[28px]">
						$1,840 left
					</Text>
					<ProgressBar
						value={percent}
						label="Weekly budget remaining"
						className="h-4"
					/>
				</View>
			</View>

			<View className="border-border bg-background gap-2.5 rounded-2xl border px-4 py-3.5">
				{/* Keyed on the transaction so each new one plays a short enter animation. */}
				<Animated.View key={index} entering={enterUp()} className="gap-1">
					<View className="flex-row items-baseline justify-between gap-3">
						<Text className="text-foreground flex-1 text-[18px] font-bold">
							{tx.name}
						</Text>
						<Text className="font-heading text-foreground text-[22px]">
							−${tx.amount}
						</Text>
					</View>
					<Text className="text-muted text-[13px]">{tx.meta}</Text>
				</Animated.View>
				<View className="flex-row gap-2.5">
					<BrandButton
						label="Need"
						tone="lime"
						size="sm"
						className="flex-1"
						onPress={() => sort("need")}
					/>
					<BrandButton
						label="Want"
						tone="pink"
						size="sm"
						className="flex-1"
						onPress={() => sort("want")}
					/>
				</View>
			</View>
		</Animated.View>
	);
}

function StatusRow() {
	const healthCheck = useQuery(orpc.healthCheck.queryOptions());
	const isConnected = healthCheck?.data === "OK";
	const isLoading = healthCheck?.isLoading;
	const mutedColor = useThemeColor("muted");
	const successColor = useThemeColor("success");
	const dangerColor = useThemeColor("danger");

	return (
		<View className="border-border bg-surface flex-row items-center gap-3 rounded-[24px] border p-4">
			{isLoading ? (
				<Ionicons name="hourglass-outline" size={20} color={mutedColor} />
			) : (
				<Ionicons
					name={isConnected ? "checkmark-circle" : "close-circle"}
					size={20}
					color={isConnected ? successColor : dangerColor}
				/>
			)}
			<View className="flex-1">
				<Text className="text-foreground font-semibold">API</Text>
				<Text className="text-muted text-sm">
					{isLoading
						? "Checking connection…"
						: isConnected
							? "Connected"
							: "Disconnected"}
				</Text>
			</View>
			<BrandChip label={isConnected ? "LIVE" : "OFFLINE"} />
		</View>
	);
}

export default function Home() {
	const { data: session } = authClient.useSession();
	const privateData = useQuery(orpc.privateData.queryOptions());

	return (
		<Container className="px-5 pt-4 pb-6">
			<View className="gap-5 pb-8">
				<Animated.View entering={enterUp(0)} className="gap-3">
					<Eyebrow label="🪙 Spending, but make it fun" />
					<Text className="font-heading text-foreground text-[40px] leading-[42px] tracking-[-0.8px]">
						Every cent,{"\n"}counted &amp;{" "}
						<Text className="bg-pink text-ink"> happy. </Text>
					</Text>
					<Text className="text-muted text-[17px] leading-[25px]">
						Tap to categorise and watch your piggy fill up.
					</Text>
				</Animated.View>

				<SpendSorter />

				<Animated.View entering={enterUp(200)} className="flex-row gap-3">
					<View className="border-ink/10 bg-gold flex-1 gap-2 rounded-[24px] border p-4">
						<BrandChip label="Streaks" badge="3" onColor />
						<Text className="font-heading text-ink text-[44px] leading-[48px]">
							12🔥
						</Text>
						<Text className="text-ink text-sm">days under budget</Text>
					</View>
					<View className="border-ink/10 bg-lime flex-1 justify-between gap-2 rounded-[24px] border p-4">
						<BrandChip label="Goal" badge="🎯" onColor />
						<Text className="font-heading text-ink text-[20px] leading-[22px]">
							Lisbon trip
						</Text>
						<ProgressBar
							value={68}
							label="Lisbon trip savings progress"
							fillClassName="bg-gold"
						/>
						<Text
							className="text-ink text-sm"
							style={{ fontVariant: ["tabular-nums"] }}
						>
							$3,400 / $5,000
						</Text>
					</View>
				</Animated.View>

				{session?.user ? (
					<Animated.View
						entering={enterUp(260)}
						className="bg-surface-ink gap-3 rounded-[24px] p-5"
					>
						<Text className="font-heading text-[24px] text-white">
							Hi, {session.user.name} 👋
						</Text>
						<Text className="text-sm text-white/75">{session.user.email}</Text>
						{privateData.data?.message ? (
							<Text className="text-sm text-white/75">
								{privateData.data.message}
							</Text>
						) : null}
						<BrandButton
							label="Sign out"
							tone="gold"
							size="sm"
							className="self-start"
							onPress={() => {
								authClient.signOut();
								queryClient.invalidateQueries();
							}}
						/>
					</Animated.View>
				) : null}

				<StatusRow />

				{!session?.user && (
					<View className="gap-4">
						<SignIn />
						<SignUp />
					</View>
				)}
			</View>
		</Container>
	);
}
