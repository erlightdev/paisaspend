import { Button } from "@paisaspend/ui/components/button";
import { Checkbox } from "@paisaspend/ui/components/motion/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@paisaspend/ui/components/motion/dropdown-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import { Switch } from "@paisaspend/ui/components/motion/switch";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Check,
	Copy,
	Link2,
	Mail,
	MoreHorizontal,
	PauseCircle,
	PlayCircle,
	RefreshCw,
	Trash2,
	UserCog,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BENTO, tactile, WELL } from "@/components/settings/settings-ui";
import {
	type MembersSubTab,
	useAppSelector,
	useAppStore,
} from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { PanelErrorState, TableSkeleton } from "./panel-state";
import { hasPerm, type RbacContextData } from "./types";

const relativeFormat = new Intl.RelativeTimeFormat(undefined, {
	numeric: "auto",
});

/** "2 hours ago", "yesterday", "in 6 days". */
function formatRelative(value: Date | string): string {
	const diffSeconds = (new Date(value).getTime() - Date.now()) / 1000;
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		["year", 31_536_000],
		["month", 2_592_000],
		["week", 604_800],
		["day", 86_400],
		["hour", 3_600],
		["minute", 60],
	];
	for (const [unit, seconds] of units) {
		if (Math.abs(diffSeconds) >= seconds) {
			return relativeFormat.format(Math.round(diffSeconds / seconds), unit);
		}
	}
	return "just now";
}

/** "organization_member,organization_admin" -> "Member, Admin" */
function formatInviteRoles(slugs: string): string {
	return slugs
		.split(",")
		.map((slug) =>
			slug
				.trim()
				.replace(/^organization_/, "")
				.replace(/_/g, " "),
		)
		.filter(Boolean)
		.map((label) => label.charAt(0).toUpperCase() + label.slice(1))
		.join(", ");
}

function getInitials(name: string): string {
	return (
		name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? "")
			.join("") || "?"
	);
}

function MemberAvatar({
	name,
	image,
	dimmed,
}: {
	name: string;
	image: string | null;
	dimmed?: boolean;
}) {
	return image ? (
		<img
			src={image}
			alt=""
			width={36}
			height={36}
			className={cn(
				"size-9 shrink-0 rounded-xl object-cover",
				dimmed && "opacity-50 grayscale",
			)}
		/>
	) : (
		<span
			aria-hidden="true"
			className={cn(
				"bg-ink dark:bg-lime dark:text-ink font-heading grid size-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold text-white",
				dimmed && "opacity-50",
			)}
		>
			{getInitials(name)}
		</span>
	);
}

function SeatMeter({
	seats,
}: {
	seats: { limit: number; used: number; available: number };
}) {
	const segments = Math.min(seats.limit, 20);
	const filled = Math.round(
		(Math.min(seats.used, seats.limit) / seats.limit) * segments,
	);
	return (
		<div className="grid min-w-0 shrink-0 gap-1.5 sm:justify-items-end">
			<div className="flex items-baseline justify-between gap-4 text-xs">
				<span className="text-muted-foreground">
					<span className="text-foreground font-semibold tabular-nums">
						{seats.used}
					</span>{" "}
					of <span className="tabular-nums">{seats.limit}</span> seats used
				</span>
				<span
					className={cn(
						"tabular-nums",
						seats.available === 0
							? "text-destructive"
							: "text-muted-foreground",
					)}
				>
					{seats.available === 0 ? "Full" : `${seats.available} left`}
				</span>
			</div>
			<meter
				aria-label="Seats used"
				min={0}
				max={seats.limit}
				value={seats.used}
				className="sr-only"
			/>
			<div aria-hidden="true" className="flex gap-0.5">
				{Array.from({ length: segments }, (_, i) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed-length decorative segments
						key={i}
						className={cn(
							"h-1.5 w-3 rounded-full transition-colors duration-300 ease-out",
							i < filled
								? "bg-lime shadow-[0_2px_6px_rgb(100_221_21/0.45)]"
								: "bg-muted",
						)}
					/>
				))}
			</div>
		</div>
	);
}

