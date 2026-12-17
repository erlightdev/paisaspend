import { Gauge } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function BudgetLimitsPage() {
	return (
		<FinancePlaceholderPage
			title="Budget Limits"
			description="Spending limits you've set by category."
			emptyIcon={Gauge}
			emptyTitle="No budget limits set"
			emptyDescription="Set a limit on a category to track spending against it."
		/>
	);
}
