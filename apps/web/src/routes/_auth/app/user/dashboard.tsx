import { createFileRoute } from "@tanstack/react-router";

import { DashboardPage } from "@/components/dashboard/dashboard-page";

export const Route = createFileRoute("/_auth/app/user/dashboard")({
	head: () => ({ meta: [{ title: "Dashboard · PaisaSpend" }] }),
	component: DashboardPage,
});
