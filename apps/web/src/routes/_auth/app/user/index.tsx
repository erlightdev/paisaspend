import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Chip } from "@paisaspend/ui/components/chip";
import { Input } from "@paisaspend/ui/components/motion/input";
import { NumberTicker } from "@paisaspend/ui/components/motion/number-ticker";
import {
	Table,
	type TableColumn,
} from "@paisaspend/ui/components/motion/table";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, FolderKanban, LogOut, MailCheck, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import z from "zod";

import {
	PanelEmptyState,
	PanelErrorState,
	SplitPanelSkeleton,
} from "@/components/rbac/panel-state";
import { PermissionMatrix } from "@/components/rbac/permission-matrix";
import { StatusBadge } from "@/components/rbac/status-badge";
import { hasPerm, slugify } from "@/components/rbac/types";
import { useAppSelector, useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/app/user")({
	validateSearch: z.object({
		projectId: z.string().optional(),
	}),
	head: () => ({ meta: [{ title: "Workspace · PaisaSpend" }] }),
	component: UserDashboardPage,
});

function UserDashboardPage() {
	const queryClient = useQueryClient();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const appStore = useAppStore();
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const rbac = rbacQuery.data;
	const activeOrg = rbac?.activeOrganization ?? null;
	const storedProjectId = useAppSelector((s) =>
		activeOrg ? s.selectedProjectIdByOrg[activeOrg.id] : undefined,
	);
	const selectedProjectId = search.projectId ?? storedProjectId ?? null;

	const selectProject = (projectId: string) => {
		if (activeOrg) {
			appStore.actions.setSelectedProject(activeOrg.id, projectId);
		}
		navigate({ search: { projectId }, replace: true });
	};

	const [newOrgName, setNewOrgName] = useState("");
	const [newOrgSlug, setNewOrgSlug] = useState("");

	const [newProjName, setNewProjName] = useState("");
	const [newProjSlug, setNewProjSlug] = useState("");
	const [newProjDesc, setNewProjDesc] = useState("");

	const projectsQuery = useQuery({
		...orpc.projects.list.queryOptions({
			input: { organizationId: activeOrg?.id ?? "" },
		}),
		enabled: Boolean(activeOrg?.id) && activeOrg?.memberStatus !== "suspended",
	});

	const projectList = projectsQuery.data ?? [];
	const selectedProject = useMemo(
		() =>
			projectList.find((p) => p.id === selectedProjectId) ??
			projectList[0] ??
			null,
		[projectList, selectedProjectId],
	);

	const projectDetailQuery = useQuery({
		...orpc.projects.get.queryOptions({
			input: {
				organizationId: activeOrg?.id ?? "",
				projectId: selectedProject?.id ?? "",
			},
		}),
		enabled:
			Boolean(activeOrg?.id) &&
			Boolean(selectedProject?.id) &&
			activeOrg?.memberStatus !== "suspended",
	});

	const createOrgMutation = useMutation(
		orpc.organization.create.mutationOptions({
			onSuccess: (org) => {
				toast.success(`Created "${org.name}"`);
				setNewOrgName("");
				setNewOrgSlug("");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const acceptInviteMutation = useMutation(
		orpc.members.acceptInvitation.mutationOptions({
			onSuccess: () => {
				toast.success("Invitation accepted");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const rejectInviteMutation = useMutation(
		orpc.members.rejectInvitation.mutationOptions({
			onSuccess: () => {
				toast.success("Invitation declined");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const createProjectMutation = useMutation(
		orpc.projects.create.mutationOptions({
			onSuccess: (proj) => {
				toast.success(`Created "${proj.name}"`);
				setNewProjName("");
				setNewProjSlug("");
				setNewProjDesc("");
				selectProject(proj.id);
				queryClient.invalidateQueries({
					queryKey: orpc.projects.list.queryKey({
						input: { organizationId: activeOrg?.id ?? "" },
					}),
				});
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const leaveOrgMutation = useMutation(
		orpc.members.leave.mutationOptions({
			onSuccess: () => {
				toast.success("Left organization");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const projectTeam = projectDetailQuery.data?.members ?? [];
	type ProjectTeamRow = (typeof projectTeam)[number];

	const projectTeamColumns = useMemo<TableColumn<ProjectTeamRow>[]>(
		() => [
			{
				key: "userName",
				header: "Member",
				sortable: true,
				width: "1.4fr",
				cell: (pm) => (
					<div className="min-w-0">
						<div className="truncate font-medium">{pm.userName}</div>
						{pm.userEmail ? (
							<div className="text-muted-foreground truncate text-xs">
								{pm.userEmail}
							</div>
						) : null}
					</div>
				),
			},
			{
				key: "roles",
				header: "Roles",
				width: "1.4fr",
				cell: (pm) => (
					<div className="flex flex-wrap gap-1">
						{pm.roles.map((r) => (
							<StatusBadge
								key={r.id}
								tone="system"
								label={r.name}
								showIcon={false}
							/>
						))}
					</div>
				),
			},
		],
		[],
	);

	if (rbacQuery.isLoading) {
		return (
			<div className="grid gap-7" role="status" aria-busy="true">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="space-y-2">
						<Skeleton className="h-8 w-52 rounded-lg" />
						<div className="flex gap-2">
							<Skeleton className="h-6 w-28 rounded-full" />
							<Skeleton className="h-6 w-24 rounded-full" />
						</div>
					</div>
				</div>
				<SplitPanelSkeleton />
			</div>
		);
	}

	if (!rbac) {
		return (
			<PanelErrorState
				title="Unable to load workspace context"
				description="Could not retrieve your workspace memberships and permissions."
				retrying={rbacQuery.isFetching}
				onRetry={() => rbacQuery.refetch()}
			/>
		);
	}

	const canCreateProject =
		Boolean(activeOrg) &&
		!activeOrg?.isSupportSession &&
		hasPerm(activeOrg?.permissions, "projects.create");

	return (
		<div className="grid gap-7">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="grid min-w-0 gap-2">
					<h1 className="text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
						{activeOrg ? activeOrg.name : rbac.user.name}
					</h1>

					{activeOrg && (
						<div className="flex flex-wrap items-center gap-2">
							{activeOrg.roleSlugs.map((slug) => (
								<StatusBadge
									key={slug}
									tone={activeOrg.isSupportSession ? "support" : "system"}
									label={slug.replace(/_/g, " ")}
								/>
							))}
							{rbac.platform.roleSlugs.map((slug) => (
								<StatusBadge
									key={slug}
									tone="pending"
									label={`Platform: ${slug.replace(/_/g, " ")}`}
								/>
							))}
							<Chip
								badge={
									<span className="tabular-nums">
										<NumberTicker value={projectList.length} />
									</span>
								}
							>
								Projects
							</Chip>
							<Chip
								badge={<NumberTicker value={activeOrg.permissions.length} />}
							>
								Permissions
							</Chip>
						</div>
					)}
				</div>

				{activeOrg &&
					!activeOrg.isSupportSession &&
					!activeOrg.isOrganizationCreator &&
					rbac.organizations.filter((o) => !o.isSupportSession).length > 1 && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="cursor-pointer rounded-full"
							disabled={leaveOrgMutation.isPending}
							onClick={() =>
								leaveOrgMutation.mutate({ organizationId: activeOrg.id })
							}
						>
							<LogOut className="size-3.5" aria-hidden="true" />
							Leave org
						</Button>
					)}
			</div>

			{rbac.pendingInvitations.length > 0 && (
				<section id="invitations" aria-labelledby="invites-heading">
					<Card size="sm" tone="gold">
						<CardHeader>
							<CardTitle
								id="invites-heading"
								className="flex items-center gap-2 text-base"
							>
								<MailCheck className="size-4" aria-hidden="true" />
								Pending Invitations ({rbac.pendingInvitations.length})
							</CardTitle>
						</CardHeader>
						<CardContent className="divide-ink/12 divide-y">
							{rbac.pendingInvitations.map((inv) => (
								<div
									key={inv.id}
									className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
								>
									<div>
										<div className="font-heading font-bold">
											{inv.organizationName}
										</div>
										<div className="text-ink-muted text-xs">
											{inv.role} · By {inv.inviterName} · Exp{" "}
											{new Date(inv.expiresAt).toLocaleDateString()}
										</div>
									</div>
									<div className="flex gap-2">
										<Button
											type="button"
											size="xs"
											disabled={acceptInviteMutation.isPending}
											onClick={() =>
												acceptInviteMutation.mutate({ invitationId: inv.id })
											}
										>
											Accept
										</Button>
										<Button
											type="button"
											variant="outline"
											size="xs"
											disabled={rejectInviteMutation.isPending}
											onClick={() =>
												rejectInviteMutation.mutate({ invitationId: inv.id })
											}
										>
											Decline
										</Button>
									</div>
								</div>
							))}
						</CardContent>
					</Card>
				</section>
			)}

			{!activeOrg ? (
				<Card tone="soft">
					<CardHeader>
						<div className="flex items-center gap-3">
							<img
								src="/brand/paisaspend-pig.svg"
								alt=""
								width={44}
								height={44}
								className="size-11 shrink-0"
							/>
							<div>
								<CardTitle className="flex items-center gap-2 text-xl">
									<Building2 className="size-5" aria-hidden="true" />
									Create workspace
								</CardTitle>
								<CardDescription>
									Create an organization to manage members, roles, and projects.
								</CardDescription>
							</div>
						</div>
					</CardHeader>
					<CardContent>
						<form
							className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
							onSubmit={(e) => {
								e.preventDefault();
								if (!newOrgName.trim() || !newOrgSlug.trim()) return;
								createOrgMutation.mutate({
									name: newOrgName.trim(),
									slug: newOrgSlug.trim(),
								});
							}}
						>
							<Input
								id="first-org-name"
								label="Name"
								required
								placeholder="My Studio"
								value={newOrgName}
								onChange={(value) => {
									setNewOrgName(value);
									setNewOrgSlug(slugify(value));
								}}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "text-sm",
								}}
							/>
							<Input
								id="first-org-slug"
								label="Slug"
								required
								placeholder="my-studio"
								value={newOrgSlug}
								onChange={setNewOrgSlug}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "font-mono text-sm",
								}}
							/>
							<div className="flex items-end">
								<Button
									type="submit"
									size="sm"
									className="w-full rounded-full sm:w-auto"
									disabled={createOrgMutation.isPending}
								>
									<Plus className="size-4" />
									Create
								</Button>
							</div>
						</form>
					</CardContent>
				</Card>
			) : activeOrg.memberStatus === "suspended" ? (
				<Card size="sm" className="border-destructive/40">
					<CardHeader>
						<CardTitle className="text-destructive text-base">
							Membership Suspended
						</CardTitle>
						<CardDescription>
							Access in {activeOrg.name} is suspended until reactivated.
						</CardDescription>
					</CardHeader>
				</Card>
			) : (
				<>
					<section aria-labelledby="projects-heading" className="grid gap-4">
						<h2
							id="projects-heading"
							className="flex items-center gap-2 text-lg font-extrabold"
						>
							<FolderKanban className="size-5" aria-hidden="true" />
							Projects
						</h2>

						{canCreateProject && (
							<Card size="sm" tone="soft">
								<CardContent className="pt-4">
									<form
										className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto]"
										onSubmit={(e) => {
											e.preventDefault();
											if (!newProjName.trim() || !newProjSlug.trim()) return;
											createProjectMutation.mutate({
												organizationId: activeOrg.id,
												name: newProjName.trim(),
												slug: newProjSlug.trim(),
												description: newProjDesc.trim() || undefined,
											});
										}}
									>
										<Input
											id="user-proj-name"
											aria-label="Project name"
											required
											placeholder="Project name"
											value={newProjName}
											onChange={(value) => {
												setNewProjName(value);
												setNewProjSlug(slugify(value));
											}}
											classNames={{
												field: "h-10 bg-card",
												input: "text-sm",
											}}
										/>
										<Input
											aria-label="Project slug"
											required
											placeholder="project-slug"
											value={newProjSlug}
											onChange={setNewProjSlug}
											classNames={{
												field: "h-10 bg-card",
												input: "font-mono text-sm",
											}}
										/>
										<Input
											aria-label="Project description"
											placeholder="Description (optional)"
											value={newProjDesc}
											onChange={setNewProjDesc}
											classNames={{
												field: "h-10 bg-card",
												input: "text-sm",
											}}
										/>
										<Button
											type="submit"
											size="sm"
											className="rounded-full"
											disabled={createProjectMutation.isPending}
										>
											<Plus className="size-4" />
											New project
										</Button>
									</form>
								</CardContent>
							</Card>
						)}

						{projectsQuery.isLoading ? (
							<SplitPanelSkeleton />
						) : projectsQuery.isError ? (
							<PanelErrorState
								title="Unable to load projects"
								description="Could not retrieve your project assignments in this workspace."
								retrying={projectsQuery.isFetching}
								onRetry={() => projectsQuery.refetch()}
							/>
						) : projectList.length === 0 ? (
							<PanelEmptyState
								icon={FolderKanban}
								title="No projects assigned yet"
								description={
									canCreateProject
										? "Create your first project above to organize team roles and permissions."
										: "Ask an organization admin to assign you to a project."
								}
								actionLabel={
									canCreateProject ? "Focus project form" : undefined
								}
								onAction={
									canCreateProject
										? () => document.getElementById("user-proj-name")?.focus()
										: undefined
								}
							/>
						) : (
							<div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
								<div className="grid h-fit gap-2">
									{projectList.map((proj) => {
										const active = selectedProject?.id === proj.id;
										return (
											<button
												key={proj.id}
												type="button"
												onClick={() => selectProject(proj.id)}
												className={cn(
													"border-border bg-background/70 flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3.5 text-left transition-[transform,background-color,border-color] duration-140 ease-out motion-safe:active:scale-[0.985]",
													active
														? "border-ring bg-secondary shadow-soft"
														: "hover:bg-muted/50",
												)}
											>
												<div className="min-w-0">
													<div className="font-heading truncate text-sm font-bold">
														{proj.name}
													</div>
													<div className="text-muted-foreground truncate text-xs">
														{proj.roleSlugs.length > 0
															? proj.roleSlugs.join(", ")
															: "Inherited"}
													</div>
												</div>
												<StatusBadge
													tone={
														proj.status === "archived" ? "archived" : "active"
													}
													label={proj.status}
													showIcon={false}
												/>
											</button>
										);
									})}
								</div>

								{selectedProject && (
									<Card size="sm">
										<CardHeader>
											<CardTitle className="text-base">
												{selectedProject.name}
											</CardTitle>
											<CardDescription>
												{selectedProject.description ? (
													<>
														{selectedProject.description} ·{" "}
														<code className="font-mono text-xs">
															/{selectedProject.slug}
														</code>
													</>
												) : (
													<code className="font-mono text-xs">
														/{selectedProject.slug}
													</code>
												)}
											</CardDescription>
										</CardHeader>
										<CardContent className="grid gap-4">
											<PermissionMatrix
												scope="project"
												catalog={rbac.permissionCatalog}
												selectedKeys={selectedProject.permissions}
												caption={`Permissions for ${selectedProject.name}`}
											/>

											{projectTeam.length > 0 && (
												<div className="grid gap-2">
													<div className="text-muted-foreground text-xs font-semibold">
														Team (
														<span className="tabular-nums">
															{projectTeam.length}
														</span>
														)
													</div>
													<Table
														data={projectTeam}
														columns={projectTeamColumns}
														getRowId={(pm) => pm.id}
														rowHeight={56}
														height={Math.min(
															320,
															Math.max(150, projectTeam.length * 56 + 52),
														)}
														emptyState="No explicit project members assigned."
														className="rounded-xl"
													/>
												</div>
											)}
										</CardContent>
									</Card>
								)}
							</div>
						)}
					</section>

					<section aria-labelledby="access-heading" className="grid gap-3">
						<h2 id="access-heading" className="text-lg font-extrabold">
							Permissions
						</h2>
						<PermissionMatrix
							scope="organization"
							catalog={rbac.permissionCatalog}
							selectedKeys={activeOrg.permissions}
							caption={`Organization permissions in ${activeOrg.name}`}
						/>
					</section>
				</>
			)}
		</div>
	);
}
