import { Clock } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function PendingPage() {
	return (
		<FinancePlaceholderPage
			title="Pending"
			description="Transactions that haven't cleared yet."
			emptyIcon={Clock}
			emptyTitle="Nothing pending"
			emptyDescription="Payments waiting to clear will show up here."
		/>
	);
}
