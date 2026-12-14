import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Table,
	type TableColumn,
} from "@paisaspend/ui/components/motion/table";
import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { Tooltip } from "@paisaspend/ui/components/motion/tooltip";
import { useQuery } from "@tanstack/react-query";
import { Copy, Eye, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
	type AuditViewScope,
	useAppSelector,
	useAppStore,
} from "@/stores/app-store";
import { orpc } from "@/utils/orpc";
import { PanelEmptyState, PanelErrorState, TableSkeleton } from "./panel-state";
import { StatusBadge } from "./status-badge";
import { hasPerm } from "./types";

function formatMetadataSummary(
	metadata: Record<string, unknown> | null,
): string {
	if (!metadata) return "";

	const name = typeof metadata.name === "string" ? metadata.name : null;
	const slug =
		typeof metadata.slug === "string"
			? metadata.slug
			: typeof metadata.organizationSlug === "string"
				? metadata.organizationSlug
				: null;

	if (name && slug) return `${name} · /${slug}`;
	if (
		typeof metadata.previousStatus === "string" &&
		typeof metadata.nextStatus === "string"
	) {
		return `${metadata.previousStatus} → ${metadata.nextStatus}`;
	}
	if (typeof metadata.email === "string") return metadata.email;
	if (slug) return `/${slug}`;
	if (name) return name;

	const pairs = Object.entries(metadata)
		.filter(
			([, value]) => value !== null && value !== undefined && value !== "",
		)
		.slice(0, 3)
		.map(([key, value]) => {
			const label = key.replace(/([A-Z])/g, " $1").toLowerCase();
			if (typeof value === "boolean")
				return `${label}: ${value ? "yes" : "no"}`;
			if (typeof value === "string" && value.length > 24) {
				return `${label}: ${value.slice(0, 8)}…`;
			}
			if (Array.isArray(value)) return `${label}: ${value.join(", ")}`;
			return `${label}: ${String(value)}`;
		});

	return pairs.join(" · ");
}

function formatActionLabel(action: string): string {
	return action.replace(/\./g, " · ").replace(/_/g, " ");
}

