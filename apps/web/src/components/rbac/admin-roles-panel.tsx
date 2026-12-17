import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/motion/input";
import { SharedLayoutBg } from "@paisaspend/ui/components/motion/shared-layout-bg";
import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { useAppSelector, useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { ConfirmDialog } from "./confirm-dialog";
import { PanelErrorState, SplitPanelSkeleton } from "./panel-state";
import { PermissionMatrix } from "./permission-matrix";
import {
	hasPerm,
	type PermissionCatalogItem,
	type RbacScope,
	slugify,
} from "./types";

/** "Organization Member" -> "Member": the scope tab already says which kind. */
function shortRoleName(name: string) {
	return name.replace(/^(Organization|Project|Platform) /, "");
}

const FIELD_CLASSES = {
	label: "text-xs font-medium text-muted-foreground",
	field: "h-9 bg-background",
	input: "text-sm",
};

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

	// Most powerful first, so Owner, Admin, Member read top to bottom.
	const ROLE_ORDER = ["owner", "admin", "member"];
	const rank = (slug: string) => {
		const i = ROLE_ORDER.findIndex((word) => slug.endsWith(word));
		return i === -1 ? ROLE_ORDER.length : i;
	};
	const rolesList = [...(rolesQuery.data ?? [])].sort(
		(a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name),
	);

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

	const systemRoles = rolesList.filter((r) => r.isSystem);
	const customRoles = rolesList.filter((r) => !r.isSystem);
	const canSave =
		selectedKeys.length > 0 &&
		Boolean(roleName.trim()) &&
		!createMutation.isPending &&
		!updateMutation.isPending;

	const save = () => {
		const orgInput =
			scope !== "platform" && organizationId ? { organizationId } : {};
		if (creating) {
			createMutation.mutate({
				scope,
				...orgInput,
				name: roleName.trim(),
				slug: roleSlug.trim(),
				description: roleDescription.trim() || undefined,
				permissionKeys: selectedKeys,
			});
		} else if (activeRole) {
			updateMutation.mutate({
				roleId: activeRole.id,
				...orgInput,
				name: roleName.trim(),
				description: roleDescription.trim() || null,
				permissionKeys: selectedKeys,
			});
		}
	};

	const renderRoleGroup = (
		label: string,
		roles: typeof rolesList,
	): ReactNode =>
		roles.length === 0 ? null : (
			<div className="grid gap-0.5">
				<p className="text-muted-foreground px-2.5 pb-1 text-[11px] font-medium tracking-[0.08em] uppercase">
					{label}
				</p>
				<SharedLayoutBg
					as="ul"
					inset={0}
					pillClassName="rounded-lg bg-muted/60"
					className="w-auto flex-row flex-wrap gap-0.5 xl:w-full xl:flex-col"
				>
					{roles.map((r) => {
						const isSelected = !creating && activeRole?.id === r.id;
						return (
							<li key={r.id}>
								<button
									type="button"
									aria-current={isSelected ? "true" : undefined}
									onClick={() => {
										setCreating(false);
										selectRole(r.id);
									}}
									className={cn(
										"focus-visible:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
										isSelected
											? "bg-muted text-foreground font-medium"
											: "text-muted-foreground hover:text-foreground",
									)}
								>
									<span className="min-w-0 flex-1 truncate">
										{shortRoleName(r.name)}
									</span>
									{r.isSystem ? (
										<>
											<Lock
												className="size-3 shrink-0 opacity-50"
												aria-hidden="true"
											/>
											<span className="sr-only">(system role)</span>
										</>
									) : null}
								</button>
							</li>
						);
					})}
				</SharedLayoutBg>
			</div>
		);

	return (
		<div className="grid gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<Tabs
					value={scope}
					onValueChange={(nextScope) => {
						selectScope(nextScope);
						setCreating(false);
					}}
					variant="underline"
				>
					<TabsList aria-label="Role scopes">
						{availableScopes.map((s) => (
							<TabsTrigger key={s} value={s} className="capitalize">
								{s}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>

				{canManageScope && (
					<Button
						type="button"
						variant="outline"
						size="xs"
						className="rounded-full"
						disabled={creating}
						onClick={startCreating}
					>
						<Plus className="size-3.5" />
						New role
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
				<div className="border-border bg-card grid overflow-hidden rounded-2xl border xl:grid-cols-[11rem_minmax(0,1fr)]">
					<nav
						aria-label={`${scope} roles`}
						className="border-border flex flex-wrap items-start gap-x-6 gap-y-3 border-b p-2.5 xl:grid xl:content-start xl:gap-4 xl:border-r xl:border-b-0"
					>
						{renderRoleGroup("System", systemRoles)}
						{renderRoleGroup("Custom", customRoles)}
						{creating ? (
							<div className="text-foreground bg-muted flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium">
								<Plus className="size-3.5 opacity-60" aria-hidden="true" />
								New role
							</div>
						) : null}
					</nav>

					<section className="grid min-w-0 content-start gap-4 p-4 sm:p-5">
						<header className="flex items-start justify-between gap-3">
							<div className="grid min-w-0 gap-0.5">
								<h3 className="font-heading truncate text-base font-bold">
									{creating
										? `New ${scope} role`
										: activeRole
											? shortRoleName(activeRole.name)
											: "Select a role"}
								</h3>
								{!creating && activeRole ? (
									<p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
										<code className="font-mono">{activeRole.slug}</code>
										<span className="tabular-nums">
											{selectedKeys.length}{" "}
											{selectedKeys.length === 1 ? "permission" : "permissions"}
										</span>
										{activeRole.isSystem ? (
											<>
												<span className="inline-flex items-center gap-1 whitespace-nowrap">
													<Lock className="size-3" aria-hidden="true" />
													Built-in, read-only
												</span>
											</>
										) : null}
									</p>
								) : creating ? (
									<p className="text-muted-foreground text-xs">
										Name it, then pick what it can do.
									</p>
								) : null}
							</div>
							{!creating &&
								activeRole &&
								!activeRole.isSystem &&
								canManageScope && (
									<Button
										type="button"
										variant="ghost"
										size="xs"
										className="text-muted-foreground hover:text-destructive rounded-full"
										onClick={() =>
											setDeleteTarget({
												id: activeRole.id,
												name: activeRole.name,
											})
										}
									>
										<Trash2 className="size-3.5" />
										Delete
									</Button>
								)}
						</header>

						{(creating || (activeRole && !activeRole.isSystem)) && (
							<div className="grid gap-3 sm:grid-cols-2">
								<Input
									id="role-name"
									label="Name"
									value={roleName}
									disabled={!editableMatrix}
									onChange={(nextName) => {
										setRoleName(nextName);
										if (creating) {
											setRoleSlug(slugify(nextName).replace(/-/g, "_"));
										}
									}}
									placeholder="Finance Reviewer"
									classNames={FIELD_CLASSES}
								/>
								<Input
									id="role-slug"
									label="Slug"
									value={roleSlug}
									disabled={!creating}
									onChange={setRoleSlug}
									placeholder="finance_reviewer"
									classNames={{ ...FIELD_CLASSES, input: "font-mono text-sm" }}
								/>
								<Input
									id="role-desc"
									label="Description"
									value={roleDescription}
									disabled={!editableMatrix}
									onChange={setRoleDescription}
									placeholder="Can inspect reports and manage member access"
									className="sm:col-span-2"
									classNames={FIELD_CLASSES}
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
							<footer className="flex items-center justify-end gap-2">
								{creating && (
									<Button
										type="button"
										variant="ghost"
										size="xs"
										className="rounded-full"
										onClick={() => setCreating(false)}
									>
										Cancel
									</Button>
								)}
								<Button
									type="button"
									size="xs"
									className="rounded-full"
									disabled={!canSave}
									onClick={save}
								>
									{creating ? "Create role" : "Save changes"}
								</Button>
							</footer>
						)}
					</section>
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
