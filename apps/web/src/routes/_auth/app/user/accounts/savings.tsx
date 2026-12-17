import { createFileRoute } from "@tanstack/react-router";

import { SavingsPage } from "@/components/accounts/savings-page";

export const Route = createFileRoute("/_auth/app/user/accounts/savings")({
	head: () => ({ meta: [{ title: "Savings · PaisaSpend" }] }),
	component: SavingsPage,
});
