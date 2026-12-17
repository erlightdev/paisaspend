import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { TwoFactorCard } from "@/components/account/two-factor-card";
import { PanelErrorState } from "@/components/rbac/panel-state";
import { orpc } from "@/utils/orpc";

export function TwoFactorPage() {
	const overviewQuery = useQuery(orpc.account.overview.queryOptions());
	const overview = overviewQuery.data;

	return (
		<div className="grid max-w-2xl gap-4">
			<div className="grid gap-1">
				<h2 className="text-2xl font-extrabold tracking-tight">
					Two-factor authentication
				</h2>
				<p className="text-muted-foreground text-sm">
					Ask for a code from your authenticator app when you log in.
				</p>
			</div>
			{overviewQuery.isPending ? (
				<Skeleton className="h-40 rounded-2xl" aria-busy="true" />
			) : !overview ? (
				<PanelErrorState
					title="Couldn’t load your account"
					description="Something went wrong loading your two-factor settings."
					retrying={overviewQuery.isFetching}
					onRetry={() => overviewQuery.refetch()}
				/>
			) : (
				<TwoFactorCard
					enabled={overview.twoFactorEnabled}
					hasPassword={overview.hasPassword}
				/>
			)}
		</div>
	);
}
