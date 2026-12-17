import { slugifyOrgName } from "@paisaspend/api/rbac/org-policy";
import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
	AlertCircle,
	Building2,
	CheckCircle2,
	Loader2,
	Plus,
	Save,
	Trash2,
	UserMinus,
	X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";
import { StatusBadge } from "./status-badge";

export type PlatformUserSummary = {
	id: string;
	name: string;
	email: string;
	banned: boolean;
};

export function PlatformOrgDialog({
	open,
	mode,
	organizationId,
	users,
	canUpdateOrgs,
	canSuspendOrgs,
	canDeleteOrgs,
	currentUserId,
	onClose,
	onMutated,
}: {
	open: boolean;
	mode: "create" | "manage";
	organizationId: string | null;
	users: readonly PlatformUserSummary[];
	canUpdateOrgs: boolean;
	canSuspendOrgs: boolean;
	canDeleteOrgs: boolean;
	currentUserId: string;
	onClose: () => void;
	onMutated: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const [subTab, setSubTab] = useState("profile");

	// Form state (shared across create / manage profile)
	const [name, setName] = useState("");
	const [slug, setSlug] = useState("");
	const [slugTouched, setSlugTouched] = useState(false);
	const [debouncedSlug, setDebouncedSlug] = useState("");
	const [logo, setLogo] = useState("");
	const [seatLimit, setSeatLimit] = useState("10");
	const [ownerUserId, setOwnerUserId] = useState(currentUserId);
	const [status, setStatus] = useState<"active" | "suspended" | "archived">(
		"active",
	);

	// Member assignment state (manage mode)
	const [addUserId, setAddUserId] = useState("");
	const [addRoleId, setAddRoleId] = useState("sys:org:organization_member");

	// Delete confirmation
	const [confirmSlug, setConfirmSlug] = useState("");

	const detailsQuery = useQuery({
		...orpc.platform.getOrganizationDetails.queryOptions({
			input: { organizationId: organizationId ?? "" },
		}),
		enabled: open && mode === "manage" && Boolean(organizationId),
	});

	const detail = detailsQuery.data;

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	// Initialize fields when dialog opens or switches org
	useEffect(() => {
		if (!open) return;
		if (mode === "create") {
			setSubTab("profile");
			setName("");
			setSlug("");
			setSlugTouched(false);
			setDebouncedSlug("");
			setLogo("");
			setOwnerUserId(currentUserId);
			setStatus("active");
			setConfirmSlug("");
		}
	}, [currentUserId, mode, open]);

	useEffect(() => {
		if (!open || mode !== "manage" || !detail) return;
		setName(detail.organization.name);
		setSlug(detail.organization.slug);
		setDebouncedSlug(detail.organization.slug);
		setSlugTouched(true);
		setLogo(detail.organization.logo ?? "");
		setStatus(detail.organization.status);
		setSeatLimit(String(detail.organization.seatLimit));
		setConfirmSlug("");
		const defaultCandidate = users.find(
			(u) => !u.banned && !detail.members.some((m) => m.userId === u.id),
		);
		setAddUserId(defaultCandidate?.id ?? users[0]?.id ?? "");
		setAddRoleId("sys:org:organization_member");
	}, [detail, mode, open, users]);

	useEffect(() => {
		const normalized = slug.trim().toLowerCase();
		const timer = setTimeout(() => setDebouncedSlug(normalized), 250);
		return () => clearTimeout(timer);
	}, [slug]);

	const checkSlugEnabled =
		open &&
		debouncedSlug.length > 0 &&
		(mode === "create" || debouncedSlug !== detail?.organization.slug);

	const availabilityQuery = useQuery({
		...orpc.organization.checkAvailability.queryOptions({
			input: {
				slug: debouncedSlug,
				...(mode === "manage" && organizationId
					? { excludeOrganizationId: organizationId }
					: {}),
			},
		}),
		enabled: checkSlugEnabled,
	});

	const createMutation = useMutation(
		orpc.platform.createOrganization.mutationOptions({
			onSuccess: (created) => {
				toast.success(`Created organization "${created.name}"`);
				onMutated();
				onClose();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const updateMutation = useMutation(
		orpc.platform.updateOrganization.mutationOptions({
			onSuccess: () => {
				toast.success("Organization updated");
				onMutated();
				detailsQuery.refetch();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const memberMutation = useMutation(
		orpc.platform.manageOrganizationMember.mutationOptions({
			onSuccess: () => {
				toast.success("Organization membership updated");
				onMutated();
				detailsQuery.refetch();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const removeMemberMutation = useMutation(
		orpc.platform.removeOrganizationMember.mutationOptions({
			onSuccess: () => {
				toast.success("Member removed from organization");
				onMutated();
				detailsQuery.refetch();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const deleteMutation = useMutation(
		orpc.platform.deleteOrganization.mutationOptions({
			onSuccess: () => {
				toast.success("Organization deleted");
				onMutated();
				onClose();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const busy =
		createMutation.isPending ||
		updateMutation.isPending ||
		memberMutation.isPending ||
		removeMemberMutation.isPending ||
		deleteMutation.isPending;

	const isSlugUnchanged =
		mode === "manage" &&
		slug.trim().toLowerCase() === detail?.organization.slug;
	const slugValid =
		isSlugUnchanged || Boolean(availabilityQuery.data?.available);

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			onCancel={(e) => {
				e.preventDefault();
				if (!busy) onClose();
			}}
			onClose={() => {
				if (open) onClose();
			}}
			className="border-border bg-card text-card-foreground rounded-card shadow-float m-auto w-[min(640px,calc(100vw-2rem))] overflow-visible border p-6"
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2
						id={titleId}
						className="font-heading flex items-center gap-2 text-lg font-extrabold text-balance"
					>
						<Building2 className="text-primary size-4.5 shrink-0" />
						{mode === "create"
							? "Create organization"
							: (detail?.organization.name ?? "Manage organization")}
					</h2>
					<p className="text-muted-foreground mt-1 text-xs">
						{mode === "create"
							? "Provision a workspace and assign its initial organization owner."
							: detail
								? `/${detail.organization.slug} · ${detail.members.length} members · ${detail.projects.length} projects`
								: "Loading organization details…"}
					</p>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={busy}
					onClick={onClose}
					aria-label="Close dialog"
					className="cursor-pointer"
				>
					<X className="size-4" />
				</Button>
			</div>

			{mode === "create" ? (
				<form
					className="mt-5 grid gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						createMutation.mutate({
							name: name.trim(),
							slug: slug.trim().toLowerCase(),
							logo: logo.trim() || undefined,
							ownerUserId,
						});
					}}
				>
					<Input
						id="plat-org-create-name"
						label="Organization name"
						value={name}
						onChange={(v) => {
							setName(v);
							if (!slugTouched) setSlug(slugifyOrgName(v));
						}}
						placeholder="Acme Treasury"
						required
						classNames={{ field: "h-10 bg-background", input: "text-sm" }}
					/>

					<div className="space-y-1.5">
						<Input
							id="plat-org-create-slug"
							label="URL slug"
							value={slug}
							onChange={(v) => {
								setSlugTouched(true);
								setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, ""));
							}}
							placeholder="acme-treasury"
							required
							classNames={{
								field: "h-10 bg-background",
								input: "font-mono text-sm",
							}}
						/>
						{debouncedSlug && checkSlugEnabled ? (
							<div className="text-xs">
								{availabilityQuery.isFetching ? (
									<span className="text-muted-foreground inline-flex items-center gap-1">
										<Loader2 className="size-3 animate-spin" />
										Checking availability…
									</span>
								) : availabilityQuery.data?.available ? (
									<span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
										<CheckCircle2 className="size-3" />/
										{availabilityQuery.data.normalizedSlug} is available
									</span>
								) : availabilityQuery.data ? (
									<div className="text-destructive flex items-center justify-between gap-2">
										<span className="inline-flex items-center gap-1">
											<AlertCircle className="size-3" />/
											{availabilityQuery.data.normalizedSlug} is taken
										</span>
										<button
											type="button"
											onClick={() => {
												setSlugTouched(true);
												setSlug(availabilityQuery.data.suggestedSlug);
											}}
											className="text-foreground cursor-pointer font-mono underline"
										>
											Use /{availabilityQuery.data.suggestedSlug}
										</button>
									</div>
								) : null}
							</div>
						) : null}
					</div>

					<div className="flex flex-col gap-1.5">
						<span className="text-foreground text-xs font-semibold">
							Initial organization owner
						</span>
						<Select value={ownerUserId} onValueChange={setOwnerUserId}>
							<SelectTrigger className="bg-background h-10">
								<SelectValue placeholder="Select owner" />
							</SelectTrigger>
							<SelectContent className="bg-card z-30">
								{users
									.filter((u) => !u.banned)
									.map((u) => (
										<SelectItem key={u.id} value={u.id}>
											{u.name} ({u.email})
										</SelectItem>
									))}
							</SelectContent>
						</Select>
					</div>

					<Input
						id="plat-org-create-logo"
						label="Logo URL (optional)"
						type="url"
						value={logo}
						onChange={setLogo}
						placeholder="https://example.com/logo.png"
						classNames={{ field: "h-10 bg-background", input: "text-sm" }}
					/>

					<div className="flex justify-end gap-2 pt-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onClose}
							disabled={busy}
							className="cursor-pointer rounded-full"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							size="sm"
							disabled={busy || !name.trim() || !slug.trim() || !slugValid}
							className="cursor-pointer rounded-full"
						>
							<Plus className="size-3.5" />
							Create organization
						</Button>
					</div>
				</form>
			) : (
				<div className="mt-4">
					<Tabs value={subTab} onValueChange={setSubTab} variant="underline">
						<TabsList aria-label="Organization management sections">
							<TabsTrigger value="profile">Profile &amp; Status</TabsTrigger>
							<TabsTrigger value="members">
								Members ({detail?.members.length ?? 0})
							</TabsTrigger>
							{canDeleteOrgs && (
								<TabsTrigger value="danger">Danger</TabsTrigger>
							)}
						</TabsList>

						<TabsContent value="profile" className="pt-4">
							<form
								className="grid gap-3.5 sm:grid-cols-2"
								onSubmit={(e) => {
									e.preventDefault();
									if (!organizationId) return;
									updateMutation.mutate({
										organizationId,
										name: name.trim(),
										slug: slug.trim().toLowerCase(),
										logo: logo.trim() || null,
										status,
										seatLimit: Number(seatLimit),
									});
								}}
							>
								<Input
									id="plat-org-edit-name"
									label="Organization name"
									disabled={!canUpdateOrgs}
									value={name}
									onChange={setName}
									classNames={{ field: "h-10 bg-background", input: "text-sm" }}
								/>

								<div className="space-y-1">
									<Input
										id="plat-org-edit-slug"
										label="URL slug"
										disabled={!canUpdateOrgs}
										value={slug}
										onChange={(v) =>
											setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, ""))
										}
										classNames={{
											field: "h-10 bg-background",
											input: "font-mono text-sm",
										}}
									/>
									{checkSlugEnabled && availabilityQuery.data ? (
										<p
											className={
												availabilityQuery.data.available
													? "text-xs text-emerald-600 dark:text-emerald-400"
													: "text-destructive text-xs"
											}
										>
											{availabilityQuery.data.available
												? `/${availabilityQuery.data.normalizedSlug} is available`
												: `/${availabilityQuery.data.normalizedSlug} is taken`}
										</p>
									) : null}
								</div>

								<div className="flex flex-col gap-1.5">
									<span className="text-foreground text-xs font-semibold">
										Lifecycle status
									</span>
									<Select
										value={status}
										onValueChange={(v) =>
											setStatus(v as "active" | "suspended" | "archived")
										}
										disabled={!canUpdateOrgs}
									>
										<SelectTrigger className="bg-background h-10">
											<SelectValue />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											<SelectItem value="active">Active</SelectItem>
											{canSuspendOrgs && (
												<SelectItem value="suspended">Suspended</SelectItem>
											)}
											<SelectItem value="archived">Archived</SelectItem>
										</SelectContent>
									</Select>
								</div>

								<Input
									id="plat-org-edit-logo"
									label="Logo URL (optional)"
									type="url"
									disabled={!canUpdateOrgs}
									value={logo}
									onChange={setLogo}
									placeholder="https://example.com/logo.png"
									classNames={{ field: "h-10 bg-background", input: "text-sm" }}
								/>

								<Input
									id="plat-org-edit-seats"
									label="Seat limit (members + pending invites)"
									type="number"
									inputMode="numeric"
									min={1}
									max={10000}
									disabled={!canUpdateOrgs}
									value={seatLimit}
									onChange={(v) => setSeatLimit(v.replace(/\D/g, ""))}
									classNames={{
										field: "h-10 bg-background",
										input: "text-sm tabular-nums",
									}}
								/>

								{canUpdateOrgs && (
									<div className="flex justify-end gap-2 pt-2 sm:col-span-2">
										<Button
											type="submit"
											size="sm"
											disabled={
												busy ||
												!name.trim() ||
												!slugValid ||
												Number(seatLimit) < 1 ||
												Number(seatLimit) > 10000
											}
											className="cursor-pointer rounded-full"
										>
											<Save className="size-3.5" />
											Save changes
										</Button>
									</div>
								)}
							</form>
						</TabsContent>

						<TabsContent value="members" className="space-y-4 pt-4">
							{canUpdateOrgs && (
								<form
									className="border-border bg-background/60 grid gap-2.5 rounded-xl border p-3 sm:grid-cols-[1.3fr_1fr_auto]"
									onSubmit={(e) => {
										e.preventDefault();
										if (!organizationId || !addUserId || !addRoleId) return;
										memberMutation.mutate({
											organizationId,
											userId: addUserId,
											roleIds: [addRoleId],
											status: "active",
										});
									}}
								>
									<Select value={addUserId} onValueChange={setAddUserId}>
										<SelectTrigger className="bg-card h-9 text-xs">
											<SelectValue placeholder="Select user" />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											{users.map((u) => (
												<SelectItem key={u.id} value={u.id}>
													{u.name} ({u.email})
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Select value={addRoleId} onValueChange={setAddRoleId}>
										<SelectTrigger className="bg-card h-9 text-xs">
											<SelectValue placeholder="Role" />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											{(detail?.orgRoles ?? []).map((r) => (
												<SelectItem key={r.id} value={r.id}>
													{r.name}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Button
										type="submit"
										size="sm"
										disabled={busy || !addUserId}
										className="h-9 cursor-pointer rounded-full"
									>
										<Plus className="size-3.5" />
										Assign
									</Button>
								</form>
							)}

							<div className="divide-border max-h-60 divide-y overflow-y-auto rounded-xl border">
								{(detail?.members ?? []).length === 0 ? (
									<p className="text-muted-foreground p-4 text-xs">
										No members in this organization.
									</p>
								) : (
									(detail?.members ?? []).map((m) => (
										<div
											key={m.id}
											className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
										>
											<div className="min-w-0">
												<div className="truncate font-medium">{m.userName}</div>
												<div className="text-muted-foreground truncate text-xs">
													{m.userEmail}
												</div>
											</div>
											<div className="flex flex-wrap items-center gap-1.5">
												<StatusBadge
													tone={
														m.status === "suspended" ? "suspended" : "active"
													}
													label={m.status}
													showIcon={false}
												/>
												{m.roles.map((r) => (
													<StatusBadge
														key={r.id}
														tone="system"
														label={r.name}
														showIcon={false}
													/>
												))}
												{canUpdateOrgs && organizationId && (
													<Button
														type="button"
														variant="ghost"
														size="icon-xs"
														disabled={busy}
														title="Remove member"
														onClick={() =>
															removeMemberMutation.mutate({
																organizationId,
																userId: m.userId,
															})
														}
														className="text-muted-foreground hover:text-destructive cursor-pointer"
													>
														<UserMinus className="size-3.5" />
													</Button>
												)}
											</div>
										</div>
									))
								)}
							</div>
						</TabsContent>

						{canDeleteOrgs && detail && (
							<TabsContent value="danger" className="space-y-3 pt-4">
								<p className="text-muted-foreground text-xs leading-relaxed">
									Permanently deleting{" "}
									<span className="text-foreground font-semibold">
										{detail.organization.name}
									</span>{" "}
									removes all memberships, projects, and custom roles in this
									organization. Type{" "}
									<span className="text-foreground font-mono font-semibold">
										{detail.organization.slug}
									</span>{" "}
									to confirm.
								</p>
								<Input
									id="plat-org-delete-confirm"
									label="Confirm organization slug"
									value={confirmSlug}
									onChange={setConfirmSlug}
									placeholder={detail.organization.slug}
									classNames={{
										field: "h-10 bg-background",
										input: "font-mono text-sm",
									}}
								/>
								<div className="flex justify-end">
									<Button
										type="button"
										variant="destructive"
										size="sm"
										disabled={
											busy ||
											confirmSlug.trim().toLowerCase() !==
												detail.organization.slug
										}
										onClick={() => {
											if (!organizationId) return;
											deleteMutation.mutate({
												organizationId,
												confirmSlug: confirmSlug.trim().toLowerCase(),
											});
										}}
										className="cursor-pointer rounded-full"
									>
										<Trash2 className="size-3.5" />
										Delete organization
									</Button>
								</div>
							</TabsContent>
						)}
					</Tabs>
				</div>
			)}
		</dialog>
	);
}
