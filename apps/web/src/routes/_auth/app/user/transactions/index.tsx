import { createFileRoute } from "@tanstack/react-router";

import { AllTransactionsPage } from "@/components/transactions/all-transactions-page";

export const Route = createFileRoute("/_auth/app/user/transactions/")({
	head: () => ({ meta: [{ title: "All transactions · PaisaSpend" }] }),
	component: AllTransactionsPage,
});
