import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import z from "zod";
import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { PasswordCard } from "@/components/account/password-card";
import { SessionsCard } from "@/components/account/sessions-card";
import { TwoFactorCard } from "@/components/account/two-factor-card";
import { PanelErrorState } from "@/components/rbac/panel-state";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/app/account")({
	validateSearch: z.object({ error: z.string().optional() }),
	head: () => ({ meta: [{ title: "Account security · PaisaSpend" }] }),
	component: AccountSecurityPage,
});

function AccountSecurityPage() {
	const { error } = Route.useSearch();
	const navigate = Route.useNavigate();
	const overviewQuery = useQuery(orpc.account.overview.queryOptions());
	const overview = overviewQuery.data;

	useEffect(() => {
		if (!error) return;
		toast.error(
			error === "delete_blocked"
				? "Your account can’t be deleted until you resolve the blockers below."
				: "That deletion link has already been used or has expired.",
		);
		navigate({ search: {}, replace: true });
	}, [error, navigate]);

	return (
		<div className="grid max-w-3xl gap-6">
			<div className="grid gap-1">
				<h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
					Account security
				</h1>
				<p className="text-muted-foreground">
					Your password, the devices you’re logged in on, and your account.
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
					<TwoFactorCard
						enabled={overview.twoFactorEnabled}
						hasPassword={overview.hasPassword}
					/>
					<SessionsCard />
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
