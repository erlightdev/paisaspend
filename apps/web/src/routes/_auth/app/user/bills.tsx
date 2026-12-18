import { createFileRoute } from "@tanstack/react-router";

import { BillsPage } from "@/components/bills/bills-page";

export const Route = createFileRoute("/_auth/app/user/bills")({
	head: () => ({ meta: [{ title: "Bills · PaisaSpend" }] }),
	component: BillsPage,
});
