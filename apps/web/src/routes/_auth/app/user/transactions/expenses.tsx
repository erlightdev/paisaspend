import { createFileRoute } from "@tanstack/react-router";

import { ExpensesPage } from "@/components/transactions/expenses-page";

export const Route = createFileRoute("/_auth/app/user/transactions/expenses")({
	head: () => ({ meta: [{ title: "Expenses · PaisaSpend" }] }),
	component: ExpensesPage,
});
