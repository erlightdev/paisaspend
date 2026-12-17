import { createFileRoute } from "@tanstack/react-router";

import { GoalsPage } from "@/components/accounts/goals-page";

export const Route = createFileRoute("/_auth/app/user/accounts/goals")({
	head: () => ({ meta: [{ title: "Goals · PaisaSpend" }] }),
	component: GoalsPage,
});
