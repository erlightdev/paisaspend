import { Target } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function GoalsPage() {
	return (
		<FinancePlaceholderPage
			title="Goals"
			description="What you're saving toward, and your progress."
			emptyIcon={Target}
			emptyTitle="No goals yet"
			emptyDescription="Set a goal to start tracking progress toward it."
		/>
	);
}
