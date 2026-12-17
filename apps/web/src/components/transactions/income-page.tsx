import { Inbox } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function IncomePage() {
	return (
		<FinancePlaceholderPage
			title="Income"
			description="Money coming in: salary, transfers and refunds."
			emptyIcon={Inbox}
			emptyTitle="No income recorded"
			emptyDescription="Income transactions will show up here once you add them."
		/>
	);
}
