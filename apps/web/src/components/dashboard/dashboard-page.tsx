import { LayoutDashboard } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";
import { WorkspaceNotices } from "@/components/workspace/workspace-notices";

export function DashboardPage() {
	return (
		<FinancePlaceholderPage
			title="Dashboard"
			description="A snapshot of your balances, spending and what's coming up."
			emptyIcon={LayoutDashboard}
			emptyTitle="Nothing to show yet"
			emptyDescription="Once you add transactions, your balances and recent activity will appear here."
		>
			<WorkspaceNotices />
		</FinancePlaceholderPage>
	);
}
