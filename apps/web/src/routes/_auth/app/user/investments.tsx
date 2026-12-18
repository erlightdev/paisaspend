import { createFileRoute } from "@tanstack/react-router";

import { InvestmentsPage } from "@/components/accounts/investments-page";

export const Route = createFileRoute("/_auth/app/user/accounts/investments")({
	head: () => ({ meta: [{ title: "Investments · PaisaSpend" }] }),
	component: InvestmentsPage,
});
