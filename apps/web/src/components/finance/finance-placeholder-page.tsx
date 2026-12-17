import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { PanelEmptyState } from "@/components/rbac/panel-state";

/**
 * Shared scaffold for finance pages that have no data yet: a page heading
 * and an empty state. Swap the empty state for real content once the
 * backing queries exist.
 */
export function FinancePlaceholderPage({
	title,
	description,
	emptyIcon,
	emptyTitle,
	emptyDescription,
	children,
}: {
	title: string;
	description: string;
	emptyIcon: LucideIcon;
	emptyTitle: string;
	emptyDescription: string;
	children?: ReactNode;
}) {
	return (
		<div className="grid gap-6">
			<header className="grid gap-1">
				<h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
					{title}
				</h1>
				<p className="text-muted-foreground text-pretty">{description}</p>
			</header>
			{children}
			<PanelEmptyState
				icon={emptyIcon}
				title={emptyTitle}
				description={emptyDescription}
			/>
		</div>
	);
}
