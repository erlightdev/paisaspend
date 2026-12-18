import { Flag } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function GoalsPage() {
	return (
		<FinancePlaceholderPage
			title="Goals"
			description="What you're saving for, like a holiday or an emergency fund, and how close you are."
			emptyIcon={Flag}
			emptyTitle="No goals yet"
			emptyDescription="Set a goal with a target amount to track your progress."
		/>
	);
}
