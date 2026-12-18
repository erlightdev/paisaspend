import { createFileRoute } from "@tanstack/react-router";

import { SubscriptionsPage } from "@/components/subscriptions/subscriptions-page";

export const Route = createFileRoute("/_auth/app/user/subscriptions")({
	head: () => ({ meta: [{ title: "Subscriptions · PaisaSpend" }] }),
	component: SubscriptionsPage,
});