export function AdminAuditPanel({
	organizationId,
	orgPermissions,
	platformPermissions,
	searchScope,
	searchQuery,
	onSearchChange,
}: {
	organizationId: string | null;
	orgPermissions: readonly string[];
	platformPermissions: readonly string[];
	searchScope?: AuditViewScope;
	searchQuery?: string;
	onSearchChange?: (next: { scope?: AuditViewScope; q?: string }) => void;
}) {
	const appStore = useAppStore();
	const storedScope = useAppSelector((s) => s.auditScope);
	const storedFilter = useAppSelector((s) => s.auditFilter);
	const canReadOrgAudit =
		Boolean(organizationId) && hasPerm(orgPermissions, "audit.read");
	const canReadPlatformAudit = hasPerm(
		platformPermissions,
		"platform.audit.read",
	);

	const requestedScope = searchScope ?? storedScope;
	const viewScope: AuditViewScope =
		requestedScope === "platform" && canReadPlatformAudit
			? "platform"
			: canReadOrgAudit
				? "organization"
				: "platform";
	const filterText = searchQuery ?? storedFilter;

	const setViewScope = (scope: AuditViewScope) => {
		appStore.actions.setAuditScope(scope);
		onSearchChange?.({ scope });
	};
	const setFilterText = (q: string) => {
		appStore.actions.setAuditFilter(q);
		onSearchChange?.({ q: q || undefined });
	};

	const orgAuditQuery = useQuery({
		...orpc.organization.listAuditLogs.queryOptions({
			input: { organizationId: organizationId ?? "", limit: 100 },
		}),
		enabled: viewScope === "organization" && canReadOrgAudit,
	});

	const platformAuditQuery = useQuery({
		...orpc.platform.listAuditLogs.queryOptions({
			input: { limit: 100 },
		}),
		enabled: viewScope === "platform" && canReadPlatformAudit,
	});

	const activeQuery =
		viewScope === "organization" ? orgAuditQuery : platformAuditQuery;

	const rawRows = activeQuery.data ?? [];
	const rows = useMemo(
		() =>
			rawRows.filter((entry) => {
				if (!filterText.trim()) return true;
				const q = filterText.trim().toLowerCase();
				return (
					entry.action.toLowerCase().includes(q) ||
					entry.targetType.toLowerCase().includes(q) ||
					(entry.actorEmail?.toLowerCase().includes(q) ?? false) ||
					(entry.actorName?.toLowerCase().includes(q) ?? false) ||
					formatMetadataSummary(entry.metadata).toLowerCase().includes(q)
				);
			}),
		[rawRows, filterText],
	);

	type AuditRow = (typeof rows)[number];
	const [selectedEvent, setSelectedEvent] = useState<AuditRow | null>(null);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const dialogTitleId = useId();

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (selectedEvent && !dialog.open) {
			dialog.showModal();
		} else if (!selectedEvent && dialog.open) {
			dialog.close();
		}
	}, [selectedEvent]);

	const columns = useMemo<TableColumn<AuditRow>[]>(
		() => [
			{
				key: "createdAt",
				header: "Time",
				sortable: true,
				width: "134px",
				sortValue: (row) => new Date(row.createdAt).getTime(),
				cell: (row) => (
					<span className="text-muted-foreground block truncate text-xs tabular-nums">
						{new Date(row.createdAt).toLocaleString(undefined, {
							month: "short",
							day: "numeric",
							hour: "numeric",
							minute: "2-digit",
						})}
					</span>
				),
			},
			{
				key: "actorName",
				header: "Actor",
				sortable: true,
				width: "172px",
				sortValue: (row) => row.actorName ?? "System",
				cell: (row) => (
					<div className="min-w-0 py-1">
						<div className="truncate text-xs font-semibold">
							{row.actorName ?? "System"}
						</div>
						{row.actorEmail && (
							<div className="text-muted-foreground truncate text-xs">
								{row.actorEmail}
							</div>
						)}
					</div>
				),
			},
			{
				key: "scope",
				header: "Scope",
				sortable: true,
				width: "118px",
				cell: (row) => (
					<div className="flex flex-wrap gap-1">
						<StatusBadge tone="neutral" label={row.scope} showIcon={false} />
						{row.supportSessionId && (
							<StatusBadge tone="support" label="support" showIcon={false} />
						)}
					</div>
				),
			},
			{
				key: "action",
				header: "Action",
				sortable: true,
				width: "186px",
				cell: (row) => (
					<div className="min-w-0">
						<div className="truncate text-xs font-semibold capitalize">
							{formatActionLabel(row.action)}
						</div>
						<div className="text-muted-foreground truncate font-mono text-[11px]">
							{row.action}
						</div>
					</div>
				),
			},
			{
				key: "targetType",
				header: "Target",
				sortable: true,
				width: "105px",
				cell: (row) => (
					<div className="min-w-0 text-xs">
						<div className="truncate capitalize">{row.targetType}</div>
						{row.targetId && (
							<Tooltip content={`Copy ID: ${row.targetId}`} side="top" arrow>
								<button
									type="button"
									aria-label={`Copy target ID ${row.targetId}`}
									onClick={() => {
										navigator.clipboard?.writeText(row.targetId ?? "");
										toast.success("Target ID copied");
									}}
									className="text-muted-foreground hover:text-foreground focus-visible:ring-ring block max-w-full cursor-pointer truncate rounded-sm text-left font-mono text-[11px] transition-colors outline-none focus-visible:ring-2"
								>
									{row.targetId}
								</button>
							</Tooltip>
						)}
					</div>
				),
			},
			{
				key: "metadata",
				header: "Details",
				width: "205px",
				cell: (row) => {
					const summary = formatMetadataSummary(row.metadata);
					return (
						<div className="flex min-w-0 items-center justify-between gap-2">
							<span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
								{summary || "No metadata"}
							</span>
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() => setSelectedEvent(row)}
								className="shrink-0 cursor-pointer"
							>
								<Eye className="size-3" />
								View
							</Button>
						</div>
					);
				},
			},
		],
		[],
	);

	const selectedJson = selectedEvent?.metadata
		? JSON.stringify(selectedEvent.metadata, null, 2)
		: null;

	return (
		<>
			<Card size="sm" className="min-w-0">
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<CardTitle className="text-base">Audit Activity</CardTitle>
						<div className="flex flex-wrap items-center gap-2.5">
							{canReadOrgAudit && canReadPlatformAudit && (
								<Tabs
									value={viewScope}
									onValueChange={setViewScope}
									variant="segment"
								>
									<TabsList aria-label="Audit log scope">
										<TabsTrigger value="organization">Organization</TabsTrigger>
										<TabsTrigger value="platform">Platform</TabsTrigger>
									</TabsList>
								</Tabs>
							)}
							<Input
								aria-label="Filter audit logs"
								leftIcon={<Search />}
								placeholder="Filter action, actor, or detail…"
								value={filterText}
								onChange={setFilterText}
								classNames={{
									root: "w-60",
									field: "h-10 bg-card",
									input: "text-sm",
								}}
							/>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					{activeQuery.isLoading ? (
						<TableSkeleton rows={5} />
					) : activeQuery.isError ? (
						<PanelErrorState
							title="Unable to load audit activity"
							description="Could not fetch audit records for this scope."
							retrying={activeQuery.isFetching}
							onRetry={() => activeQuery.refetch()}
						/>
					) : rows.length === 0 ? (
						<PanelEmptyState
							icon={Search}
							title={
								filterText.trim()
									? "No matching audit events"
									: "No audit events recorded"
							}
							description={
								filterText.trim()
									? `No entries matched "${filterText.trim()}".`
									: "Security, membership, and role changes will appear here."
							}
							actionLabel={filterText.trim() ? "Clear filter" : undefined}
							onAction={filterText.trim() ? () => setFilterText("") : undefined}
						/>
					) : (
						<Table
							data={rows}
							columns={columns}
							getRowId={(r) => r.id}
							rowHeight={60}
							height={Math.min(480, Math.max(190, rows.length * 60 + 64))}
							emptyState="No matching audit entries."
							className="rounded-xl"
						/>
					)}
				</CardContent>
			</Card>

			<dialog
				ref={dialogRef}
				aria-labelledby={dialogTitleId}
				onCancel={(e) => {
					e.preventDefault();
					setSelectedEvent(null);
				}}
				onClose={() => {
					if (selectedEvent) setSelectedEvent(null);
				}}
				className="border-border bg-card text-card-foreground rounded-card shadow-float m-auto w-[min(560px,calc(100vw-2rem))] border p-6 backdrop:bg-black/50"
			>
				{selectedEvent ? (
					<div className="space-y-4">
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<h2
									id={dialogTitleId}
									className="font-heading text-lg font-extrabold capitalize"
								>
									{formatActionLabel(selectedEvent.action)}
								</h2>
								<p className="text-muted-foreground font-mono text-xs">
									{selectedEvent.action}
								</p>
							</div>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								onClick={() => setSelectedEvent(null)}
								aria-label="Close audit detail"
								className="cursor-pointer"
							>
								<X className="size-4" />
							</Button>
						</div>

						<dl className="border-border bg-background/60 grid gap-3 rounded-xl border p-3.5 text-xs sm:grid-cols-2">
							<div>
								<dt className="text-muted-foreground font-medium">Timestamp</dt>
								<dd className="mt-0.5 tabular-nums">
									{new Date(selectedEvent.createdAt).toLocaleString()}
								</dd>
							</div>
							<div>
								<dt className="text-muted-foreground font-medium">Scope</dt>
								<dd className="mt-0.5 capitalize">{selectedEvent.scope}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground font-medium">Actor</dt>
								<dd className="mt-0.5">
									<div className="font-medium">
										{selectedEvent.actorName ?? "System"}
									</div>
									{selectedEvent.actorEmail && (
										<div className="text-muted-foreground">
											{selectedEvent.actorEmail}
										</div>
									)}
								</dd>
							</div>
							<div>
								<dt className="text-muted-foreground font-medium">Target</dt>
								<dd className="mt-0.5">
									<div className="capitalize">{selectedEvent.targetType}</div>
									{selectedEvent.targetId && (
										<button
											type="button"
											onClick={() => {
												navigator.clipboard?.writeText(
													selectedEvent.targetId ?? "",
												);
												toast.success("Target ID copied");
											}}
											className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1 font-mono text-[11px]"
										>
											{selectedEvent.targetId}
											<Copy className="size-3" />
										</button>
									)}
								</dd>
							</div>
							{selectedEvent.ipAddress && (
								<div className="sm:col-span-2">
									<dt className="text-muted-foreground font-medium">
										IP Address
									</dt>
									<dd className="mt-0.5 font-mono">
										{selectedEvent.ipAddress}
									</dd>
								</div>
							)}
						</dl>

						{selectedJson ? (
							<div className="space-y-1.5">
								<div className="flex items-center justify-between">
									<span className="text-foreground text-xs font-semibold">
										Metadata
									</span>
									<Button
										type="button"
										variant="ghost"
										size="xs"
										onClick={() => {
											navigator.clipboard?.writeText(selectedJson);
											toast.success("Metadata JSON copied");
										}}
										className="cursor-pointer gap-1"
									>
										<Copy className="size-3" />
										Copy JSON
									</Button>
								</div>
								<pre className="border-border bg-background/80 max-h-52 overflow-auto rounded-xl border p-3 font-mono text-xs leading-relaxed">
									{selectedJson}
								</pre>
							</div>
						) : null}
					</div>
				) : null}
			</dialog>
		</>
	);
}
