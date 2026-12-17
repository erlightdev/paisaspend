import { Flag } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function SavingsGoalsPage() {
	return (
		<FinancePlaceholderPage
			title="Savings Goals"
			description="Targets you're saving toward and how close you are."
			emptyIcon={Flag}
			emptyTitle="No savings goals yet"
			emptyDescription="Create a savings goal to track your progress toward it."
		/>
	);
}
