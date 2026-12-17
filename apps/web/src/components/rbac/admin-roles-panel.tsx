import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useAppSelector, useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { PanelErrorState, SplitPanelSkeleton } from "./panel-state";
import { PermissionMatrix } from "./permission-matrix";
import { StatusBadge } from "./status-badge";
import {
	hasPerm,
	type PermissionCatalogItem,
	type RbacScope,
	slugify,
} from "./types";

export function AdminRolesPanel({
	organizationId,
	orgPermissions,
	platformPermissions,
	isOrganizationOwner,
	isPlatformOwner,
	isReadOnlySupport,
	catalog,
	searchScope,
	searchRoleId,
	onSearchChange,
}: {
	organizationId: string | null;
	orgPermissions: readonly string[];
	platformPermissions: readonly string[];
	isOrganizationOwner: boolean;
	isPlatformOwner: boolean;
	isReadOnlySupport: boolean;
	catalog: readonly PermissionCatalogItem[];
	searchScope?: RbacScope;
	searchRoleId?: string;
	onSearchChange?: (next: { scope?: RbacScope; roleId?: string }) => void;
}) {
	const queryClient = useQueryClient();
	const appStore = useAppStore();
	const storedScope = useAppSelector((s) => s.rolesScope);

	const availableScopes: RbacScope[] = useMemo(() => {
		const list: RbacScope[] = [];
		if (organizationId && hasPerm(orgPermissions, "organization.roles.read")) {
			list.push("organization", "project");
		}
		if (hasPerm(platformPermissions, "platform.roles.read")) {
			list.push("platform");
		}
		return list;
	}, [organizationId, orgPermissions, platformPermissions]);

	const requestedScope = searchScope ?? storedScope;
	const scope: RbacScope = availableScopes.includes(requestedScope)
		? requestedScope
		: (availableScopes[0] ?? "organization");
	const scopeKey = `${scope}:${scope === "platform" ? "platform" : (organizationId ?? "none")}`;
	const storedRoleId = useAppSelector((s) => s.selectedRoleIdByScope[scopeKey]);
	const selectedRoleId = searchRoleId ?? storedRoleId ?? null;
	const [creating, setCreating] = useState(false);

	const [roleName, setRoleName] = useState("");
	const [roleSlug, setRoleSlug] = useState("");
	const [roleDescription, setRoleDescription] = useState("");
	const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
	const [deleteTarget, setDeleteTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const selectScope = (nextScope: RbacScope) => {
		appStore.actions.setRolesScope(nextScope);
		onSearchChange?.({ scope: nextScope, roleId: undefined });
	};

	const selectRole = (roleId: string | null) => {
		appStore.actions.setSelectedRole(scopeKey, roleId);
		onSearchChange?.({ roleId: roleId ?? undefined });
	};

	const canManageScope =
		!isReadOnlySupport &&
		(scope === "platform"
			? hasPerm(platformPermissions, "platform.roles.manage")
			: hasPerm(orgPermissions, "organization.roles.manage"));

	const rolesQuery = useQuery({
		...orpc.roles.list.queryOptions({
			input: {
				scope,
				...(scope !== "platform" && organizationId ? { organizationId } : {}),
			},
		}),
		enabled: scope === "platform" || Boolean(organizationId),
	});

	const rolesList = rolesQuery.data ?? [];

	const activeRole = useMemo(
		() =>
			rolesList.find((r) => r.id === selectedRoleId) ?? rolesList[0] ?? null,
		[rolesList, selectedRoleId],
	);

	useEffect(() => {
		if (creating) return;
		if (activeRole) {
			setRoleName(activeRole.name);
			setRoleSlug(activeRole.slug);
			setRoleDescription(activeRole.description ?? "");
			setSelectedKeys(activeRole.permissionKeys);
		}
	}, [activeRole, creating]);

	const disabledKeys = useMemo(() => {
		if (scope === "platform") {
			if (isPlatformOwner) return new Set<string>();
			return new Set(
				catalog
					.filter(
						(p) =>
							p.scope === "platform" && !platformPermissions.includes(p.key),
					)
					.map((p) => p.key),
			);
		}
		if (scope === "organization") {
			if (isOrganizationOwner) return new Set<string>();
			return new Set(
				catalog
					.filter(
						(p) =>
							p.scope === "organization" && !orgPermissions.includes(p.key),
					)
					.map((p) => p.key),
			);
		}
		return new Set<string>();
	}, [
		scope,
		catalog,
		isPlatformOwner,
		isOrganizationOwner,
		platformPermissions,
		orgPermissions,
	]);

	const invalidate = () => {
		queryClient.invalidateQueries({
			queryKey: orpc.roles.list.queryKey({
				input: {
					scope,
					...(scope !== "platform" && organizationId ? { organizationId } : {}),
				},
			}),
		});
		queryClient.invalidateQueries({ queryKey: orpc.rbac.context.queryKey() });
	};

	const createMutation = useMutation(
		orpc.roles.create.mutationOptions({
			onSuccess: (created) => {
				toast.success(`Role "${created.name}" created`);
				setCreating(false);
				selectRole(created.id);
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const updateMutation = useMutation(
		orpc.roles.update.mutationOptions({
			onSuccess: () => {
				toast.success("Role permissions updated");
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const deleteMutation = useMutation(
		orpc.roles.delete.mutationOptions({
			onSuccess: () => {
				toast.success("Custom role deleted");
				setDeleteTarget(null);
				selectRole(null);
				invalidate();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const togglePermission = (key: string, checked: boolean) => {
		setSelectedKeys((prev) =>
			checked
				? prev.includes(key)
					? prev
					: [...prev, key]
				: prev.filter((k) => k !== key),
		);
	};

	const startCreating = () => {
		setCreating(true);
		setRoleName("");
		setRoleSlug("");
		setRoleDescription("");
		setSelectedKeys([]);
	};

	const editableMatrix =
		creating || Boolean(activeRole && !activeRole.isSystem && canManageScope);

	return (
		<div className="grid gap-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<Tabs
					value={scope}
					onValueChange={(nextScope) => {
						selectScope(nextScope);
						setCreating(false);
					}}
					variant="segment"
				>
					<TabsList aria-label="Role scopes">
						{availableScopes.map((s) => (
							<TabsTrigger key={s} value={s} className="capitalize">
								{s} roles
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>

				{canManageScope && (
					<Button
						type="button"
						size="sm"
						className="rounded-full"
						onClick={startCreating}
					>
						<Plus className="size-4" />
						New custom role
					</Button>
				)}
			</div>

			{rolesQuery.isLoading ? (
				<SplitPanelSkeleton />
			) : rolesQuery.isError ? (
				<PanelErrorState
					title="Unable to load roles"
					description="Could not fetch role definitions for this scope."
					retrying={rolesQuery.isFetching}
					onRetry={() => rolesQuery.refetch()}
				/>
			) : (
				<div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
					<Card size="sm" className="h-fit">
						<CardHeader>
							<CardTitle className="text-sm capitalize">
								{scope} roles (
								<span className="tabular-nums">{rolesList.length}</span>)
							</CardTitle>
						</CardHeader>
						<CardContent className="grid gap-1.5">
							{rolesList.map((r) => {
								const isSelected = !creating && activeRole?.id === r.id;
								return (
									<button
										key={r.id}
										type="button"
										onClick={() => {
											setCreating(false);
											selectRole(r.id);
										}}
										className={cn(
											"flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-sm transition-[transform,background-color,border-color] duration-140 ease-out motion-safe:active:scale-[0.985]",
											isSelected
												? "border-ring bg-secondary font-semibold"
												: "hover:bg-muted border-transparent",
										)}
									>
										<div className="min-w-0">
											<div className="truncate">{r.name}</div>
											<div className="text-muted-foreground truncate font-mono text-[11px]">
												{r.slug}
											</div>
										</div>
										<StatusBadge
											tone={r.isSystem ? "system" : "neutral"}
											label={r.isSystem ? "System" : "Custom"}
											showIcon={false}
										/>
									</button>
								);
							})}
						</CardContent>
					</Card>

					<Card size="sm">
						<CardHeader>
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div>
									<CardTitle className="text-base">
										{creating
											? `Create Custom ${scope} Role`
											: (activeRole?.name ?? "Select a role")}
									</CardTitle>
									{!creating && activeRole?.isSystem && (
										<p className="text-muted-foreground mt-1 text-xs">
											System role — read-only.
										</p>
									)}
								</div>
								{!creating &&
									activeRole &&
									!activeRole.isSystem &&
									canManageScope && (
										<Button
											type="button"
											variant="destructive"
											size="xs"
											onClick={() =>
												setDeleteTarget({
													id: activeRole.id,
													name: activeRole.name,
												})
											}
										>
											<Trash2 className="size-3" />
											Delete role
										</Button>
									)}
							</div>
						</CardHeader>
						<CardContent className="grid gap-4">
							{(creating || (activeRole && !activeRole.isSystem)) && (
								<div className="grid gap-3 sm:grid-cols-2">
									<Input
										id="role-name"
										label="Role name"
										value={roleName}
										disabled={!editableMatrix}
										onChange={(nextName) => {
											setRoleName(nextName);
											if (creating) {
												setRoleSlug(slugify(nextName).replace(/-/g, "_"));
											}
										}}
										placeholder="Finance Reviewer"
										classNames={{
											label: "text-xs font-semibold",
											field: "h-10 bg-card",
											input: "text-sm",
										}}
									/>
									<Input
										id="role-slug"
										label="Slug"
										value={roleSlug}
										disabled={!creating}
										onChange={setRoleSlug}
										placeholder="finance_reviewer"
										classNames={{
											label: "text-xs font-semibold",
											field: "h-10 bg-card",
											input: "font-mono text-sm",
										}}
									/>
									<Input
										id="role-desc"
										label="Description"
										value={roleDescription}
										disabled={!editableMatrix}
										onChange={setRoleDescription}
										placeholder="Can inspect reports and manage member access"
										className="sm:col-span-2"
										classNames={{
											label: "text-xs font-semibold",
											field: "h-10 bg-card",
											input: "text-sm",
										}}
									/>
								</div>
							)}

							<PermissionMatrix
								scope={scope}
								catalog={catalog}
								selectedKeys={selectedKeys}
								editable={editableMatrix}
								disabledKeys={disabledKeys}
								onToggle={togglePermission}
								caption={`${scope} permission matrix`}
							/>

							{editableMatrix && (
								<div className="flex flex-wrap justify-end gap-2">
									{creating && (
										<Button
											type="button"
											variant="outline"
											size="sm"
											className="rounded-full"
											onClick={() => setCreating(false)}
										>
											Cancel
										</Button>
									)}
									<Button
										type="button"
										size="sm"
										className="rounded-full"
										disabled={
											selectedKeys.length === 0 ||
											!roleName.trim() ||
											createMutation.isPending ||
											updateMutation.isPending
										}
										onClick={() => {
											if (creating) {
												createMutation.mutate({
													scope,
													...(scope !== "platform" && organizationId
														? { organizationId }
														: {}),
													name: roleName.trim(),
													slug: roleSlug.trim(),
													description: roleDescription.trim() || undefined,
													permissionKeys: selectedKeys,
												});
											} else if (activeRole) {
												updateMutation.mutate({
													roleId: activeRole.id,
													...(scope !== "platform" && organizationId
														? { organizationId }
														: {}),
													name: roleName.trim(),
													description: roleDescription.trim() || null,
													permissionKeys: selectedKeys,
												});
											}
										}}
									>
										<Save className="size-4" />
										{creating ? "Create role" : "Save changes"}
									</Button>
								</div>
							)}
						</CardContent>
					</Card>
				</div>
			)}

			<ConfirmDialog
				open={Boolean(deleteTarget)}
				title="Delete custom role?"
				description={`Delete "${deleteTarget?.name ?? ""}"? Roles currently assigned to members cannot be deleted until reassigned.`}
				confirmLabel="Delete role"
				destructive
				busy={deleteMutation.isPending}
				onClose={() => setDeleteTarget(null)}
				onConfirm={() => {
					if (!deleteTarget) return;
					deleteMutation.mutate({
						roleId: deleteTarget.id,
						...(scope !== "platform" && organizationId
							? { organizationId }
							: {}),
					});
				}}
			/>
		</div>
	);
}
