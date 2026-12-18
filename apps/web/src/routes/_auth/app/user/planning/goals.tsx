import { createFileRoute } from "@tanstack/react-router";

import { GoalsPage } from "@/components/planning/goals-page";

export const Route = createFileRoute("/_auth/app/user/planning/goals")({
	head: () => ({ meta: [{ title: "Goals · PaisaSpend" }] }),
	component: GoalsPage,
});
