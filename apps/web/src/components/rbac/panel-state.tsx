import { Button } from "@paisaspend/ui/components/button";
import { Card, CardContent } from "@paisaspend/ui/components/card";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { AlertCircle, type LucideIcon, RefreshCw } from "lucide-react";

export function PanelErrorState({
	title = "Unable to load data",
	description = "Something went wrong while fetching this section.",
	onRetry,
	retrying = false,
}: {
	title?: string;
	description?: string;
	onRetry?: () => void;
	retrying?: boolean;
}) {
	return (
		<Card size="sm" role="alert">
			<CardContent className="flex flex-col items-center gap-3 py-8 text-center">
				<div className="bg-destructive/10 text-destructive grid size-10 shrink-0 place-items-center rounded-full">
					<AlertCircle className="size-5" aria-hidden="true" />
				</div>
				<div className="max-w-md space-y-1">
					<h2 className="font-heading text-base font-bold text-balance">
						{title}
					</h2>
					<p className="text-muted-foreground text-sm text-pretty">
						{description}
					</p>
				</div>
				{onRetry && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="rounded-full"
						disabled={retrying}
						onClick={onRetry}
					>
						<RefreshCw
							className={retrying ? "size-3.5 animate-spin" : "size-3.5"}
							aria-hidden="true"
						/>
						{retrying ? "Retrying…" : "Try again"}
					</Button>
				)}
			</CardContent>
		</Card>
	);
}

export function PanelEmptyState({
	icon: Icon,
	title,
	description,
	actionLabel,
	onAction,
}: {
	icon: LucideIcon;
	title: string;
	description: string;
	actionLabel?: string;
	onAction?: () => void;
}) {
	return (
		<Card size="sm">
			<CardContent className="flex flex-col items-center gap-3 py-10 text-center">
				<div className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-full">
					<Icon className="size-5" aria-hidden="true" />
				</div>
				<div className="max-w-md space-y-1">
					<h2 className="font-heading text-base font-bold text-balance">
						{title}
					</h2>
					<p className="text-muted-foreground text-sm text-pretty">
						{description}
					</p>
				</div>
				{actionLabel && onAction && (
					<Button
						type="button"
						size="sm"
						className="rounded-full"
						onClick={onAction}
					>
						{actionLabel}
					</Button>
				)}
			</CardContent>
		</Card>
	);
}

export function TableSkeleton({
	rows = 4,
	withFormCard = false,
	embedded = false,
}: {
	rows?: number;
	withFormCard?: boolean;
	embedded?: boolean;
}) {
	const tableBody = (
		<div className="border-border rounded-xl border">
			<div className="bg-muted/40 border-border flex items-center justify-between border-b px-4 py-3">
				<Skeleton className="h-3.5 w-24 rounded" />
				<Skeleton className="h-3.5 w-20 rounded" />
				<Skeleton className="h-3.5 w-16 rounded" />
			</div>
			{Array.from({ length: rows }, (_, i) => `table-skeleton-row-${i}`).map(
				(rowKey) => (
					<div
						key={rowKey}
						className="border-border flex items-center justify-between gap-4 border-b px-4 py-3 last:border-b-0"
					>
						<div className="min-w-0 flex-1 space-y-1.5">
							<Skeleton className="h-4 w-36 rounded" />
							<Skeleton className="h-3 w-48 rounded" />
						</div>
						<Skeleton className="h-6 w-20 rounded-full" />
						<Skeleton className="h-7 w-16 rounded-full" />
					</div>
				),
			)}
		</div>
	);

	if (embedded) {
		return (
			<div role="status" aria-busy="true">
				{tableBody}
			</div>
		);
	}

	return (
		<div className="grid gap-5" role="status" aria-busy="true">
			{withFormCard && (
				<div className="border-border bg-card rounded-card grid gap-3 border p-4">
					<Skeleton className="h-5 w-36 rounded-md" />
					<div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_160px_auto]">
						<Skeleton className="h-10 w-full rounded-full" />
						<Skeleton className="h-10 w-full rounded-full" />
						<Skeleton className="h-10 w-28 rounded-full" />
					</div>
				</div>
			)}
			<div className="border-border bg-card rounded-card overflow-hidden border p-4">
				<div className="mb-4 flex items-center justify-between gap-3">
					<Skeleton className="h-5 w-40 rounded-md" />
					<Skeleton className="h-9 w-48 rounded-full" />
				</div>
				{tableBody}
			</div>
		</div>
	);
}

export function SplitPanelSkeleton() {
	return (
		<div
			className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)]"
			role="status"
			aria-busy="true"
		>
			<div className="border-border bg-card rounded-card space-y-2 border p-4">
				<Skeleton className="mb-3 h-4 w-28 rounded" />
				{["s1", "s2", "s3", "s4"].map((rowKey) => (
					<div
						key={rowKey}
						className="flex items-center justify-between gap-2 rounded-xl px-2 py-2"
					>
						<div className="space-y-1.5">
							<Skeleton className="h-4 w-28 rounded" />
							<Skeleton className="h-3 w-20 rounded" />
						</div>
						<Skeleton className="h-5 w-14 rounded-full" />
					</div>
				))}
			</div>
			<div className="border-border bg-card rounded-card space-y-4 border p-4">
				<div className="flex items-center justify-between gap-3">
					<div className="space-y-1.5">
						<Skeleton className="h-5 w-44 rounded" />
						<Skeleton className="h-3.5 w-64 rounded" />
					</div>
					<Skeleton className="h-8 w-24 rounded-full" />
				</div>
				<div className="border-border rounded-xl border p-4">
					<div className="space-y-3">
						{["m1", "m2", "m3", "m4"].map((rowKey) => (
							<div
								key={rowKey}
								className="flex items-center justify-between gap-4"
							>
								<Skeleton className="h-4 w-28 rounded" />
								<div className="flex gap-4">
									<Skeleton className="size-5 rounded-md" />
									<Skeleton className="size-5 rounded-md" />
									<Skeleton className="size-5 rounded-md" />
									<Skeleton className="size-5 rounded-md" />
								</div>
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
