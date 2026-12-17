import { Card, CardContent, CardHeader } from "@paisaspend/ui/components/card";
import { NumberTicker } from "@paisaspend/ui/components/motion/number-ticker";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { PanelErrorState } from "@/components/rbac/panel-state";
import { StatusBadge } from "@/components/rbac/status-badge";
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

	return (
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
					<span className="font-heading text-sm font-bold">Platform scope</span>
					<StatusBadge
						tone={rbac.platform.canAccessPlatformAdmin ? "pending" : "neutral"}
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
										<NumberTicker value={platformOverviewQuery.data.projects} />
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
							access and projects from the Settings menu.
						</div>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
