import { createFileRoute } from "@tanstack/react-router";

import { BudgetLimitsPage } from "@/components/planning/budget-limits-page";

export const Route = createFileRoute("/_auth/app/user/planning/budget-limits")({
	head: () => ({ meta: [{ title: "Budget Limits · PaisaSpend" }] }),
	component: BudgetLimitsPage,
});
