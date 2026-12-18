import { createFileRoute } from "@tanstack/react-router";

import { CardsPage } from "@/components/accounts/cards-page";

export const Route = createFileRoute("/_auth/app/user/accounts/cards")({
	head: () => ({ meta: [{ title: "Cards · PaisaSpend" }] }),
	component: CardsPage,
});
