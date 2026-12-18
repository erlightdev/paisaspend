import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { TwoFactorCard } from "@/components/account/two-factor-card";
import { PanelErrorState } from "@/components/rbac/panel-state";
import {
	SettingsPage,
	SettingsPageHeader,
} from "@/components/settings/settings-ui";
import { orpc } from "@/utils/orpc";

export function TwoFactorPage() {
	const overviewQuery = useQuery(orpc.account.overview.queryOptions());
	const overview = overviewQuery.data;

	return (
		<SettingsPage>
			<SettingsPageHeader
				title="Two-factor authentication"
				description="Ask for a code from your authenticator app when you log in."
			/>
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
		</SettingsPage>
	);
}
