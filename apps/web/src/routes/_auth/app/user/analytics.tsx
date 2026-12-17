import { createFileRoute } from "@tanstack/react-router";

import { AnalyticsPage } from "@/components/analytics/analytics-page";

export const Route = createFileRoute("/_auth/app/user/analytics")({
	head: () => ({ meta: [{ title: "Analytics · PaisaSpend" }] }),
	component: AnalyticsPage,
});
