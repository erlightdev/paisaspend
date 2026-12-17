import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/motion/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, LogOut, MailCheck, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { slugify } from "@/components/rbac/types";
import { orpc } from "@/utils/orpc";

/**
 * Membership notices shown at the top of the user dashboard: pending
 * invitations, creating a first workspace, a suspended membership, and
 * leaving an organization. Renders nothing when none apply.
 */
export function WorkspaceNotices() {
	const queryClient = useQueryClient();
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const rbac = rbacQuery.data;
	const activeOrg = rbac?.activeOrganization ?? null;
	const [newOrgName, setNewOrgName] = useState("");
	const [newOrgSlug, setNewOrgSlug] = useState("");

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

	const leaveOrgMutation = useMutation(
		orpc.members.leave.mutationOptions({
			onSuccess: () => {
				toast.success("Left organization");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	if (!rbac) return null;

	const canLeaveOrg =
		Boolean(activeOrg) &&
		!activeOrg?.isSupportSession &&
		!activeOrg?.isOrganizationCreator &&
		rbac.organizations.filter((o) => !o.isSupportSession).length > 1;
	const hasNotice =
		rbac.pendingInvitations.length > 0 ||
		!activeOrg ||
		activeOrg.memberStatus === "suspended" ||
		canLeaveOrg;
	if (!hasNotice) return null;

	return (
		<div className="grid gap-4">
			{activeOrg && canLeaveOrg && (
				<div className="border-border flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3">
					<p className="text-muted-foreground text-sm">
						You're a member of{" "}
						<span className="text-foreground font-semibold">
							{activeOrg.name}
						</span>
						.
					</p>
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
				</div>
			)}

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
			) : null}
		</div>
	);
}
