import { CalendarClock } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function SubscriptionsPage() {
	return (
		<FinancePlaceholderPage
			title="Subscriptions"
			description="Streaming, AI tools, apps and other payments that renew on their own."
			emptyIcon={CalendarClock}
			emptyTitle="No subscriptions yet"
			emptyDescription="Add Netflix, ChatGPT or anything that charges you on repeat."
		/>
	);
}
