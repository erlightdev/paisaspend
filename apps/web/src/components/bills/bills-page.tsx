import { CalendarClock } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function BillsPage() {
	return (
		<FinancePlaceholderPage
			title="Bills"
			description="Rent, utilities, parking, insurance and subscriptions like Netflix or ChatGPT: anything that repeats."
			emptyIcon={CalendarClock}
			emptyTitle="No bills yet"
			emptyDescription="Add rent, electricity or a subscription to see what's due and when."
		/>
	);
}
