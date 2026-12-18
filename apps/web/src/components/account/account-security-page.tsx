import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { PasswordCard } from "@/components/account/password-card";
import { PanelErrorState } from "@/components/rbac/panel-state";
import {
	SettingsPage,
	SettingsPageHeader,
} from "@/components/settings/settings-ui";
import { orpc } from "@/utils/orpc";

/** Password and account deletion. Two-factor and sessions have their own pages. */
export function AccountSecurityPage({
	error,
	onErrorShown,
}: {
	/** Error code passed back by the account-deletion email flow. */
	error?: string;
	/** Called once the error toast has been shown, to clear it from the URL. */
	onErrorShown: () => void;
}) {
	const overviewQuery = useQuery(orpc.account.overview.queryOptions());
	const overview = overviewQuery.data;

	useEffect(() => {
		if (!error) return;
		toast.error(
			error === "delete_blocked"
				? "Your account can’t be deleted until you resolve the blockers below."
				: "That deletion link has already been used or has expired.",
		);
		onErrorShown();
	}, [error, onErrorShown]);

	return (
		<SettingsPage wide>
			<SettingsPageHeader title="Security" />

			{overviewQuery.isPending ? (
				<div className="grid gap-3 lg:grid-cols-12" aria-busy="true">
					<Skeleton className="h-96 rounded-2xl lg:col-span-7" />
					<Skeleton className="h-72 rounded-2xl lg:col-span-5" />
				</div>
			) : !overview ? (
				<PanelErrorState
					title="Couldn’t load your account"
					description="Something went wrong loading your security settings."
					retrying={overviewQuery.isFetching}
					onRetry={() => overviewQuery.refetch()}
				/>
			) : (
				<div className="grid items-start gap-3 lg:grid-cols-12">
					<div className="lg:col-span-7">
						<PasswordCard
							email={overview.email}
							hasPassword={overview.hasPassword}
						/>
					</div>
					<div className="lg:col-span-5">
						<DeleteAccountCard
							email={overview.email}
							hasPassword={overview.hasPassword}
							blockers={overview.deletionBlockers}
						/>
					</div>
				</div>
			)}
		</SettingsPage>
	);
}
