import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import {
	createFileRoute,
	Link,
	Outlet,
	useRouterState,
} from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { PanelErrorState, TableSkeleton } from "@/components/rbac/panel-state";
import { getAdminRoutes } from "@/components/rbac/types";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";
import { isSettingsPath } from "@/components/settings/settings-nav-items";
import { SettingsShell } from "@/components/settings/settings-shell";
import {
	RolePill,
	SettingsPage,
	SettingsPageHeader,
} from "@/components/settings/settings-ui";

const PAGE_DESCRIPTIONS: Record<string, string> = {
	roles:
		"Built-in roles are read-only. Create a custom role to choose its permissions.",
};

export const Route = createFileRoute("/_auth/app/admin")({
	head: () => ({ meta: [{ title: "Admin · PaisaSpend" }] }),
	component: AdminLayout,
});

function AdminLayout() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const { rbacQuery, rbac, activeOrg } = useAdminRbac();

	if (rbacQuery.isLoading) {
		return (
			<div className="grid gap-6" role="status" aria-busy="true">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-baseline gap-2.5">
						<Skeleton className="h-8 w-36 rounded-lg" />
						<Skeleton className="h-4 w-24 rounded" />
					</div>
					<div className="flex gap-1.5">
						<Skeleton className="h-6 w-28 rounded-full" />
					</div>
				</div>
				<TableSkeleton rows={4} />
			</div>
		);
	}

	if (!rbac) {
		return (
			<PanelErrorState
				title="Unable to load authorization context"
				description="Could not verify your organization or platform permissions."
				retrying={rbacQuery.isFetching}
				onRetry={() => rbacQuery.refetch()}
			/>
		);
	}

	if (!rbac.canAccessAdmin) {
		return (
			<Card className="mx-auto max-w-lg">
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-lg">
						<ShieldAlert
							className="text-destructive size-5"
							aria-hidden="true"
						/>
						Admin Access Required
					</CardTitle>
					<CardDescription>
						Missing organization or platform management permissions.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-wrap items-center justify-between gap-3">
					<span className="text-muted-foreground text-xs">
						{activeOrg?.roleSlugs.join(", ") || "No active roles"}
					</span>
					<Link
						to="/app/user/dashboard"
						className="border-border bg-primary text-primary-foreground inline-flex min-h-9 items-center rounded-md border px-3.5 text-xs font-bold no-underline"
					>
						Back to Dashboard
					</Link>
				</CardContent>
			</Card>
		);
	}

	const adminRoutes = getAdminRoutes(rbac);
	const current =
		adminRoutes.find((item) => item.to === pathname) ?? adminRoutes[0];

	const roleBadges = (
		<>
			{activeOrg?.roleSlugs.map((slug) => (
				<RolePill
					key={slug}
					tone={activeOrg.isSupportSession ? "support" : "org"}
					label={slug.replace(/_/g, " ")}
				/>
			))}
			{rbac.platform.roleSlugs.map((slug) => (
				<RolePill key={slug} tone="platform" label={slug.replace(/_/g, " ")} />
			))}
		</>
	);

	// Projects is its own main-sidebar page; every other admin page sits
	// inside Settings, which supplies the page's <h1>.
	const inSettings = isSettingsPath(pathname);

	if (inSettings) {
		return (
			<SettingsShell>
				<SettingsPage wide>
					<SettingsPageHeader
						title={current?.label ?? "Overview"}
						description={PAGE_DESCRIPTIONS[current?.id ?? ""]}
						aside={roleBadges}
					/>
					<Outlet />
				</SettingsPage>
			</SettingsShell>
		);
	}

	return (
		<div className="grid min-w-0 grid-cols-1 gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="font-heading min-w-0 text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
					{current?.label ?? "Overview"}
				</h1>
				<div className="flex flex-wrap items-center gap-1.5">{roleBadges}</div>
			</div>
			<Outlet />
		</div>
	);
}
