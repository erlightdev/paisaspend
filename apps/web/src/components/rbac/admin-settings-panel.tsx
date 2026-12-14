import { getSlugChangeAvailability } from "@paisaspend/api/rbac/org-policy";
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
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AlertCircle,
	ArrowLeftRight,
	CheckCircle2,
	Loader2,
	Lock,
	Save,
	Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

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
		<div className="grid gap-6">
			<Card size="sm">
				<CardHeader>
					<CardTitle className="text-base">Organization Profile</CardTitle>
				</CardHeader>
				<CardContent>
					<form
						className="grid gap-4 sm:grid-cols-2"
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
						<Input
							id="org-set-name"
							label="Organization name"
							disabled={!canUpdate}
							value={name}
							onChange={setName}
							classNames={{
								label: "text-xs font-semibold",
								field: "h-10 bg-card",
								input: "text-sm",
							}}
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
								classNames={{
									label: "text-xs font-semibold",
									field: "h-10 bg-card",
									input: "font-mono text-sm",
								}}
							/>
							{slugPolicy && !slugPolicy.canChangeSlug ? (
								<p className="text-muted-foreground flex items-center gap-1.5 text-xs tabular-nums">
									<Lock className="size-3 shrink-0" />
									Slug changes are limited to once every 14 days. Next change in{" "}
									{slugPolicy.remainingDays}{" "}
									{slugPolicy.remainingDays === 1 ? "day" : "days"} (
									{slugPolicy.nextAllowedAt.toISOString().slice(0, 10)}).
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
									Can be updated once every 14 days.
								</p>
							)}
						</div>
						<Input
							id="org-set-logo"
							label="Logo URL (optional)"
							type="url"
							disabled={!canUpdate}
							placeholder="https://example.com/logo.png"
							value={logo}
							onChange={setLogo}
							classNames={{
								root: "sm:col-span-2",
								label: "text-xs font-semibold",
								field: "h-10 bg-card",
								input: "text-sm",
							}}
						/>
						{canUpdate && (
							<div className="flex justify-end sm:col-span-2">
								<Button
									type="submit"
									size="sm"
									className="cursor-pointer rounded-full"
									disabled={
										updateMutation.isPending ||
										(canEditSlug &&
											isSlugModified &&
											(slugAvailabilityQuery.isFetching ||
												!slugAvailabilityQuery.data?.available))
									}
								>
									<Save className="size-4" />
									Save settings
								</Button>
							</div>
						)}
					</form>
				</CardContent>
			</Card>

			{canTransfer && (
				<Card size="sm">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-base">
							<ArrowLeftRight className="size-4" aria-hidden="true" />
							Transfer Organization Ownership
						</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-4">
						<p className="text-muted-foreground text-sm">
							Transfer Organization Owner role in <strong>{orgName}</strong>.
						</p>
						<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
							<Select value={targetOwnerId} onValueChange={setTargetOwnerId}>
								<SelectTrigger
									aria-label="Select new organization owner"
									className="bg-card h-10"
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
								className="rounded-full"
								disabled={!targetOwnerId}
								onClick={() => setConfirmTransferOpen(true)}
							>
								Transfer ownership
							</Button>
						</div>
						<Checkbox
							id="transfer-demote-self"
							checked={demoteSelf}
							onCheckedChange={(v) => setDemoteSelf(Boolean(v))}
							label="Demote my account from Organization Owner to Organization Admin after transfer"
							className="text-xs"
						/>
					</CardContent>
				</Card>
			)}

			{canDelete && (
				<Card size="sm" className="border-destructive/40">
					<CardHeader>
						<CardTitle className="text-destructive text-base">
							Danger Zone
						</CardTitle>
					</CardHeader>
					<CardContent className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-muted-foreground text-sm">
							Archive to make read-only, or permanently delete{" "}
							<strong>{orgName}</strong>.
						</p>
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="rounded-full"
								onClick={() => {
									setConfirmSlug("");
									setDangerMode("archive");
								}}
							>
								Archive organization
							</Button>
							<Button
								type="button"
								variant="destructive"
								size="sm"
								className="rounded-full"
								onClick={() => {
									setConfirmSlug("");
									setDangerMode("delete");
								}}
							>
								<Trash2 className="size-4" />
								Delete organization
							</Button>
						</div>
					</CardContent>
				</Card>
			)}

			<ConfirmDialog
				open={confirmTransferOpen}
				title="Confirm ownership transfer"
				description="This transfers full Organization Owner permissions to the selected member and records an audit event."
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
						field: "h-10 bg-card",
						input: "font-mono text-sm",
					}}
				/>
			</ConfirmDialog>
		</div>
	);
}
