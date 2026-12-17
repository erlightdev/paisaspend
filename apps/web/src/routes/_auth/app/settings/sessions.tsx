import { createFileRoute } from "@tanstack/react-router";

import { SessionsPage } from "@/components/account/sessions-page";

export const Route = createFileRoute("/_auth/app/settings/sessions")({
	head: () => ({ meta: [{ title: "Sessions · Settings · PaisaSpend" }] }),
	component: SessionsPage,
});
