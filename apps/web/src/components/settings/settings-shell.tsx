import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { SPRING_LAYOUT } from "@paisaspend/ui/lib/ease";
import { cn } from "@paisaspend/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { orpc } from "@/utils/orpc";

import { getSettingsSections } from "./settings-nav-items";

/** Icon colours, in the same style as the main sidebar's Accounts rows. */
const NAV_ICON_COLORS: Record<string, string> = {
	profile: "text-lime-deep dark:text-lime",
	security: "text-pink-deep",
	"two-factor": "text-amber-500",
	sessions: "text-violet-500",
	notifications: "text-orange-500",
	categories: "text-sky-500",
	overview: "text-lime-deep dark:text-lime",
	settings: "text-amber-500",
	members: "text-pink-deep",
	roles: "text-sky-500",
	platform: "text-violet-500",
	help: "text-teal-500",
};

/**
 * Settings layout. Desktop (lg+): a sticky second sidebar with Account,
 * Organization and Platform groups beside the page. Below lg: a sticky,
 * scrollable underline tab bar (beUI Tabs) above the page.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
	const pathname = useRouterState({
		select: (s) => s.location.pathname.replace(/\/+$/, "") || "/",
	});
	const navigate = useNavigate();
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const sections = getSettingsSections(rbacQuery.data);
	const items = sections.flatMap((s) => s.items);
	const activeId = items.find((i) => i.to === pathname)?.id ?? "";
	const reduce = useReducedMotion();

	return (
		<div className="flex min-w-0 flex-col gap-6 pb-16 lg:flex-row lg:items-start lg:gap-10">
			{/* Visually hidden: the breadcrumb already says "Settings". */}
			<h1 className="sr-only">Settings</h1>

			{/* Mobile / tablet: floating pill bar */}
			<nav aria-label="Settings" className="sticky top-3 z-30 lg:hidden">
				<div className="bg-card/90 ring-ink/6 rounded-full p-1.5 shadow-[0_8px_24px_-6px_rgb(42_20_32/0.1)] ring-1 backdrop-blur-xl dark:ring-white/8">
					<Tabs
						variant="pill"
						value={activeId}
						onValueChange={(id) => {
							const item = items.find((i) => i.id === id);
							if (item) navigate({ to: item.to });
						}}
					>
						<TabsList
							aria-label="Settings pages"
							className="[&_[data-tabs-label]]:text-foreground w-full gap-0.5 bg-transparent p-0"
						>
							{sections.map((section, index) => [
								index > 0 ? (
									<span
										key={`${section.id}-divider`}
										aria-hidden="true"
										className="bg-border mx-1 h-5 w-px shrink-0 self-center"
									/>
								) : null,
								...section.items.map((item) => {
									const Icon = item.icon;
									return (
										<TabsTrigger
											key={item.id}
											value={item.id}
											icon={
												<Icon
													className={cn("size-4", NAV_ICON_COLORS[item.id])}
													aria-hidden="true"
												/>
											}
											className="min-h-9 shrink-0 rounded-full px-3 text-sm font-medium whitespace-nowrap"
											indicatorClassName="bg-muted rounded-full"
										>
											{item.label}
										</TabsTrigger>
									);
								}),
							])}
						</TabsList>
					</Tabs>
				</div>
			</nav>

			{/* Desktop: second menu, styled like the main sidebar */}
			<aside
				aria-label="Settings"
				className="sticky top-6 hidden w-52 shrink-0 lg:block"
			>
				<div className="grid gap-4">
					{sections.map((section) => (
						<div key={section.id} className="grid gap-0.5">
							<p className="text-muted-foreground flex h-5 items-center px-3 text-xs font-medium select-none">
								{section.label}
							</p>
							<ul className="grid gap-0.5">
								{section.items.map((item) => {
									const Icon = item.icon;
									const active = item.id === activeId;
									return (
										<li key={item.id}>
											<Link
												to={item.to}
												// Exact, or "/app/admin" (Overview) would match every admin page.
												activeOptions={{ exact: true }}
												aria-current={active ? "page" : undefined}
												className={cn(
													"focus-visible:ring-ring relative flex min-h-9 items-center gap-2.5 overflow-hidden rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-2",
													"transition-colors duration-150 ease-out",
													active
														? "text-foreground"
														: "text-muted-foreground hover:text-foreground",
												)}
											>
												{active ? (
													<motion.span
														layoutId="settings-nav-active"
														transition={
															reduce ? { duration: 0 } : SPRING_LAYOUT
														}
														className="bg-muted absolute inset-0 rounded-full"
													/>
												) : null}
												<span
													aria-hidden="true"
													className="relative z-10 grid size-5 shrink-0 place-items-center"
												>
													<Icon
														className={cn("size-4", NAV_ICON_COLORS[item.id])}
													/>
												</span>
												<span className="relative z-10 min-w-0 flex-1 truncate">
													{item.label}
												</span>
											</Link>
										</li>
									);
								})}
							</ul>
						</div>
					))}
				</div>
			</aside>

			<div className="min-w-0 flex-1">{children}</div>
		</div>
	);
}
