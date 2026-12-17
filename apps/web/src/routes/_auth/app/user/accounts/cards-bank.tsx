import { createFileRoute } from "@tanstack/react-router";

import { CardsBankPage } from "@/components/accounts/cards-bank-page";

export const Route = createFileRoute("/_auth/app/user/accounts/cards-bank")({
	head: () => ({ meta: [{ title: "Cards & Bank · PaisaSpend" }] }),
	component: CardsBankPage,
});
