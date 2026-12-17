import { createFileRoute } from "@tanstack/react-router";

import { IncomePage } from "@/components/transactions/income-page";

export const Route = createFileRoute("/_auth/app/user/transactions/income")({
	head: () => ({ meta: [{ title: "Income · PaisaSpend" }] }),
	component: IncomePage,
});
