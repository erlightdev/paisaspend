import { createFileRoute } from "@tanstack/react-router";

import { LoansPage } from "@/components/transactions/loans-page";

export const Route = createFileRoute("/_auth/app/user/transactions/loans")({
	head: () => ({ meta: [{ title: "Loans · PaisaSpend" }] }),
	component: LoansPage,
});
