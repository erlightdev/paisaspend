import { createFileRoute } from "@tanstack/react-router";

import { HelpCenterPage } from "@/components/help-center/help-center-page";

export const Route = createFileRoute("/_auth/app/settings/help")({
	head: () => ({ meta: [{ title: "Help & Support · Settings · PaisaSpend" }] }),
	component: HelpCenterPage,
});
