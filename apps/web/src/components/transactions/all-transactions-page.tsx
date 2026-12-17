import { ArrowLeftRight } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function AllTransactionsPage() {
	return (
		<FinancePlaceholderPage
			title="All transactions"
			description="Every income, expense and pending payment in one place."
			emptyIcon={ArrowLeftRight}
			emptyTitle="No transactions yet"
			emptyDescription="Transactions you add or import will be listed here."
		/>
	);
}
