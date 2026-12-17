import { Card, CardContent, CardHeader } from "@paisaspend/ui/components/card";
import { NumberTicker } from "@paisaspend/ui/components/motion/number-ticker";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { PanelErrorState } from "@/components/rbac/panel-state";
import { StatusBadge } from "@/components/rbac/status-badge";
import { getAdminRoutes } from "@/components/rbac/types";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/app/admin/")({
	head: () => ({ meta: [{ title: "Admin Overview · PaisaSpend" }] }),
	component: AdminOverviewPage,
});

function AdminOverviewPage() {
	const { rbac, activeOrg, orgPerms } = useAdminRbac();
	const platformOverviewQuery = useQuery({
		...orpc.platform.overview.queryOptions(),
		enabled: Boolean(rbac?.platform.canAccessPlatformAdmin),
	});

	if (!rbac) return null;
	const routes = getAdminRoutes(rbac).filter((r) => r.id !== "overview");

	return (
		<div className="grid gap-6">
			<div className="grid gap-5 md:grid-cols-2">
				<Card size="sm" tone="lime" className="justify-between gap-5">
					<CardHeader className="flex flex-row items-center justify-between gap-2">
						<span className="font-heading text-ink text-sm font-bold">
							Active workspace
						</span>
						{activeOrg && (
							<span className="text-ink-muted max-w-44 truncate text-xs font-semibold">
								{activeOrg.name}
							</span>
						)}
					</CardHeader>
					<CardContent className="grid grid-cols-2 gap-4">
						<div>
							<div className="text-amount text-3xl leading-none tabular-nums">
								<NumberTicker value={orgPerms.length} />
							</div>
							<div className="text-ink-muted mt-1.5 text-xs font-medium">
								Org permissions
							</div>
						</div>
						<div>
							<div className="text-amount text-3xl leading-none tabular-nums">
								<NumberTicker value={rbac.organizations.length} />
							</div>
							<div className="text-ink-muted mt-1.5 text-xs font-medium">
								Workspaces
							</div>
						</div>
					</CardContent>
				</Card>

				<Card size="sm" tone="soft" className="justify-between gap-5">
					<CardHeader className="flex flex-row items-center justify-between gap-2">
						<span className="font-heading text-sm font-bold">
							Platform scope
						</span>
						<StatusBadge
							tone={
								rbac.platform.canAccessPlatformAdmin ? "pending" : "neutral"
							}
							label={rbac.platform.roleSlugs[0]?.replace(/_/g, " ") ?? "Tenant"}
							showIcon={false}
						/>
					</CardHeader>
					<CardContent>
						{rbac.platform.canAccessPlatformAdmin ? (
							platformOverviewQuery.isLoading ? (
								<div className="grid grid-cols-3 gap-3" role="status">
									<Skeleton className="h-11 w-16 rounded-lg" />
									<Skeleton className="h-11 w-16 rounded-lg" />
									<Skeleton className="h-11 w-16 rounded-lg" />
								</div>
							) : platformOverviewQuery.isError ? (
								<PanelErrorState
									title="Platform telemetry unavailable"
									description="Could not load platform totals."
									retrying={platformOverviewQuery.isFetching}
									onRetry={() => platformOverviewQuery.refetch()}
								/>
							) : platformOverviewQuery.data ? (
								<div className="grid grid-cols-3 gap-3">
									<div>
										<div className="text-amount text-3xl leading-none tabular-nums">
											<NumberTicker
												value={platformOverviewQuery.data.organizations}
											/>
										</div>
										<div className="text-muted-foreground mt-1.5 text-xs font-medium">
											Organizations
										</div>
									</div>
									<div>
										<div className="text-amount text-3xl leading-none tabular-nums">
											<NumberTicker value={platformOverviewQuery.data.users} />
										</div>
										<div className="text-muted-foreground mt-1.5 text-xs font-medium">
											Users
										</div>
									</div>
									<div>
										<div className="text-amount text-3xl leading-none tabular-nums">
											<NumberTicker
												value={platformOverviewQuery.data.projects}
											/>
										</div>
										<div className="text-muted-foreground mt-1.5 text-xs font-medium">
											Projects
										</div>
									</div>
								</div>
							) : null
						) : (
							<div className="text-muted-foreground text-sm text-pretty">
								Scoped to {activeOrg?.name ?? "your workspace"}. Manage team
								access and projects from the sections below.
							</div>
						)}
					</CardContent>
				</Card>
			</div>

			{routes.length > 0 && (
				<section aria-label="Administration sections" className="grid gap-3">
					<h2 className="font-heading text-sm font-semibold">
						Quick navigation
					</h2>
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{routes.map((item) => {
							const Icon = item.icon;
							return (
								<Link
									key={item.id}
									to={item.to}
									className="border-border bg-card hover:bg-muted/40 focus-visible:ring-ring group flex min-w-0 items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-[transform,background-color] duration-140 ease-out outline-none focus-visible:ring-2 motion-safe:active:scale-[0.985]"
								>
									<span className="flex min-w-0 items-center gap-3">
										<span className="bg-muted text-foreground grid size-9 shrink-0 place-items-center rounded-xl">
											<Icon className="size-4" aria-hidden="true" />
										</span>
										<span className="font-heading truncate text-sm font-bold">
											{item.label}
										</span>
									</span>
									<ArrowUpRight
										aria-hidden="true"
										className="text-muted-foreground size-4 shrink-0 transition-transform duration-140 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
									/>
								</Link>
							);
						})}
					</div>
				</section>
			)}
		</div>
	);
}
