import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	MultiSelect,
	MultiSelectContent,
	MultiSelectEmpty,
	MultiSelectInput,
	MultiSelectItem,
	MultiSelectList,
	MultiSelectTrigger,
	MultiSelectValue,
} from "@paisaspend/ui/components/motion/multi-select";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import {
	Table,
	type TableColumn,
} from "@paisaspend/ui/components/motion/table";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderKanban, FolderPlus, Trash2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useAppSelector, useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import {
	PanelEmptyState,
	PanelErrorState,
	SplitPanelSkeleton,
} from "./panel-state";
import { StatusBadge } from "./status-badge";
import { hasPerm, slugify } from "./types";

export function AdminProjectsPanel({
	organizationId,
	orgPermissions,
	isReadOnlySupport,
	searchProjectId,
	onProjectChange,
}: {
	organizationId: string;
	orgPermissions: readonly string[];
	isReadOnlySupport: boolean;
	searchProjectId?: string;
	onProjectChange?: (projectId: string | undefined) => void;
}) {
	const queryClient = useQueryClient();
	const appStore = useAppStore();
	const storedProjectId = useAppSelector(
		(s) => s.selectedProjectIdByOrg[organizationId],
	);
	const selectedProjectId = searchProjectId ?? storedProjectId ?? null;

	const selectProject = (projectId: string | null) => {
		appStore.actions.setSelectedProject(organizationId, projectId);
		onProjectChange?.(projectId ?? undefined);
	};
	const canCreateProject =
		!isReadOnlySupport && hasPerm(orgPermissions, "projects.create");
	const canReadMembers = hasPerm(orgPermissions, "organization.members.read");
	const canReadRoles = hasPerm(orgPermissions, "organization.roles.read");

	const projectsQuery = useQuery(
		orpc.projects.list.queryOptions({ input: { organizationId } }),
	);
	const membersQuery = useQuery({
		...orpc.members.list.queryOptions({ input: { organizationId } }),
		enabled: canReadMembers,
	});
	const projectRolesQuery = useQuery({
		...orpc.roles.list.queryOptions({
			input: { scope: "project", organizationId },
		}),
		enabled: canReadRoles,
	});

	const [name, setName] = useState("");
	const [slug, setSlug] = useState("");
	const [description, setDescription] = useState("");

	const [memberUserId, setMemberUserId] = useState("");
	const [memberRoleIds, setMemberRoleIds] = useState<string[]>([
		"sys:project:project_member",
	]);
	const [deleteProjectTarget, setDeleteProjectTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const projectList = projectsQuery.data ?? [];
	const activeProject = useMemo(
		() =>
			projectList.find((p) => p.id === selectedProjectId) ??
			projectList[0] ??
			null,
		[projectList, selectedProjectId],
	);

	const projectDetailQuery = useQuery({
		...orpc.projects.get.queryOptions({
			input: {
				organizationId,
				projectId: activeProject?.id ?? "",
			},
		}),
		enabled: Boolean(activeProject?.id),
	});

	const invalidate = () => {
		queryClient.invalidateQueries({
			queryKey: orpc.projects.list.queryKey({ input: { organizationId } }),
		});
		if (activeProject?.id) {
			queryClient.invalidateQueries({
				queryKey: orpc.projects.get.queryKey({
					input: { organizationId, projectId: activeProject.id },
				}),
			});
		}
	};

	const createMutation = useMutation(
		orpc.projects.create.mutationOptions({
			onSuccess: (proj) => {
				toast.success(`Project "${proj.name}" created`);
				setName("");
				setSlug("");
				setDescription("");
				selectProject(proj.id);
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const updateMutation = useMutation(
		orpc.projects.update.mutationOptions({
			onSuccess: () => {
				toast.success("Project updated");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const deleteMutation = useMutation(
		orpc.projects.delete.mutationOptions({
			onSuccess: () => {
				toast.success("Project deleted");
				setDeleteProjectTarget(null);
				selectProject(null);
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const assignMemberMutation = useMutation(
		orpc.projects.assignMemberRoles.mutationOptions({
			onSuccess: () => {
				toast.success("Project member roles saved");
				setMemberUserId("");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const removeMemberMutation = useMutation(
		orpc.projects.removeMember.mutationOptions({
			onSuccess: () => {
				toast.success("Member removed from project");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const orgActiveMembers = (membersQuery.data?.members ?? []).filter(
		(m) => m.status === "active",
	);
	const projectRoles = projectRolesQuery.data ?? [];
	const detail = projectDetailQuery.data;
	const detailPerms = detail?.permissions ?? activeProject?.permissions ?? [];
	const canManageProjMembers =
		!isReadOnlySupport && hasPerm(detailPerms, "projects.members.manage");
	const canArchiveProj =
		!isReadOnlySupport && hasPerm(detailPerms, "projects.archive");
	const canDeleteProj =
		!isReadOnlySupport && hasPerm(detailPerms, "projects.delete");

	const projMembers = detail?.members ?? [];
	type ProjectMemberRow = (typeof projMembers)[number];

	const projectMemberColumns = useMemo<TableColumn<ProjectMemberRow>[]>(
		() => [
			{
				key: "userName",
				header: "Project Member",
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
				header: "Project Roles",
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
			{
				key: "actions",
				header: "Action",
				align: "right",
				width: "120px",
				cell: (pm) =>
					canManageProjMembers && activeProject ? (
						<Button
							type="button"
							variant="destructive"
							size="xs"
							disabled={removeMemberMutation.isPending}
							onClick={() =>
								removeMemberMutation.mutate({
									organizationId,
									projectId: activeProject.id,
									userId: pm.userId,
								})
							}
						>
							Remove
						</Button>
					) : null,
			},
		],
		[activeProject, canManageProjMembers, organizationId, removeMemberMutation],
	);

	if (projectsQuery.isLoading) {
		return <SplitPanelSkeleton />;
	}

	if (projectsQuery.isError) {
		return (
			<PanelErrorState
				title="Unable to load projects"
				description="Could not fetch organization projects."
				retrying={projectsQuery.isFetching}
				onRetry={() => projectsQuery.refetch()}
			/>
		);
	}

	return (
		<div className="grid gap-6">
			{canCreateProject && (
				<Card size="sm" tone="soft">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-base">
							<FolderPlus className="size-4" aria-hidden="true" />
							Create project
						</CardTitle>
					</CardHeader>
					<CardContent>
						<form
							className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto]"
							onSubmit={(e) => {
								e.preventDefault();
								if (!name.trim() || !slug.trim()) return;
								createMutation.mutate({
									organizationId,
									name: name.trim(),
									slug: slug.trim(),
									description: description.trim() || undefined,
								});
							}}
						>
							<Input
								id="proj-name"
								label="Project name"
								required
								placeholder="Q4 Family Budget"
								value={name}
								onChange={(value) => {
									setName(value);
									setSlug(slugify(value));
								}}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "text-sm",
								}}
							/>
							<Input
								id="proj-slug"
								label="Slug"
								required
								placeholder="q4-family-budget"
								value={slug}
								onChange={setSlug}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "font-mono text-sm",
								}}
							/>
							<Input
								id="proj-desc"
								label="Description"
								placeholder="Shared expenses and monthly goals"
								value={description}
								onChange={setDescription}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "text-sm",
								}}
							/>
							<div className="flex items-end">
								<Button
									type="submit"
									size="sm"
									className="w-full rounded-full md:w-auto"
									disabled={createMutation.isPending}
								>
									Create
								</Button>
							</div>
						</form>
					</CardContent>
				</Card>
			)}

			{projectList.length === 0 ? (
				<PanelEmptyState
					icon={FolderKanban}
					title="No projects in this workspace"
					description={
						canCreateProject
							? "Create your first project above to organize team access and role boundaries."
							: "Projects appear here once an organization admin creates or assigns one to you."
					}
					actionLabel={canCreateProject ? "Focus project form" : undefined}
					onAction={
						canCreateProject
							? () => {
									document.getElementById("proj-name")?.focus();
								}
							: undefined
					}
				/>
			) : (
				<div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
					<Card size="sm" className="h-fit">
						<CardHeader>
							<CardTitle className="text-sm">
								Projects (
								<span className="tabular-nums">{projectList.length}</span>)
							</CardTitle>
						</CardHeader>
						<CardContent className="grid gap-1.5">
							{projectList.map((proj) => {
								const isSelected = activeProject?.id === proj.id;
								return (
									<button
										key={proj.id}
										type="button"
										onClick={() => selectProject(proj.id)}
										className={cn(
											"flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-sm transition-[transform,background-color,border-color] duration-140 ease-out motion-safe:active:scale-[0.985]",
											isSelected
												? "border-ring bg-secondary font-semibold"
												: "hover:bg-muted border-transparent",
										)}
									>
										<div className="min-w-0">
											<div className="truncate">{proj.name}</div>
											<div className="text-muted-foreground truncate font-mono text-[11px]">
												/{proj.slug}
											</div>
										</div>
										<StatusBadge
											tone={proj.status === "archived" ? "archived" : "active"}
											label={proj.status}
											showIcon={false}
										/>
									</button>
								);
							})}
						</CardContent>
					</Card>

					{activeProject && (
						<Card size="sm">
							<CardHeader>
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div>
										<CardTitle className="text-base">
											{activeProject.name}
										</CardTitle>
										<p className="text-muted-foreground mt-1 text-xs">
											{activeProject.description || "No description"} ·{" "}
											<code className="font-mono">{activeProject.id}</code>
										</p>
									</div>
									<div className="flex flex-wrap gap-2">
										{canArchiveProj && (
											<Button
												type="button"
												variant="outline"
												size="xs"
												disabled={updateMutation.isPending}
												onClick={() =>
													updateMutation.mutate({
														organizationId,
														projectId: activeProject.id,
														name: activeProject.name,
														status:
															activeProject.status === "active"
																? "archived"
																: "active",
													})
												}
											>
												{activeProject.status === "active"
													? "Archive"
													: "Restore"}
											</Button>
										)}
										{canDeleteProj && (
											<Button
												type="button"
												variant="destructive"
												size="xs"
												onClick={() =>
													setDeleteProjectTarget({
														id: activeProject.id,
														name: activeProject.name,
													})
												}
											>
												<Trash2 className="size-3" />
												Delete
											</Button>
										)}
									</div>
								</div>
							</CardHeader>
							<CardContent className="grid gap-5">
								{canManageProjMembers && (
									<form
										className="border-border bg-muted/30 grid gap-3 rounded-xl border p-4"
										onSubmit={(e) => {
											e.preventDefault();
											if (!memberUserId || memberRoleIds.length === 0) return;
											assignMemberMutation.mutate({
												organizationId,
												projectId: activeProject.id,
												userId: memberUserId,
												roleIds: memberRoleIds,
											});
										}}
									>
										<div className="flex items-center gap-2 text-xs font-semibold">
											<UserPlus className="size-3.5" aria-hidden="true" />
											Assign organization member to project
										</div>
										<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
											<Select
												value={memberUserId}
												onValueChange={setMemberUserId}
											>
												<SelectTrigger
													aria-label="Select organization member"
													className="bg-card h-10"
												>
													<SelectValue placeholder="Select active org member…" />
												</SelectTrigger>
												<SelectContent className="bg-card z-30">
													{orgActiveMembers.map((m) => (
														<SelectItem key={m.userId} value={m.userId}>
															{`${m.userName} (${m.userEmail})`}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<Button
												type="submit"
												size="sm"
												className="rounded-full"
												disabled={
													!memberUserId ||
													memberRoleIds.length === 0 ||
													assignMemberMutation.isPending
												}
											>
												Assign roles
											</Button>
										</div>
										{projectRoles.length > 0 && (
											<div className="flex flex-col gap-1.5">
												<span className="text-foreground px-1 text-xs font-semibold">
													Project roles
												</span>
												<MultiSelect
													value={memberRoleIds}
													onValueChange={setMemberRoleIds}
												>
													<MultiSelectTrigger className="bg-card min-h-10">
														<MultiSelectValue placeholder="Select project roles…" />
														<MultiSelectInput aria-label="Filter project roles" />
													</MultiSelectTrigger>
													<MultiSelectContent className="bg-card">
														<MultiSelectList ariaLabel="Project roles checklist">
															{projectRoles.map((role) => (
																<MultiSelectItem
																	key={role.id}
																	value={role.id}
																	textValue={role.name}
																>
																	{role.name}
																</MultiSelectItem>
															))}
															<MultiSelectEmpty>
																No matching project roles.
															</MultiSelectEmpty>
														</MultiSelectList>
													</MultiSelectContent>
												</MultiSelect>
											</div>
										)}
									</form>
								)}

								<Table
									data={projMembers}
									columns={projectMemberColumns}
									getRowId={(pm) => pm.id}
									rowHeight={58}
									height={Math.min(
										360,
										Math.max(160, projMembers.length * 58 + 52),
									)}
									emptyState="No explicit project members assigned yet."
									className="rounded-xl"
								/>
							</CardContent>
						</Card>
					)}
				</div>
			)}

			<ConfirmDialog
				open={Boolean(deleteProjectTarget)}
				title="Delete project?"
				description={`Permanently delete "${deleteProjectTarget?.name ?? ""}" and all its project memberships?`}
				confirmLabel="Delete project"
				destructive
				busy={deleteMutation.isPending}
				onClose={() => setDeleteProjectTarget(null)}
				onConfirm={() => {
					if (!deleteProjectTarget) return;
					deleteMutation.mutate({
						organizationId,
						projectId: deleteProjectTarget.id,
					});
				}}
			/>
		</div>
	);
}