function CountChip({ value }: { value: number }) {
	return (
		<span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-current/12 px-1.5 text-[11px] font-medium tabular-nums opacity-80">
			{value}
		</span>
	);
}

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

	const linkQuery = useQuery({
		...orpc.inviteLinks.get.queryOptions({ input: { organizationId } }),
		enabled: canInvite,
	});
	const linkKey = orpc.inviteLinks.get.queryKey({ input: { organizationId } });
	const onLinkSaved = (link: typeof linkQuery.data) => {
		queryClient.setQueryData(linkKey, link);
		invalidateAll();
	};
	const updateLinkMutation = useMutation(
		orpc.inviteLinks.update.mutationOptions({
			onSuccess: onLinkSaved,
			onError: (err) => toast.error(err.message),
		}),
	);
	const resetLinkMutation = useMutation(
		orpc.inviteLinks.reset.mutationOptions({
			onSuccess: (link) => {
				onLinkSaved(link);
				toast.success("Old link stopped working. New link ready.");
			},
			onError: (err) => toast.error(err.message),
		}),
	);
	const [copied, setCopied] = useState(false);

	const [inviteEmail, setInviteEmail] = useState("");
	const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([
		"sys:org:organization_member",
	]);
	const [inviteHours, setInviteHours] = useState(168);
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

	const seats = membersQuery.data?.seats;
	const seatsFull = Boolean(seats && seats.available <= 0);
	const pendingInvites = invitations.filter((inv) => inv.status === "pending");
	const link = linkQuery.data ?? null;
	const linkUrl = link ? `${window.location.origin}/join/${link.token}` : null;
	const linkBusy = updateLinkMutation.isPending || resetLinkMutation.isPending;
	const linkRoles = assignableRoles.filter(
		(r) => r.slug !== "organization_owner",
	);

	const submitInvite = () => {
		if (!inviteEmail.trim() || inviteRoleIds.length === 0) return;
		inviteMutation.mutate({
			organizationId,
			email: inviteEmail.trim(),
			roleIds: inviteRoleIds,
			expiresInHours: inviteHours,
		});
	};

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

	const renderMember = (m: MemberRow) => {
		const isSelf = m.userId === currentUserId;
		const isOwner = m.roles.some((r) => r.slug === "organization_owner");
		const canModifyTarget = !isOwner || isOrganizationOwner;
		const showRoles = canUpdateRoles && canModifyTarget;
		const showSuspend = canSuspend && canModifyTarget && !isSelf;
		const showRemove = canRemove && canModifyTarget && !isSelf;
		const roleLabel =
			m.roles
				.filter((r) => r.slug !== "organization_owner")
				.map((r) => r.name.replace(/^Organization /, ""))
				.join(", ") || (isOwner ? "Owner" : "No role");
		const suspended = m.status === "suspended";

		return (
			<li
				key={m.id}
				className={cn(WELL, "flex items-center gap-3 px-3 py-2.5")}
			>
				<MemberAvatar
					name={m.userName}
					image={m.userImage}
					dimmed={suspended}
				/>
				<div className="min-w-0 flex-1">
					<div className="flex min-w-0 items-center gap-2">
						<span
							className={cn(
								"truncate text-sm font-medium",
								suspended && "text-muted-foreground",
							)}
						>
							{m.userName}
						</span>
						{isSelf && (
							<span className="text-muted-foreground shrink-0 text-xs">
								you
							</span>
						)}
						{isOwner && roleLabel !== "Owner" && (
							<span className="border-border text-muted-foreground shrink-0 rounded-full border px-2 py-px text-[11px]">
								Owner
							</span>
						)}
					</div>
					<p className="text-muted-foreground truncate text-xs">
						{m.userEmail}
					</p>
				</div>
				<div className="hidden shrink-0 text-right sm:block">
					<p className="text-sm font-medium">{roleLabel}</p>
					<p
						className={cn(
							"text-xs tabular-nums",
							suspended ? "text-destructive" : "text-muted-foreground",
						)}
					>
						{suspended ? "Suspended" : `Joined ${formatRelative(m.createdAt)}`}
					</p>
				</div>
				{showRoles || showSuspend || showRemove ? (
					<DropdownMenu>
						<DropdownMenuTrigger>
							<button
								type="button"
								aria-label={`Actions for ${m.userName}`}
								className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-150 ease-out outline-none focus-visible:ring-2"
							>
								<MoreHorizontal className="size-4" aria-hidden="true" />
							</button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="bg-card min-w-44">
							{showRoles && (
								<DropdownMenuItem
									onSelect={() => {
										setEditingMember({ userId: m.userId, name: m.userName });
										setEditingRoleIds(m.roles.map((r) => r.id));
									}}
								>
									<UserCog aria-hidden="true" />
									Change roles
								</DropdownMenuItem>
							)}
							{showSuspend && (
								<DropdownMenuItem
									disabled={setStatusMutation.isPending}
									onSelect={() =>
										setStatusMutation.mutate({
											organizationId,
											userId: m.userId,
											status: suspended ? "active" : "suspended",
										})
									}
								>
									{suspended ? (
										<PlayCircle aria-hidden="true" />
									) : (
										<PauseCircle aria-hidden="true" />
									)}
									{suspended ? "Reactivate" : "Suspend"}
								</DropdownMenuItem>
							)}
							{showRemove && (
								<>
									<DropdownMenuSeparator />
									<DropdownMenuItem
										tone="destructive"
										onSelect={() =>
											setRemoveTarget({ userId: m.userId, name: m.userName })
										}
									>
										<Trash2 aria-hidden="true" />
										Remove
									</DropdownMenuItem>
								</>
							)}
						</DropdownMenuContent>
					</DropdownMenu>
				) : (
					<span className="size-8 shrink-0" aria-hidden="true" />
				)}
			</li>
		);
	};

	const renderInvite = (inv: InvitationRow) => {
		const expired = new Date(inv.expiresAt).getTime() <= Date.now();
		return (
			<li
				key={inv.id}
				className={cn(WELL, "flex items-center gap-3 px-3 py-2.5")}
			>
				<span className="dark:bg-gold/15 dark:text-gold grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff3cc] text-[#9a6700]">
					<Mail className="size-5" aria-hidden="true" />
				</span>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-medium">{inv.email}</p>
					<p className="text-muted-foreground truncate text-xs">
						Invited by {inv.inviterName}
					</p>
				</div>
				<div className="hidden shrink-0 text-right sm:block">
					<p className="text-sm font-medium">{formatInviteRoles(inv.role)}</p>
					<p
						className={cn(
							"text-xs tabular-nums",
							expired ? "text-destructive" : "text-muted-foreground",
						)}
					>
						{expired ? "Expired" : `Expires ${formatRelative(inv.expiresAt)}`}
					</p>
				</div>
				{canRemove ? (
					<Button
						type="button"
						variant="ghost"
						size="xs"
						className="text-muted-foreground hover:text-destructive rounded-full"
						disabled={cancelInviteMutation.isPending}
						onClick={() =>
							cancelInviteMutation.mutate({
								organizationId,
								invitationId: inv.id,
							})
						}
					>
						Revoke
					</Button>
				) : null}
			</li>
		);
	};

	return (
		<div className="grid gap-3">
			<div className="grid gap-3">
				{canInvite && (
					<section
						aria-label="Invite teammates"
						className={cn(BENTO, "divide-border/60 grid divide-y")}
					>
						<form
							className="flex flex-wrap items-center gap-2 p-4"
							onSubmit={(e) => {
								e.preventDefault();
								submitInvite();
							}}
						>
							<div className="flex min-w-0 flex-1 basis-64 items-center">
								<label htmlFor="invite-email" className="sr-only">
									Email
								</label>
								<div className="bg-muted focus-within:border-lime focus-within:bg-card focus-within:ring-lime/15 flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border-2 border-transparent px-3 transition-[background-color,border-color,box-shadow] focus-within:ring-3">
									<Mail
										className="text-muted-foreground size-3.5 shrink-0"
										aria-hidden="true"
									/>
									<input
										id="invite-email"
										type="email"
										required
										placeholder="Invite by email"
										value={inviteEmail}
										onChange={(e) => setInviteEmail(e.target.value)}
										className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
									/>
								</div>
							</div>
							{assignableRoles.length > 0 && (
								<Select
									value={inviteRoleIds[0] ?? ""}
									onValueChange={(roleId) => setInviteRoleIds([roleId])}
								>
									<SelectTrigger
										aria-label="Role"
										className="bg-muted h-10 w-auto min-w-28 rounded-lg border-2 border-transparent text-sm font-medium"
									>
										<SelectValue placeholder="Role" />
									</SelectTrigger>
									<SelectContent className="bg-card z-50">
										{assignableRoles.map((role) => (
											<SelectItem key={role.id} value={role.id}>
												{role.name.replace(/^Organization /, "")}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
							<Select
								value={String(inviteHours)}
								onValueChange={(v) => setInviteHours(Number(v))}
							>
								<SelectTrigger
									aria-label="Invite expires in"
									className="bg-muted h-10 w-auto min-w-28 rounded-lg border-2 border-transparent text-sm font-medium"
								>
									<SelectValue placeholder="Expires" />
								</SelectTrigger>
								<SelectContent className="bg-card z-50">
									<SelectItem value="24">24 hours</SelectItem>
									<SelectItem value="72">3 days</SelectItem>
									<SelectItem value="168">7 days</SelectItem>
									<SelectItem value="336">14 days</SelectItem>
								</SelectContent>
							</Select>
							<Button
								type="submit"
								size="xs"
								className={cn(
									tactile("lime"),
									"h-10 px-4 text-xs disabled:opacity-50 disabled:shadow-none",
								)}
								disabled={
									inviteMutation.isPending ||
									inviteRoleIds.length === 0 ||
									!inviteEmail.trim() ||
									seatsFull
								}
								title={seatsFull ? "No seats left" : undefined}
							>
								{inviteMutation.isPending ? "Sending…" : "Send invite"}
							</Button>
						</form>

						<div className="bg-muted/40 flex min-h-14 flex-wrap items-center gap-2 rounded-b-2xl px-4 py-2.5">
							<Link2
								className="text-muted-foreground size-4 shrink-0"
								aria-hidden="true"
							/>
							<Switch
								checked={Boolean(link?.enabled)}
								disabled={linkBusy || linkQuery.isLoading}
								label="Invite link"
								onCheckedChange={(enabled) =>
									updateLinkMutation.mutate({ organizationId, enabled })
								}
								className="[&_button[data-state=checked]]:bg-lime shrink-0 gap-2 text-sm [&_button]:h-6 [&_button]:w-10 [&_button>div]:size-4 [&_button>div>div]:size-4"
							/>
							{link?.enabled && linkUrl ? (
								<>
									<div className="border-border bg-background flex h-9 min-w-0 flex-1 basis-56 items-center gap-1 rounded-lg border pr-1 pl-3">
										<code className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs">
											{linkUrl.replace(/^https?:\/\//, "")}
										</code>
										<button
											type="button"
											aria-label="Copy invite link"
											onClick={() => {
												navigator.clipboard?.writeText(linkUrl);
												setCopied(true);
												toast.success("Invite link copied");
												window.setTimeout(() => setCopied(false), 1500);
											}}
											className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring grid size-7 shrink-0 cursor-pointer place-items-center rounded-md transition-[color,background-color,transform] duration-150 ease-out outline-none focus-visible:ring-2 active:scale-95"
										>
											{copied ? (
												<Check className="size-3.5" aria-hidden="true" />
											) : (
												<Copy className="size-3.5" aria-hidden="true" />
											)}
										</button>
									</div>
									<Select
										disabled={linkBusy}
										value={link.roleId}
										onValueChange={(roleId) =>
											updateLinkMutation.mutate({ organizationId, roleId })
										}
									>
										<SelectTrigger
											aria-label="Invite link role"
											className="bg-card h-9 w-auto min-w-28 rounded-lg border-2 border-transparent text-sm font-medium"
										>
											<SelectValue placeholder="Role" />
										</SelectTrigger>
										<SelectContent className="bg-card z-50">
											{linkRoles.map((role) => (
												<SelectItem key={role.id} value={role.id}>
													{role.name.replace(/^Organization /, "")}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<span className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
										{new Date(link.expiresAt).getTime() <= Date.now()
											? "Expired"
											: `Expires ${formatRelative(link.expiresAt)}`}
									</span>
									<Button
										type="button"
										variant="ghost"
										size="xs"
										className="text-muted-foreground h-9 rounded-lg"
										disabled={linkBusy}
										onClick={() => resetLinkMutation.mutate({ organizationId })}
									>
										<RefreshCw className="size-3" aria-hidden="true" />
										Reset
									</Button>
								</>
							) : (
								<span className="text-muted-foreground text-xs">
									Turn on to share a link anyone can join with after signing in.
								</span>
							)}
						</div>
					</section>
				)}

				<section aria-label="Directory" className={cn(BENTO, "min-w-0 p-4")}>
					<Tabs
						value={activeSubTab}
						onValueChange={handleSubTabChange}
						variant="segment"
					>
						<div className="border-border/60 flex flex-wrap items-center justify-between gap-3 border-b pb-4 sm:flex-nowrap">
							<TabsList
								aria-label="Directory sections"
								className="bg-muted rounded-xl p-1"
							>
								<TabsTrigger
									value="members"
									className="rounded-lg px-3 py-1.5 text-xs font-semibold"
									indicatorClassName="rounded-lg"
								>
									Members
									<CountChip value={members.length} />
								</TabsTrigger>
								{canInvite && (
									<TabsTrigger
										value="invitations"
										className="rounded-lg px-3 py-1.5 text-xs font-semibold"
										indicatorClassName="rounded-lg"
									>
										Pending
										<CountChip value={pendingInvites.length} />
									</TabsTrigger>
								)}
							</TabsList>
							{seats && <SeatMeter seats={seats} />}
						</div>

						<TabsContent value="members">
							{members.length === 0 ? (
								<p className="text-muted-foreground py-10 text-center text-xs">
									No members yet.
								</p>
							) : (
								<ul className="mt-3 grid gap-1.5">
									{members.map(renderMember)}
								</ul>
							)}
						</TabsContent>

						{canInvite && (
							<TabsContent value="invitations">
								{pendingInvites.length === 0 ? (
									<p className="text-muted-foreground py-10 text-center text-xs">
										No pending invitations.
									</p>
								) : (
									<ul className="mt-3 grid gap-1.5">
										{pendingInvites.map(renderInvite)}
									</ul>
								)}
							</TabsContent>
						)}
					</Tabs>
				</section>
			</div>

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
