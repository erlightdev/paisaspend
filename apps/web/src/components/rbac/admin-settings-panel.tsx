import { getSlugChangeAvailability } from "@paisaspend/api/rbac/org-policy";
import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import { Switch } from "@paisaspend/ui/components/motion/switch";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AlertCircle,
	Building2,
	CheckCircle2,
	Loader2,
	Lock,
	Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	SettingsSection,
	TACTILE_INPUT,
	tactile,
	WELL,
} from "@/components/settings/settings-ui";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { hasPerm } from "./types";

export function AdminSettingsPanel({
	organizationId,
	orgName,
	orgSlug,
	orgLogo,
	orgCreatedAt,
	orgSlugUpdatedAt,
	orgPermissions,
	currentUserId,
	isOrganizationOwner,
	isReadOnlySupport,
}: {
	organizationId: string;
	orgName: string;
	orgSlug: string;
	orgLogo: string | null;
	orgCreatedAt: Date | string | null;
	orgSlugUpdatedAt: Date | string | null;
	orgPermissions: readonly string[];
	currentUserId: string;
	isOrganizationOwner: boolean;
	isReadOnlySupport: boolean;
}) {
	const queryClient = useQueryClient();
	const canUpdate =
		!isReadOnlySupport &&
		hasPerm(orgPermissions, "organization.settings.update");
	const canTransfer =
		!isReadOnlySupport &&
		isOrganizationOwner &&
		hasPerm(orgPermissions, "organization.ownership.transfer");
	const canDelete =
		!isReadOnlySupport && hasPerm(orgPermissions, "organization.delete");

	const [name, setName] = useState(orgName);
	const [slug, setSlug] = useState(orgSlug);
	const [debouncedSlug, setDebouncedSlug] = useState(orgSlug);
	const [logo, setLogo] = useState(orgLogo ?? "");

	const slugPolicy = orgCreatedAt
		? getSlugChangeAvailability({
				createdAt: orgCreatedAt,
				slugUpdatedAt: orgSlugUpdatedAt,
			})
		: null;
	const canEditSlug = canUpdate && (slugPolicy?.canChangeSlug ?? true);

	useEffect(() => {
		const normalized = slug.trim().toLowerCase();
		const timer = setTimeout(() => {
			setDebouncedSlug(normalized);
		}, 250);
		return () => clearTimeout(timer);
	}, [slug]);

	const isSlugModified = debouncedSlug !== orgSlug && debouncedSlug.length > 0;
	const slugAvailabilityQuery = useQuery({
		...orpc.organization.checkAvailability.queryOptions({
			input: { slug: debouncedSlug, excludeOrganizationId: organizationId },
		}),
		enabled: canEditSlug && isSlugModified,
	});

	const [targetOwnerId, setTargetOwnerId] = useState("");
	const [demoteSelf, setDemoteSelf] = useState(true);
	const [confirmTransferOpen, setConfirmTransferOpen] = useState(false);

	const [confirmSlug, setConfirmSlug] = useState("");
	const [dangerMode, setDangerMode] = useState<"archive" | "delete" | null>(
		null,
	);

	useEffect(() => {
		setName(orgName);
		setSlug(orgSlug);
		setDebouncedSlug(orgSlug);
		setLogo(orgLogo ?? "");
	}, [orgName, orgSlug, orgLogo]);

	const membersQuery = useQuery({
		...orpc.members.list.queryOptions({ input: { organizationId } }),
		enabled: canTransfer,
	});

	const invalidate = () => {
		queryClient.invalidateQueries({ queryKey: orpc.rbac.context.queryKey() });
		queryClient.invalidateQueries({
			queryKey: orpc.members.list.queryKey({ input: { organizationId } }),
		});
	};

	const updateMutation = useMutation(
		orpc.organization.update.mutationOptions({
			onSuccess: () => {
				toast.success("Organization settings updated");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const transferMutation = useMutation(
		orpc.organization.transferOwnership.mutationOptions({
			onSuccess: () => {
				toast.success("Organization ownership transferred");
				setConfirmTransferOpen(false);
				setTargetOwnerId("");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const archiveOrDeleteMutation = useMutation(
		orpc.organization.archiveOrDelete.mutationOptions({
			onSuccess: (res) => {
				toast.success(
					res.mode === "archive"
						? "Organization archived"
						: "Organization permanently deleted",
				);
				setDangerMode(null);
				setConfirmSlug("");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const eligibleCandidates = (membersQuery.data?.members ?? []).filter(
		(m) => m.status === "active" && m.userId !== currentUserId,
	);

	return (
		<div className="grid gap-3">
			<SettingsSection title="Organization profile">
				<form
					className="grid gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						updateMutation.mutate({
							organizationId,
							name: name.trim(),
							slug: slug.trim(),
							logo: logo.trim() ? logo.trim() : null,
						});
					}}
				>
					<div className="grid gap-4 sm:grid-cols-2">
						<Input
							id="org-set-name"
							label="Organization name"
							disabled={!canUpdate}
							value={name}
							onChange={setName}
							classNames={TACTILE_INPUT}
						/>
						<div className="space-y-1.5">
							<Input
								id="org-set-slug"
								label="URL slug"
								disabled={!canEditSlug}
								value={slug}
								onChange={(value) =>
									setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
								}
								leftIcon={<span className="text-sm font-semibold">/</span>}
								classNames={TACTILE_INPUT}
							/>
							{slugPolicy && !slugPolicy.canChangeSlug ? (
								<p className="text-muted-foreground flex items-center gap-1.5 text-xs">
									<Lock className="size-3 shrink-0" />
									Locked until{" "}
									{slugPolicy.nextAllowedAt.toLocaleDateString(undefined, {
										day: "numeric",
										month: "short",
									})}
								</p>
							) : isSlugModified ? (
								slugAvailabilityQuery.isFetching ? (
									<p className="text-muted-foreground flex items-center gap-1.5 text-xs">
										<Loader2 className="size-3 animate-spin" />
										Checking slug availability…
									</p>
								) : slugAvailabilityQuery.data?.available ? (
									<p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
										<CheckCircle2 className="size-3 shrink-0" />/
										{slugAvailabilityQuery.data.normalizedSlug} is available
									</p>
								) : slugAvailabilityQuery.data ? (
									<p className="text-destructive flex items-center gap-1.5 text-xs">
										<AlertCircle className="size-3 shrink-0" />
										{slugAvailabilityQuery.data.reason === "invalid"
											? "Invalid slug format."
											: `/${slugAvailabilityQuery.data.normalizedSlug} is already taken.`}
									</p>
								) : null
							) : (
								<p className="text-muted-foreground text-xs">
									Can change once every 14 days.
								</p>
							)}
						</div>
						<Input
							id="org-set-logo"
							label="Logo URL"
							type="url"
							disabled={!canUpdate}
							placeholder="https://example.com/logo.png"
							value={logo}
							onChange={setLogo}
							leftIcon={
								logo.trim() ? (
									<img
										src={logo.trim()}
										alt=""
										className="size-5 rounded object-cover"
										onError={(e) => {
											e.currentTarget.style.display = "none";
										}}
									/>
								) : (
									<Building2 />
								)
							}
							classNames={{ ...TACTILE_INPUT, root: "sm:col-span-2" }}
						/>
					</div>
					{canUpdate && (
						<div className="flex justify-end">
							<Button
								type="submit"
								size="sm"
								className={cn(tactile("plum"), "h-9 px-4 text-xs")}
								disabled={
									updateMutation.isPending ||
									(canEditSlug &&
										isSlugModified &&
										(slugAvailabilityQuery.isFetching ||
											!slugAvailabilityQuery.data?.available))
								}
							>
								{updateMutation.isPending ? "Saving…" : "Save changes"}
							</Button>
						</div>
					)}
				</form>
			</SettingsSection>

			{canTransfer && (
				<SettingsSection
					title="Transfer ownership"
					description={
						<>
							Give the Owner role in{" "}
							<strong className="text-foreground font-bold">{orgName}</strong>{" "}
							to another active member.
						</>
					}
				>
					<div className="grid gap-4">
						<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
							<Select value={targetOwnerId} onValueChange={setTargetOwnerId}>
								<SelectTrigger
									aria-label="Select new organization owner"
									className="bg-muted h-10 rounded-lg border-2 border-transparent text-sm font-medium"
								>
									<SelectValue placeholder="Select active member…" />
								</SelectTrigger>
								<SelectContent className="bg-card z-30">
									{eligibleCandidates.map((m) => (
										<SelectItem key={m.userId} value={m.userId}>
											{`${m.userName} (${m.userEmail})`}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Button
								type="button"
								size="sm"
								className={cn(tactile("plum"), "h-10 px-4 text-xs")}
								disabled={!targetOwnerId}
								onClick={() => setConfirmTransferOpen(true)}
							>
								Transfer
							</Button>
						</div>
						<div
							className={cn(
								WELL,
								"flex items-center justify-between gap-4 px-4 py-3",
							)}
						>
							<span id="transfer-demote-self" className="text-xs font-semibold">
								Make me an Organization Admin afterwards
							</span>
							<Switch
								checked={demoteSelf}
								onCheckedChange={setDemoteSelf}
								ariaLabel="Demote me to Organization Admin after transfer"
								className="[&_button[data-state=checked]]:bg-lime shrink-0"
							/>
						</div>
					</div>
				</SettingsSection>
			)}

			{canDelete && (
				<SettingsSection
					tone="danger"
					title="Danger zone"
					description={
						<>
							Archive to make it read-only, or permanently delete{" "}
							<strong className="text-foreground font-bold">{orgName}</strong>.
						</>
					}
					aside={
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								size="sm"
								className={cn(tactile("soft"), "bg-card h-9 px-3.5 text-xs")}
								onClick={() => {
									setConfirmSlug("");
									setDangerMode("archive");
								}}
							>
								Archive
							</Button>
							<Button
								type="button"
								size="sm"
								className={cn(tactile("danger"), "h-9 px-3.5 text-xs")}
								onClick={() => {
									setConfirmSlug("");
									setDangerMode("delete");
								}}
							>
								<Trash2 className="size-4" />
								Delete
							</Button>
						</div>
					}
				/>
			)}

			<ConfirmDialog
				open={confirmTransferOpen}
				title="Confirm ownership transfer"
				description="This transfers full Organization Owner permissions to the selected member."
				confirmLabel="Transfer ownership"
				busy={transferMutation.isPending}
				onClose={() => setConfirmTransferOpen(false)}
				onConfirm={() => {
					transferMutation.mutate({
						organizationId,
						targetUserId: targetOwnerId,
						demoteCurrentOwnerToAdmin: demoteSelf,
					});
				}}
			/>

			<ConfirmDialog
				open={Boolean(dangerMode)}
				title={
					dangerMode === "archive"
						? "Archive organization?"
						: "Permanently delete organization?"
				}
				description={`Type "${orgSlug}" to confirm ${dangerMode ?? "this action"}.`}
				confirmLabel={
					dangerMode === "archive"
						? "Archive organization"
						: "Delete permanently"
				}
				destructive
				busy={archiveOrDeleteMutation.isPending}
				onClose={() => setDangerMode(null)}
				onConfirm={() => {
					if (!dangerMode) return;
					archiveOrDeleteMutation.mutate({
						organizationId,
						confirmSlug,
						mode: dangerMode,
					});
				}}
			>
				<Input
					aria-label="Confirm organization slug"
					placeholder={orgSlug}
					value={confirmSlug}
					onChange={setConfirmSlug}
					classNames={{
						field: "h-10 bg-background",
						input: "font-mono text-sm",
					}}
				/>
			</ConfirmDialog>
		</div>
	);
}
