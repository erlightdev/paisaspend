import { createFileRoute } from "@tanstack/react-router";

import { RecurringBillsPage } from "@/components/recurring-bills/recurring-bills-page";

export const Route = createFileRoute("/_auth/app/user/recurring-bills")({
	head: () => ({ meta: [{ title: "Recurring bills · PaisaSpend" }] }),
	component: RecurringBillsPage,
});
