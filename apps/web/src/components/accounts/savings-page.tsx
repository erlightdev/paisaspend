import { PiggyBank } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function SavingsPage() {
	return (
		<FinancePlaceholderPage
			title="Savings"
			description="Savings accounts and how much you've put aside."
			emptyIcon={PiggyBank}
			emptyTitle="No savings accounts yet"
			emptyDescription="Savings accounts you add will show their balance here."
		/>
	);
}
