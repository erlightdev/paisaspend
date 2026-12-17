import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";

import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { PasswordCard } from "@/components/account/password-card";
import { PanelErrorState } from "@/components/rbac/panel-state";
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
		<div className="grid max-w-2xl gap-4">
			<div className="grid gap-1">
				<h2 className="text-2xl font-extrabold tracking-tight">Security</h2>
				<p className="text-muted-foreground text-sm">
					Your password and your account.
				</p>
			</div>

			{overviewQuery.isPending ? (
				<div className="grid gap-6" aria-busy="true">
					<Skeleton className="h-48 rounded-2xl" />
					<Skeleton className="h-40 rounded-2xl" />
				</div>
			) : !overview ? (
				<PanelErrorState
					title="Couldn’t load your account"
					description="Something went wrong loading your security settings."
					retrying={overviewQuery.isFetching}
					onRetry={() => overviewQuery.refetch()}
				/>
			) : (
				<>
					<PasswordCard
						email={overview.email}
						hasPassword={overview.hasPassword}
					/>
					<DeleteAccountCard
						email={overview.email}
						hasPassword={overview.hasPassword}
						blockers={overview.deletionBlockers}
					/>
				</>
			)}
		</div>
	);
}
