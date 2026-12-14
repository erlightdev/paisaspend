import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Checkbox } from "@paisaspend/ui/components/motion/checkbox";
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
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { Tooltip } from "@paisaspend/ui/components/motion/tooltip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Copy,
	Mail,
	MailPlus,
	PauseCircle,
	PlayCircle,
	Trash2,
	UserCog,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
	type MembersSubTab,
	useAppSelector,
	useAppStore,
} from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { PanelErrorState, TableSkeleton } from "./panel-state";
import { StatusBadge } from "./status-badge";
import { hasPerm, type RbacContextData } from "./types";

export function AdminMembersPanel({
	organizationId,
	permissions,
	currentUserId,
	isOrganizationOwner,
	isReadOnlySupport,
	searchTab,
	onTabChange,
}: {
	organizationId: string;
	permissions: readonly string[];
	currentUserId: string;
	isOrganizationOwner: boolean;
	isReadOnlySupport: boolean;
	rbacContext?: RbacContextData;
	searchTab?: MembersSubTab;
	onTabChange?: (tab: MembersSubTab) => void;
}) {
	const queryClient = useQueryClient();
	const appStore = useAppStore();
	const storedSubTab = useAppSelector((s) => s.membersSubTab);
	const canInvite =
		!isReadOnlySupport && hasPerm(permissions, "organization.members.invite");
	const canUpdateRoles =
		!isReadOnlySupport && hasPerm(permissions, "organization.members.update");
	const canSuspend =
		!isReadOnlySupport && hasPerm(permissions, "organization.members.suspend");
	const canRemove =
		!isReadOnlySupport && hasPerm(permissions, "organization.members.remove");
	const canReadRoles = hasPerm(permissions, "organization.roles.read");

	const membersQuery = useQuery(
		orpc.members.list.queryOptions({ input: { organizationId } }),
	);
	const rolesQuery = useQuery({
		...orpc.roles.list.queryOptions({
			input: { scope: "organization", organizationId },
		}),
		enabled: canReadRoles,
	});

	const [inviteEmail, setInviteEmail] = useState("");
	const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([
		"sys:org:organization_member",
	]);
	const [inviteHours, setInviteHours] = useState(168);
	const [lastInviteId, setLastInviteId] = useState<string | null>(null);
	const activeSubTab: MembersSubTab = canInvite
		? (searchTab ?? storedSubTab)
		: "members";

	const handleSubTabChange = (nextTab: MembersSubTab) => {
		appStore.actions.setMembersSubTab(nextTab);
		onTabChange?.(nextTab);
	};

	const [editingMember, setEditingMember] = useState<{
		userId: string;
		name: string;
	} | null>(null);
	const [editingRoleIds, setEditingRoleIds] = useState<string[]>([]);
	const [removeTarget, setRemoveTarget] = useState<{
		userId: string;
		name: string;
	} | null>(null);

	const invalidateAll = () => {
		queryClient.invalidateQueries({
			queryKey: orpc.members.list.queryKey({ input: { organizationId } }),
		});
		queryClient.invalidateQueries({ queryKey: orpc.rbac.context.queryKey() });
	};

	const inviteMutation = useMutation(
		orpc.members.invite.mutationOptions({
			onSuccess: (inv) => {
				toast.success(`Invitation created for ${inv.email}`);
				setInviteEmail("");
				setLastInviteId(inv.id);
				invalidateAll();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const cancelInviteMutation = useMutation(
		orpc.members.cancelInvitation.mutationOptions({
			onSuccess: () => {
				toast.success("Invitation cancelled");
				invalidateAll();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const assignRolesMutation = useMutation(
		orpc.members.assignRoles.mutationOptions({
			onSuccess: () => {
				toast.success("Member roles updated");
				setEditingMember(null);
				invalidateAll();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const setStatusMutation = useMutation(
		orpc.members.setStatus.mutationOptions({
			onSuccess: () => {
				toast.success("Member status updated");
				invalidateAll();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const removeMutation = useMutation(
		orpc.members.remove.mutationOptions({
			onSuccess: () => {
				toast.success("Member removed from organization");
				setRemoveTarget(null);
				invalidateAll();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const assignableRoles = (rolesQuery.data ?? []).filter(
		(r) => r.slug !== "organization_owner" || isOrganizationOwner,
	);

	const members = membersQuery.data?.members ?? [];
	const invitations = membersQuery.data?.invitations ?? [];
	type MemberRow = (typeof members)[number];
	type InvitationRow = (typeof invitations)[number];

	const memberColumns = useMemo<TableColumn<MemberRow>[]>(
		() => [
			{
				key: "userName",
				header: "Member",
				sortable: true,
				width: "1.4fr",
				cell: (m) => (
					<div className="min-w-0 py-1">
						<div className="truncate font-semibold">
							{m.userName}{" "}
							{m.userId === currentUserId && (
								<span className="text-muted-foreground text-xs font-normal">
									(you)
								</span>
							)}
						</div>
						<div className="text-muted-foreground truncate text-xs">
							{m.userEmail}
						</div>
					</div>
				),
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				width: "130px",
				cell: (m) => (
					<StatusBadge
						tone={m.status === "suspended" ? "suspended" : "active"}
						label={m.status}
					/>
				),
			},
			{
				key: "roles",
				header: "Roles",
				width: "1.3fr",
				cell: (m) => (
					<div className="flex flex-wrap gap-1.5">
						{m.roles.map((r) => (
							<StatusBadge
								key={r.id}
								tone={r.isSystem ? "system" : "neutral"}
								label={r.name}
								showIcon={false}
							/>
						))}
					</div>
				),
			},
			{
				key: "actions",
				header: "Actions",
				align: "right",
				width: "240px",
				cell: (m) => {
					const isSelf = m.userId === currentUserId;
					const isOwner = m.roles.some((r) => r.slug === "organization_owner");
					const canModifyTarget = !isOwner || isOrganizationOwner;

					return (
						<div className="flex flex-wrap justify-end gap-1.5">
							{canUpdateRoles && canModifyTarget && (
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={() => {
										setEditingMember({ userId: m.userId, name: m.userName });
										setEditingRoleIds(m.roles.map((r) => r.id));
									}}
								>
									<UserCog className="size-3" />
									Roles
								</Button>
							)}
							{canSuspend && canModifyTarget && !isSelf && (
								<Button
									type="button"
									variant="outline"
									size="xs"
									disabled={setStatusMutation.isPending}
									onClick={() =>
										setStatusMutation.mutate({
											organizationId,
											userId: m.userId,
											status: m.status === "active" ? "suspended" : "active",
										})
									}
								>
									{m.status === "active" ? (
										<>
											<PauseCircle className="size-3" />
											Suspend
										</>
									) : (
										<>
											<PlayCircle className="size-3" />
											Activate
										</>
									)}
								</Button>
							)}
							{canRemove && canModifyTarget && !isSelf && (
								<Button
									type="button"
									variant="destructive"
									size="xs"
									onClick={() =>
										setRemoveTarget({ userId: m.userId, name: m.userName })
									}
								>
									<Trash2 className="size-3" />
									Remove
								</Button>
							)}
						</div>
					);
				},
			},
		],
		[
			currentUserId,
			isOrganizationOwner,
			canUpdateRoles,
			canSuspend,
			canRemove,
			organizationId,
			setStatusMutation,
		],
	);

	const invitationColumns = useMemo<TableColumn<InvitationRow>[]>(
		() => [
			{
				key: "email",
				header: "Email",
				sortable: true,
				width: "1.4fr",
				cell: (inv) => <span className="font-medium">{inv.email}</span>,
			},
			{
				key: "role",
				header: "Roles",
				width: "1.1fr",
				cell: (inv) => <span className="text-xs">{inv.role}</span>,
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				width: "130px",
				cell: (inv) => {
					const isExpired =
						inv.status === "pending" &&
						new Date(inv.expiresAt).getTime() <= Date.now();
					return (
						<StatusBadge
							tone={
								inv.status === "accepted"
									? "active"
									: inv.status === "pending" && !isExpired
										? "pending"
										: "archived"
							}
							label={isExpired ? "expired" : inv.status}
						/>
					);
				},
			},
			{
				key: "expiresAt",
				header: "Expires",
				sortable: true,
				width: "130px",
				sortValue: (inv) => new Date(inv.expiresAt).getTime(),
				cell: (inv) => (
					<span className="text-muted-foreground text-xs tabular-nums">
						{new Date(inv.expiresAt).toLocaleDateString()}
					</span>
				),
			},
			{
				key: "action",
				header: "Action",
				align: "right",
				width: "110px",
				cell: (inv) =>
					inv.status === "pending" && canRemove ? (
						<Button
							type="button"
							variant="ghost"
							size="xs"
							disabled={cancelInviteMutation.isPending}
							onClick={() =>
								cancelInviteMutation.mutate({
									organizationId,
									invitationId: inv.id,
								})
							}
						>
							Cancel
						</Button>
					) : null,
			},
		],
		[canRemove, cancelInviteMutation, organizationId],
	);

	if (membersQuery.isLoading) {
		return <TableSkeleton rows={4} withFormCard={canInvite} />;
	}

	if (membersQuery.isError) {
		return (
			<PanelErrorState
				title="Unable to load directory"
				description="Could not retrieve organization members and invitations."
				retrying={membersQuery.isFetching}
				onRetry={() => membersQuery.refetch()}
			/>
		);
	}

	return (
		<div className="grid gap-6">
			{canInvite && (
				<Card size="sm" tone="soft">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-base">
							<MailPlus className="size-4" aria-hidden="true" />
							Invite member
						</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-4">
						<form
							className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_160px_auto]"
							onSubmit={(e) => {
								e.preventDefault();
								if (!inviteEmail.trim() || inviteRoleIds.length === 0) return;
								inviteMutation.mutate({
									organizationId,
									email: inviteEmail.trim(),
									roleIds: inviteRoleIds,
									expiresInHours: inviteHours,
								});
							}}
						>
							<Input
								id="invite-email"
								label="Member email"
								type="email"
								required
								leftIcon={<Mail />}
								placeholder="colleague@company.com"
								value={inviteEmail}
								onChange={setInviteEmail}
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "text-sm",
								}}
							/>

							<div className="flex flex-col gap-1.5">
								<span
									id="invite-expiry-label"
									className="text-foreground px-1 text-xs font-semibold"
								>
									Expires in
								</span>
								<Select
									value={String(inviteHours)}
									onValueChange={(v) => setInviteHours(Number(v))}
								>
									<SelectTrigger
										aria-labelledby="invite-expiry-label"
										className="bg-card h-10"
									>
										<SelectValue placeholder="Expires in" />
									</SelectTrigger>
									<SelectContent className="bg-card z-30">
										<SelectItem value="24">24 hours</SelectItem>
										<SelectItem value="72">3 days</SelectItem>
										<SelectItem value="168">7 days</SelectItem>
										<SelectItem value="336">14 days</SelectItem>
									</SelectContent>
								</Select>
							</div>

							<div className="flex items-end">
								<Button
									type="submit"
									size="sm"
									className="w-full rounded-full md:w-auto"
									disabled={
										inviteMutation.isPending || inviteRoleIds.length === 0
									}
								>
									{inviteMutation.isPending ? "Sending…" : "Create invite"}
								</Button>
							</div>
						</form>

						{assignableRoles.length > 0 && (
							<div className="flex flex-col gap-1.5">
								<span className="text-foreground px-1 text-xs font-semibold">
									Organization roles
								</span>
								<MultiSelect
									value={inviteRoleIds}
									onValueChange={setInviteRoleIds}
								>
									<MultiSelectTrigger className="bg-card min-h-10">
										<MultiSelectValue placeholder="Select one or more roles…" />
										<MultiSelectInput aria-label="Filter organization roles" />
									</MultiSelectTrigger>
									<MultiSelectContent className="bg-card">
										<MultiSelectList ariaLabel="Organization roles checklist">
											{assignableRoles.map((role) => (
												<MultiSelectItem
													key={role.id}
													value={role.id}
													textValue={role.name}
												>
													{role.name}
												</MultiSelectItem>
											))}
											<MultiSelectEmpty>No matching roles.</MultiSelectEmpty>
										</MultiSelectList>
									</MultiSelectContent>
								</MultiSelect>
							</div>
						)}

						{lastInviteId && (
							<div className="border-border bg-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs">
								<span>
									In-app invite ready in <strong>/app/user</strong> · ID{" "}
									<code className="font-mono font-semibold">
										{lastInviteId}
									</code>
								</span>
								<Tooltip content="Copy invite ID" side="top" arrow>
									<Button
										type="button"
										variant="outline"
										size="xs"
										onClick={() => {
											navigator.clipboard?.writeText(lastInviteId);
											toast.success("Invite ID copied");
										}}
									>
										<Copy className="size-3" />
										Copy ID
									</Button>
								</Tooltip>
							</div>
						)}
					</CardContent>
				</Card>
			)}

			<Card size="sm">
				<CardContent className="pt-2">
					<Tabs
						value={activeSubTab}
						onValueChange={handleSubTabChange}
						variant="underline"
					>
						<TabsList aria-label="Directory sections">
							<TabsTrigger value="members">
								Members (<span className="tabular-nums">{members.length}</span>)
							</TabsTrigger>
							{canInvite && (
								<TabsTrigger value="invitations">
									Invitations (
									<span className="tabular-nums">{invitations.length}</span>)
								</TabsTrigger>
							)}
						</TabsList>

						<TabsContent value="members" className="pt-4">
							<Table
								data={members}
								columns={memberColumns}
								getRowId={(m) => m.id}
								rowHeight={62}
								height={Math.min(440, Math.max(170, members.length * 62 + 52))}
								emptyState="No organization members yet."
								className="rounded-xl"
							/>
						</TabsContent>

						{canInvite && (
							<TabsContent value="invitations" className="pt-4">
								<Table
									data={invitations}
									columns={invitationColumns}
									getRowId={(inv) => inv.id}
									rowHeight={56}
									height={Math.min(
										420,
										Math.max(170, invitations.length * 56 + 52),
									)}
									emptyState="No invitations sent yet."
									className="rounded-xl"
								/>
							</TabsContent>
						)}
					</Tabs>
				</CardContent>
			</Card>

			<ConfirmDialog
				open={Boolean(editingMember)}
				title={`Roles for ${editingMember?.name ?? "member"}`}
				description="Select organization roles assigned to this member."
				confirmLabel="Save roles"
				busy={assignRolesMutation.isPending}
				onClose={() => setEditingMember(null)}
				onConfirm={() => {
					if (!editingMember || editingRoleIds.length === 0) return;
					assignRolesMutation.mutate({
						organizationId,
						userId: editingMember.userId,
						roleIds: editingRoleIds,
					});
				}}
			>
				<div className="grid gap-2">
					{assignableRoles.map((role) => (
						<Checkbox
							key={role.id}
							id={`edit-member-${role.id}`}
							label={role.name}
							checked={editingRoleIds.includes(role.id)}
							onCheckedChange={(checked) =>
								setEditingRoleIds((prev) =>
									checked
										? prev.includes(role.id)
											? prev
											: [...prev, role.id]
										: prev.filter((id) => id !== role.id),
								)
							}
							className="border-border bg-background rounded-xl border px-3 py-2 text-sm font-medium"
						/>
					))}
				</div>
			</ConfirmDialog>

			<ConfirmDialog
				open={Boolean(removeTarget)}
				title="Remove member?"
				description={`Remove ${removeTarget?.name ?? "this member"} from the organization and revoke project memberships?`}
				confirmLabel="Remove member"
				destructive
				busy={removeMutation.isPending}
				onClose={() => setRemoveTarget(null)}
				onConfirm={() => {
					if (!removeTarget) return;
					removeMutation.mutate({
						organizationId,
						userId: removeTarget.userId,
					});
				}}
			/>
		</div>
	);
}
