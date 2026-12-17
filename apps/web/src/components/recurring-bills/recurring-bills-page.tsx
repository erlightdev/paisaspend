import { CalendarClock } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function RecurringBillsPage() {
	return (
		<FinancePlaceholderPage
			title="Recurring bills"
			description="Subscriptions and bills that repeat on a schedule."
			emptyIcon={CalendarClock}
			emptyTitle="No recurring bills"
			emptyDescription="Add a bill or subscription to see what's due and when."
		/>
	);
}
