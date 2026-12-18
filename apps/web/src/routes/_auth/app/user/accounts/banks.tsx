import { createFileRoute } from "@tanstack/react-router";

import { BanksPage } from "@/components/accounts/banks-page";

export const Route = createFileRoute("/_auth/app/user/accounts/banks")({
	head: () => ({ meta: [{ title: "Banks · PaisaSpend" }] }),
	component: BanksPage,
});
