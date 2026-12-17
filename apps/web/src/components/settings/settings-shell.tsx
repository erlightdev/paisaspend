import { SPRING_LAYOUT } from "@paisaspend/ui/lib/ease";
import { cn } from "@paisaspend/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { orpc } from "@/utils/orpc";

import { getSettingsSections } from "./settings-nav-items";

/**
 * Two-column Settings layout: a sectioned menu on the left (Account,
 * Organization, Platform) and the selected page on the right. On narrow
 * screens the menu becomes a horizontal strip above the page.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
	const pathname = useRouterState({
		select: (s) => s.location.pathname.replace(/\/+$/, "") || "/",
	});
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const sections = getSettingsSections(rbacQuery.data);
	const reduce = useReducedMotion();

	return (
		<div className="grid min-w-0 gap-6 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12 xl:gap-16">
			<nav
				aria-label="Settings"
				className="min-w-0 lg:sticky lg:top-6 lg:self-start"
			>
				{/* Visually hidden: the breadcrumb already says "Settings". */}
				<h1 className="sr-only">Settings</h1>
				<div className="flex gap-6 overflow-x-auto pb-1 lg:flex-col lg:gap-4 lg:overflow-visible lg:pb-0">
					{sections.map((section) => (
						<div key={section.id} className="grid shrink-0 gap-0.5">
							<p className="text-muted-foreground flex h-7 items-center px-3 text-xs font-medium">
								{section.label}
							</p>
							<ul className="flex gap-0.5 lg:flex-col">
								{section.items.map((item) => {
									const Icon = item.icon;
									const active = pathname === item.to;
									return (
										<li key={item.id}>
											<Link
												to={item.to}
												// Exact, or "/app/admin" (Overview) would count as active on every admin page.
												activeOptions={{ exact: true }}
												aria-current={active ? "page" : undefined}
												className={cn(
													"focus-visible:ring-ring relative flex min-h-9 items-center gap-2.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
													active
														? "text-foreground"
														: "text-muted-foreground hover:text-foreground",
												)}
											>
												{/* Same sliding pill as the app sidebar. */}
												{active ? (
													<motion.span
														layoutId="settings-nav-active"
														transition={
															reduce ? { duration: 0 } : SPRING_LAYOUT
														}
														className="bg-muted absolute inset-0 rounded-full"
													/>
												) : null}
												<span className="relative z-10 grid size-5 shrink-0 place-items-center">
													<Icon className="size-4" aria-hidden="true" />
												</span>
												<span className="relative z-10 flex-1">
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
			</nav>
			<div className="min-w-0">{children}</div>
		</div>
	);
}
