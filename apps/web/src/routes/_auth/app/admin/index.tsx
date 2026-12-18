import { NumberTicker } from "@paisaspend/ui/components/motion/number-ticker";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Building2 } from "lucide-react";

import { PanelErrorState } from "@/components/rbac/panel-state";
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

	const platform = platformOverviewQuery.data;
	const stat = (value: number, label: string) => (
		<div className="rounded-2xl bg-white/45 px-3.5 py-3 ring-1 ring-white/50">
			<div className="font-heading text-2xl font-extrabold tracking-tight tabular-nums">
				<NumberTicker value={value} />
			</div>
			<div className="text-ink/75 mt-0.5 text-[11px] font-semibold">
				{label}
			</div>
		</div>
	);

	return (
		<div className="grid gap-3 md:grid-cols-2">
			{/* Lime hero: the active workspace */}
			<section className="tone-bright bg-lime text-ink flex flex-col justify-between gap-4 rounded-2xl p-5">
				<div className="flex items-start justify-between gap-3">
					<div className="min-w-0">
						<span className="text-ink/65 text-[11px] font-extrabold tracking-[0.12em] uppercase">
							Active workspace
						</span>
						<p className="font-heading mt-0.5 truncate text-xl font-extrabold tracking-tight">
							{activeOrg?.name ?? "No workspace"}
						</p>
					</div>
					<span
						aria-hidden="true"
						className="bg-ink/10 grid size-9 shrink-0 place-items-center rounded-xl"
					>
						<Building2 className="size-4" />
					</span>
				</div>
				<div className="grid grid-cols-2 gap-2.5">
					{stat(orgPerms.length, "Org permissions")}
					{stat(
						rbac.organizations.length,
						rbac.organizations.length === 1 ? "Workspace" : "Workspaces",
					)}
				</div>
			</section>

			{/* Plum card: platform scope */}
			<section className="tone-ink bg-ink relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 text-white dark:ring-1 dark:ring-white/8">
				<div
					aria-hidden="true"
					className="bg-pink-deep/25 pointer-events-none absolute -top-12 -right-12 size-40 rounded-full blur-3xl"
				/>
				<div
					aria-hidden="true"
					className="bg-gold/15 pointer-events-none absolute -bottom-12 -left-10 size-36 rounded-full blur-3xl"
				/>
				<div className="relative">
					<span className="text-[11px] font-extrabold tracking-[0.12em] text-white/60 uppercase">
						Platform
					</span>
					{rbac.platform.canAccessPlatformAdmin ? (
						platformOverviewQuery.isLoading ? (
							<div className="mt-3 grid grid-cols-3 gap-2.5" role="status">
								<Skeleton className="h-14 rounded-2xl bg-white/10" />
								<Skeleton className="h-14 rounded-2xl bg-white/10" />
								<Skeleton className="h-14 rounded-2xl bg-white/10" />
							</div>
						) : platformOverviewQuery.isError ? (
							<div className="mt-4">
								<PanelErrorState
									title="Platform totals unavailable"
									description="Could not load platform totals."
									retrying={platformOverviewQuery.isFetching}
									onRetry={() => platformOverviewQuery.refetch()}
								/>
							</div>
						) : platform ? (
							<dl className="mt-3 grid grid-cols-3 gap-2.5">
								{(
									[
										["Organizations", platform.organizations],
										["Users", platform.users],
										["Projects", platform.projects],
									] as const
								).map(([label, value]) => (
									<div
										key={label}
										className="rounded-2xl bg-white/8 px-3.5 py-3"
									>
										<dd className="font-heading text-2xl font-extrabold tabular-nums">
											<NumberTicker value={value} />
										</dd>
										<dt className="mt-0.5 text-[11px] font-semibold text-white/65">
											{label}
										</dt>
									</div>
								))}
							</dl>
						) : null
					) : (
						<p className="mt-1 text-sm leading-relaxed text-white/75">
							Scoped to{" "}
							<strong className="font-bold text-white">
								{activeOrg?.name ?? "your workspace"}
							</strong>
							.
						</p>
					)}
				</div>
			</section>
		</div>
	);
}
