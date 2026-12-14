import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/motion/input";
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Ban,
	Headphones,
	Plus,
	Search,
	Settings2,
	UserCheck,
	UserPlus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
	type PlatformSubTab,
	useAppSelector,
	useAppStore,
} from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { PanelErrorState, TableSkeleton } from "./panel-state";
import { PlatformOrgDialog } from "./platform-org-dialog";
import { PlatformUserDialog } from "./platform-user-dialog";
import { StatusBadge } from "./status-badge";
import { hasPerm } from "./types";

export function AdminPlatformPanel({
	platformPermissions,
	isPlatformOwner,
	currentUserId,
	searchTab,
	onTabChange,
}: {
	platformPermissions: readonly string[];
	isPlatformOwner: boolean;
	currentUserId: string;
	searchTab?: PlatformSubTab;
	onTabChange?: (tab: PlatformSubTab) => void;
}) {
	const queryClient = useQueryClient();
	const appStore = useAppStore();
	const storedTab = useAppSelector((s) => s.platformTab);
	const canReadOrgs = hasPerm(
		platformPermissions,
		"platform.organizations.read",
	);
	const canCreateOrgs = hasPerm(
		platformPermissions,
		"platform.organizations.create",
	);
	const canUpdateOrgs = hasPerm(
		platformPermissions,
		"platform.organizations.update",
	);
	const canSuspendOrgs = hasPerm(
		platformPermissions,
		"platform.organizations.suspend",
	);
	const canDeleteOrgs = hasPerm(
		platformPermissions,
		"platform.organizations.delete",
	);
	const canReadUsers = hasPerm(platformPermissions, "platform.users.read");
	const canCreateUsers = hasPerm(platformPermissions, "platform.users.create");
	const canUpdateUsers = hasPerm(platformPermissions, "platform.users.update");
	const canDeleteUsers = hasPerm(platformPermissions, "platform.users.delete");
	const canBanUsers = hasPerm(platformPermissions, "platform.users.ban");
	const canReadRoles = hasPerm(platformPermissions, "platform.roles.read");
	const canSupport = hasPerm(platformPermissions, "platform.support.access");

	const orgsQuery = useQuery({
		...orpc.platform.listOrganizations.queryOptions(),
		enabled: canReadOrgs,
	});
	const usersQuery = useQuery({
		...orpc.platform.listUsers.queryOptions(),
		enabled: canReadUsers,
	});
	const platformRolesQuery = useQuery({
		...orpc.roles.list.queryOptions({ input: { scope: "platform" } }),
		enabled: canReadRoles,
	});
	const supportSessionsQuery = useQuery({
		...orpc.platform.listSupportSessions.queryOptions(),
		enabled: canSupport || hasPerm(platformPermissions, "platform.audit.read"),
	});

	// Filter & search state
	const [orgSearch, setOrgSearch] = useState("");
	const [orgStatusFilter, setOrgStatusFilter] = useState<
		"all" | "active" | "suspended" | "archived"
	>("all");
	const [userSearch, setUserSearch] = useState("");
	const [userFilter, setUserFilter] = useState<
		"all" | "staff" | "banned" | "pending"
	>("all");

	// Dialog state
	const [orgDialogState, setOrgDialogState] = useState<{
		open: boolean;
		mode: "create" | "manage";
		organizationId: string | null;
	}>({ open: false, mode: "create", organizationId: null });

	const [userDialogState, setUserDialogState] = useState<{
		open: boolean;
		mode: "create" | "manage";
		userId: string | null;
	}>({ open: false, mode: "create", userId: null });

	const [supportOrg, setSupportOrg] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [supportReason, setSupportReason] = useState("");
	const [supportDuration, setSupportDuration] = useState(60);

	const requestedTab = searchTab ?? storedTab;
	const activeTab: PlatformSubTab =
		(requestedTab === "orgs" && canReadOrgs) ||
		(requestedTab === "users" && canReadUsers) ||
		(requestedTab === "sessions" &&
			(canSupport || hasPerm(platformPermissions, "platform.audit.read")))
			? requestedTab
			: canReadOrgs
				? "orgs"
				: canReadUsers
					? "users"
					: "sessions";

	const handleTabChange = (nextTab: PlatformSubTab) => {
		appStore.actions.setPlatformTab(nextTab);
		onTabChange?.(nextTab);
	};

	const invalidate = () => {
		queryClient.invalidateQueries({ queryKey: orpc.rbac.context.queryKey() });
		queryClient.invalidateQueries({
			queryKey: orpc.platform.overview.queryKey(),
		});
		queryClient.invalidateQueries({
			queryKey: orpc.platform.listOrganizations.queryKey(),
		});
		queryClient.invalidateQueries({
			queryKey: orpc.platform.listUsers.queryKey(),
		});
		queryClient.invalidateQueries({
			queryKey: orpc.platform.listSupportSessions.queryKey(),
		});
	};

	const orgStatusMutation = useMutation(
		orpc.platform.updateOrganizationStatus.mutationOptions({
			onSuccess: () => {
				toast.success("Organization status updated");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const startSupportMutation = useMutation(
		orpc.platform.startSupportSession.mutationOptions({
			onSuccess: () => {
				toast.success(
					"Audited support session started (read-only tenant access active)",
				);
				setSupportOrg(null);
				setSupportReason("");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const endSupportMutation = useMutation(
		orpc.platform.endSupportSession.mutationOptions({
			onSuccess: () => {
				toast.success("Support session ended");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const banMutation = useMutation(
		orpc.platform.setUserBanStatus.mutationOptions({
			onSuccess: () => {
				toast.success("User ban status updated");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const assignablePlatformRoles = (platformRolesQuery.data ?? []).filter(
		(r) => r.slug !== "platform_owner" || isPlatformOwner,
	);
	const canReadSessions =
		canSupport || hasPerm(platformPermissions, "platform.audit.read");

	const orgs = orgsQuery.data ?? [];
	const users = usersQuery.data ?? [];
	const sessions = supportSessionsQuery.data ?? [];

	const filteredOrgs = useMemo(() => {
		const q = orgSearch.trim().toLowerCase();
		return orgs.filter((o) => {
			if (orgStatusFilter !== "all" && o.status !== orgStatusFilter) {
				return false;
			}
			if (!q) return true;
			return (
				o.name.toLowerCase().includes(q) ||
				o.slug.toLowerCase().includes(q) ||
				(o.creatorEmail?.toLowerCase().includes(q) ?? false)
			);
		});
	}, [orgSearch, orgStatusFilter, orgs]);

	const filteredUsers = useMemo(() => {
		const q = userSearch.trim().toLowerCase();
		return users.filter((u) => {
			if (userFilter === "staff" && u.platformRoles.length === 0) return false;
			if (userFilter === "banned" && !u.banned) return false;
			if (userFilter === "pending" && u.onboardingCompletedAt !== null) {
				return false;
			}
			if (!q) return true;
			return (
				u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
			);
		});
	}, [userFilter, userSearch, users]);

	const managedUser = useMemo(
		() => users.find((u) => u.id === userDialogState.userId) ?? null,
		[userDialogState.userId, users],
	);

	type OrgRow = (typeof orgs)[number];
	type UserRow = (typeof users)[number];
	type SessionRow = (typeof sessions)[number];

	const orgColumns = useMemo<TableColumn<OrgRow>[]>(
		() => [
			{
				key: "name",
				header: "Organization",
				sortable: true,
				width: "1.6fr",
				cell: (o) => (
					<div className="min-w-0">
						<div className="truncate font-semibold">{o.name}</div>
						<div className="text-muted-foreground truncate text-xs">
							<span className="font-mono">/{o.slug}</span>
							{o.creatorName ? ` · Owner: ${o.creatorName}` : ""}
						</div>
					</div>
				),
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				width: "120px",
				cell: (o) => (
					<StatusBadge
						tone={
							o.status === "suspended"
								? "suspended"
								: o.status === "archived"
									? "archived"
									: "active"
						}
						label={o.status}
					/>
				),
			},
			{
				key: "memberCount",
				header: "Members",
				sortable: true,
				width: "90px",
				cell: (o) => <span className="tabular-nums">{o.memberCount}</span>,
			},
			{
				key: "projectCount",
				header: "Projects",
				sortable: true,
				width: "90px",
				cell: (o) => <span className="tabular-nums">{o.projectCount}</span>,
			},
			{
				key: "actions",
				header: "Governance",
				align: "right",
				width: "310px",
				cell: (o) => (
					<div className="flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
						{(canUpdateOrgs || canDeleteOrgs) && (
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() =>
									setOrgDialogState({
										open: true,
										mode: "manage",
										organizationId: o.id,
									})
								}
								className="cursor-pointer"
							>
								<Settings2 className="size-3" />
								Manage
							</Button>
						)}
						{canSupport && (
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() => setSupportOrg({ id: o.id, name: o.name })}
								className="cursor-pointer"
							>
								<Headphones className="size-3" />
								Support
							</Button>
						)}
						{canSuspendOrgs && (
							<Button
								type="button"
								variant="outline"
								size="xs"
								disabled={orgStatusMutation.isPending}
								onClick={() =>
									orgStatusMutation.mutate({
										organizationId: o.id,
										status: o.status === "suspended" ? "active" : "suspended",
									})
								}
								className="cursor-pointer"
							>
								{o.status === "suspended" ? "Reactivate" : "Suspend"}
							</Button>
						)}
					</div>
				),
			},
		],
		[
			canDeleteOrgs,
			canSupport,
			canSuspendOrgs,
			canUpdateOrgs,
			orgStatusMutation,
		],
	);

	const userColumns = useMemo<TableColumn<UserRow>[]>(
		() => [
			{
				key: "name",
				header: "User",
				sortable: true,
				width: "1.5fr",
				cell: (u) => {
					const isSelf = u.id === currentUserId;
					return (
						<div className="min-w-0">
							<div className="truncate font-semibold">
								{u.name || u.email}{" "}
								{isSelf && (
									<span className="text-muted-foreground text-xs font-normal">
										(you)
									</span>
								)}
							</div>
							<div className="text-muted-foreground truncate text-xs">
								{u.email}
								{!u.onboardingCompletedAt ? " · Pending onboarding" : ""}
							</div>
						</div>
					);
				},
			},
			{
				key: "platformRoles",
				header: "Platform Roles",
				width: "1.2fr",
				cell: (u) =>
					u.platformRoles.length === 0 ? (
						<span className="text-muted-foreground text-xs">Standard user</span>
					) : (
						<div className="flex flex-wrap gap-1">
							{u.platformRoles.map((r) => (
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
				key: "organizationCount",
				header: "Orgs",
				sortable: true,
				width: "75px",
				cell: (u) => (
					<span className="tabular-nums">{u.organizationCount}</span>
				),
			},
			{
				key: "banned",
				header: "Account",
				sortable: true,
				width: "115px",
				cell: (u) => (
					<StatusBadge
						tone={u.banned ? "suspended" : "active"}
						label={u.banned ? "banned" : "active"}
					/>
				),
			},
			{
				key: "actions",
				header: "Actions",
				align: "right",
				width: "210px",
				cell: (u) => {
					const isSelf = u.id === currentUserId;
					const targetIsOwner = u.platformRoles.some(
						(r) => r.slug === "platform_owner",
					);
					const canEditTarget = !targetIsOwner || isPlatformOwner;

					return (
						<div className="flex flex-wrap justify-end gap-1.5">
							{(canUpdateUsers || canDeleteUsers) && canEditTarget && (
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={() =>
										setUserDialogState({
											open: true,
											mode: "manage",
											userId: u.id,
										})
									}
									className="cursor-pointer"
								>
									<Settings2 className="size-3" />
									Manage
								</Button>
							)}
							{canBanUsers && canEditTarget && !isSelf && (
								<Button
									type="button"
									variant={u.banned ? "outline" : "destructive"}
									size="xs"
									disabled={banMutation.isPending}
									onClick={() =>
										banMutation.mutate({
											userId: u.id,
											banned: !u.banned,
										})
									}
									className="cursor-pointer"
								>
									{u.banned ? (
										<>
											<UserCheck className="size-3" />
											Unban
										</>
									) : (
										<>
											<Ban className="size-3" />
											Ban
										</>
									)}
								</Button>
							)}
						</div>
					);
				},
			},
		],
		[
			banMutation,
			canBanUsers,
			canDeleteUsers,
			canUpdateUsers,
			currentUserId,
			isPlatformOwner,
		],
	);

	const sessionColumns = useMemo<TableColumn<SessionRow>[]>(
		() => [
			{
				key: "organizationName",
				header: "Session",
				sortable: true,
				width: "1.8fr",
				cell: (ss) => (
					<div className="min-w-0">
						<div className="truncate font-semibold">
							{ss.platformUserName} → {ss.organizationName}
						</div>
						<div className="text-muted-foreground truncate text-xs">
							Reason: {ss.reason} · Expires{" "}
							{new Date(ss.expiresAt).toLocaleString()}
						</div>
					</div>
				),
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				width: "160px",
				cell: (ss) => {
					const isActive =
						ss.status === "active" &&
						new Date(ss.expiresAt).getTime() > Date.now();
					return (
						<StatusBadge
							tone={isActive ? "support" : "archived"}
							label={isActive ? "Active read-only" : ss.status}
						/>
					);
				},
			},
			{
				key: "actions",
				header: "Action",
				align: "right",
				width: "110px",
				cell: (ss) => {
					const isActive =
						ss.status === "active" &&
						new Date(ss.expiresAt).getTime() > Date.now();
					return isActive && ss.platformUserId === currentUserId ? (
						<Button
							type="button"
							variant="outline"
							size="xs"
							disabled={endSupportMutation.isPending}
							onClick={() =>
								endSupportMutation.mutate({
									supportSessionId: ss.id,
								})
							}
							className="cursor-pointer"
						>
							End
						</Button>
					) : null;
				},
			},
		],
		[currentUserId, endSupportMutation],
	);

	return (
		<div className="grid gap-6">
			<Card size="sm">
				<CardHeader>
					<CardTitle className="text-base">Platform Operations</CardTitle>
				</CardHeader>
				<CardContent>
					<Tabs
						value={activeTab}
						onValueChange={handleTabChange}
						variant="underline"
					>
						<TabsList aria-label="Platform sections">
							{canReadOrgs && (
								<TabsTrigger value="orgs">
									Organizations (
									<span className="tabular-nums">{orgs.length}</span>)
								</TabsTrigger>
							)}
							{canReadUsers && (
								<TabsTrigger value="users">
									Users &amp; Staff (
									<span className="tabular-nums">{users.length}</span>)
								</TabsTrigger>
							)}
							{canReadSessions && (
								<TabsTrigger value="sessions">
									Support Sessions (
									<span className="tabular-nums">{sessions.length}</span>)
								</TabsTrigger>
							)}
						</TabsList>

						{canReadOrgs && (
							<TabsContent value="orgs" className="space-y-4 pt-4">
								<div className="flex flex-wrap items-center justify-between gap-2.5">
									<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
										<div className="w-full max-w-xs">
											<Input
												id="platform-org-search"
												aria-label="Search organizations"
												placeholder="Search name, slug, or owner…"
												value={orgSearch}
												onChange={setOrgSearch}
												leftIcon={<Search className="size-3.5" />}
												classNames={{
													field: "h-9 bg-card",
													input: "text-sm",
												}}
											/>
										</div>
										<div className="w-36">
											<Select
												value={orgStatusFilter}
												onValueChange={(v) =>
													setOrgStatusFilter(
														v as "all" | "active" | "suspended" | "archived",
													)
												}
											>
												<SelectTrigger className="bg-card h-9 text-xs">
													<SelectValue />
												</SelectTrigger>
												<SelectContent className="bg-card z-30">
													<SelectItem value="all">All statuses</SelectItem>
													<SelectItem value="active">Active</SelectItem>
													<SelectItem value="suspended">Suspended</SelectItem>
													<SelectItem value="archived">Archived</SelectItem>
												</SelectContent>
											</Select>
										</div>
									</div>

									{canCreateOrgs && (
										<Button
											type="button"
											size="sm"
											onClick={() =>
												setOrgDialogState({
													open: true,
													mode: "create",
													organizationId: null,
												})
											}
											className="cursor-pointer rounded-full"
										>
											<Plus className="size-3.5" />
											New organization
										</Button>
									)}
								</div>

								{orgsQuery.isLoading ? (
									<TableSkeleton rows={4} embedded />
								) : orgsQuery.isError ? (
									<PanelErrorState
										title="Unable to load organizations"
										description="Could not retrieve tenant organization list."
										retrying={orgsQuery.isFetching}
										onRetry={() => orgsQuery.refetch()}
									/>
								) : (
									<Table
										data={filteredOrgs}
										columns={orgColumns}
										getRowId={(o) => o.id}
										rowHeight={62}
										height={Math.min(
											460,
											Math.max(190, filteredOrgs.length * 62 + 64),
										)}
										emptyState="No matching organizations found."
										className="rounded-xl"
									/>
								)}
							</TabsContent>
						)}

						{canReadUsers && (
							<TabsContent value="users" className="space-y-4 pt-4">
								<div className="flex flex-wrap items-center justify-between gap-2.5">
									<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
										<div className="w-full max-w-xs">
											<Input
												id="platform-user-search"
												aria-label="Search users"
												placeholder="Search name or email…"
												value={userSearch}
												onChange={setUserSearch}
												leftIcon={<Search className="size-3.5" />}
												classNames={{
													field: "h-9 bg-card",
													input: "text-sm",
												}}
											/>
										</div>
										<div className="w-40">
											<Select
												value={userFilter}
												onValueChange={(v) =>
													setUserFilter(
														v as "all" | "staff" | "banned" | "pending",
													)
												}
											>
												<SelectTrigger className="bg-card h-9 text-xs">
													<SelectValue />
												</SelectTrigger>
												<SelectContent className="bg-card z-30">
													<SelectItem value="all">All accounts</SelectItem>
													<SelectItem value="staff">Platform staff</SelectItem>
													<SelectItem value="banned">Banned</SelectItem>
													<SelectItem value="pending">
														Pending onboarding
													</SelectItem>
												</SelectContent>
											</Select>
										</div>
									</div>

									{canCreateUsers && (
										<Button
											type="button"
											size="sm"
											onClick={() =>
												setUserDialogState({
													open: true,
													mode: "create",
													userId: null,
												})
											}
											className="cursor-pointer rounded-full"
										>
											<UserPlus className="size-3.5" />
											Create user
										</Button>
									)}
								</div>

								{usersQuery.isLoading ? (
									<TableSkeleton rows={4} embedded />
								) : usersQuery.isError ? (
									<PanelErrorState
										title="Unable to load platform users"
										description="Could not retrieve user accounts and staff roles."
										retrying={usersQuery.isFetching}
										onRetry={() => usersQuery.refetch()}
									/>
								) : (
									<Table
										data={filteredUsers}
										columns={userColumns}
										getRowId={(u) => u.id}
										rowHeight={62}
										height={Math.min(
											460,
											Math.max(190, filteredUsers.length * 62 + 64),
										)}
										emptyState="No matching user accounts found."
										className="rounded-xl"
									/>
								)}
							</TabsContent>
						)}

						{canReadSessions && (
							<TabsContent value="sessions" className="pt-4">
								{supportSessionsQuery.isLoading ? (
									<TableSkeleton rows={3} embedded />
								) : supportSessionsQuery.isError ? (
									<PanelErrorState
										title="Unable to load support sessions"
										description="Could not retrieve audited support session history."
										retrying={supportSessionsQuery.isFetching}
										onRetry={() => supportSessionsQuery.refetch()}
									/>
								) : (
									<Table
										data={sessions}
										columns={sessionColumns}
										getRowId={(ss) => ss.id}
										rowHeight={60}
										height={Math.min(
											420,
											Math.max(170, sessions.length * 60 + 52),
										)}
										emptyState="No audited support sessions recorded yet."
										className="rounded-xl"
									/>
								)}
							</TabsContent>
						)}
					</Tabs>
				</CardContent>
			</Card>

			<PlatformOrgDialog
				open={orgDialogState.open}
				mode={orgDialogState.mode}
				organizationId={orgDialogState.organizationId}
				users={users}
				canUpdateOrgs={canUpdateOrgs}
				canSuspendOrgs={canSuspendOrgs}
				canDeleteOrgs={canDeleteOrgs}
				currentUserId={currentUserId}
				onClose={() => setOrgDialogState((prev) => ({ ...prev, open: false }))}
				onMutated={invalidate}
			/>

			<PlatformUserDialog
				open={userDialogState.open}
				mode={userDialogState.mode}
				user={managedUser}
				organizations={orgs}
				assignablePlatformRoles={assignablePlatformRoles}
				canUpdateUsers={canUpdateUsers}
				canBanUsers={canBanUsers}
				canDeleteUsers={canDeleteUsers}
				canManageOrgs={canUpdateOrgs}
				isPlatformOwner={isPlatformOwner}
				currentUserId={currentUserId}
				onClose={() => setUserDialogState((prev) => ({ ...prev, open: false }))}
				onMutated={invalidate}
			/>

			<ConfirmDialog
				open={Boolean(supportOrg)}
				title={`Start audited support session for ${supportOrg?.name ?? ""}`}
				description="Support sessions grant temporary, read-only visibility into this organization and are logged in both platform and tenant audit trails."
				confirmLabel="Start support session"
				busy={startSupportMutation.isPending}
				onClose={() => setSupportOrg(null)}
				onConfirm={() => {
					if (!supportOrg) return;
					startSupportMutation.mutate({
						organizationId: supportOrg.id,
						reason: supportReason,
						durationMinutes: supportDuration,
					});
				}}
			>
				<div className="grid gap-3">
					<Input
						id="support-reason"
						label="Documented reason (min 8 chars)"
						placeholder="Ticket #4821: verify member role conflict"
						value={supportReason}
						onChange={setSupportReason}
						classNames={{
							label: "text-xs font-semibold",
							field: "h-10 bg-card",
							input: "text-sm",
						}}
					/>
					<div className="flex flex-col gap-1.5">
						<span
							id="support-duration-label"
							className="text-foreground px-1 text-xs font-semibold"
						>
							Duration
						</span>
						<Select
							value={String(supportDuration)}
							onValueChange={(v) => setSupportDuration(Number(v))}
						>
							<SelectTrigger
								aria-labelledby="support-duration-label"
								className="bg-card h-10"
							>
								<SelectValue placeholder="Select duration" />
							</SelectTrigger>
							<SelectContent className="bg-card z-30">
								<SelectItem value="15">15 minutes</SelectItem>
								<SelectItem value="60">1 hour</SelectItem>
								<SelectItem value="120">2 hours</SelectItem>
								<SelectItem value="240">4 hours</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>
			</ConfirmDialog>
		</div>
	);
}
