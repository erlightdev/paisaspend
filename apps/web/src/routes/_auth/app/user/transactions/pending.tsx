import { createFileRoute } from "@tanstack/react-router";

import { PendingPage } from "@/components/transactions/pending-page";

export const Route = createFileRoute("/_auth/app/user/transactions/pending")({
	head: () => ({ meta: [{ title: "Pending · PaisaSpend" }] }),
	component: PendingPage,
});
