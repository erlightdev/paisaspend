import { Toaster } from "@paisaspend/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
	Scripts,
	useMatches,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { createMiddleware } from "@tanstack/react-start";
import { evlogErrorHandler } from "evlog/nitro/v3";
import { ThemeProvider } from "next-themes";

import type { orpc } from "@/utils/orpc";

import Header from "../components/header";

import appCss from "../index.css?url";
export interface RouterAppContext {
	orpc: typeof orpc;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
	server: {
		middleware: [createMiddleware().server(evlogErrorHandler)],
	},

	head: () => ({
		meta: [
			{
				charSet: "utf-8",
			},
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1",
			},
			{
				title: "PaisaSpend — Spending, made fun",
			},
			{
				name: "description",
				content:
					"Track what you spend, tap to categorise, and watch your piggy fill up. A personal spend tracker that feels like a game you actually want to open.",
			},
			{
				property: "og:title",
				content: "PaisaSpend — Every cent, counted & happy",
			},
			{
				property: "og:description",
				content:
					"Track what you spend, tap to categorise, and watch your piggy fill up.",
			},
			{ property: "og:type", content: "website" },
			{
				name: "theme-color",
				content: "#FBF7F0",
				media: "(prefers-color-scheme: light)",
			},
			{
				name: "theme-color",
				content: "#190B13",
				media: "(prefers-color-scheme: dark)",
			},
		],
		links: [
			{ rel: "icon", href: "/favicon.ico", sizes: "48x48" },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
			{ rel: "manifest", href: "/site.webmanifest" },
			{
				rel: "stylesheet",
				href: appCss,
			},
		],
	}),

	component: RootDocument,
});

function RootDocument() {
	// Signed-out pages (log in, sign up) bring their own full-screen layout.
	const isGuestPage = useMatches({
		select: (matches) => matches.some((m) => m.routeId.startsWith("/_guest")),
	});

	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					enableSystem
					storageKey="ps-theme"
					disableTransitionOnChange
				>
					<a
						href="#main"
						className="bg-primary font-heading text-primary-foreground fixed top-3 -left-[9999px] z-100 rounded-md px-4.5 py-2.5 text-[15px] font-bold no-underline focus:left-4"
					>
						Skip to content
					</a>
					<div className="flex min-h-svh flex-col">
						{!isGuestPage && <Header />}
						<main id="main" tabIndex={-1} className="flex-1 outline-none">
							<Outlet />
						</main>
					</div>
					<Toaster richColors />
				</ThemeProvider>
				<TanStackRouterDevtools position="bottom-left" />
				<ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
				<Scripts />
			</body>
		</html>
	);
}
