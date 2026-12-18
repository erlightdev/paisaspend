import { createFileRoute } from "@tanstack/react-router";

import { LoansPage } from "@/components/loans/loans-page";

export const Route = createFileRoute("/_auth/app/user/loans")({
	head: () => ({ meta: [{ title: "Loans · PaisaSpend" }] }),
	component: LoansPage,
});
