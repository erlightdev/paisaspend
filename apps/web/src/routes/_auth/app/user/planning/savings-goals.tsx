import { createFileRoute } from "@tanstack/react-router";

import { SavingsGoalsPage } from "@/components/planning/savings-goals-page";

export const Route = createFileRoute("/_auth/app/user/planning/savings-goals")({
	head: () => ({ meta: [{ title: "Savings Goals · PaisaSpend" }] }),
	component: SavingsGoalsPage,
});
