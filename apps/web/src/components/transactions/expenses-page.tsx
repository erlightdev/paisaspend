import { ReceiptText } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function ExpensesPage() {
	return (
		<FinancePlaceholderPage
			title="Expenses"
			description="Money going out, grouped by what you spent it on."
			emptyIcon={ReceiptText}
			emptyTitle="No expenses recorded"
			emptyDescription="Expense transactions will show up here once you add them."
		/>
	);
}
