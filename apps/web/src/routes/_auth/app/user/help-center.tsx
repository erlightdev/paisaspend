import { createFileRoute } from "@tanstack/react-router";

import { HelpCenterPage } from "@/components/help-center/help-center-page";

export const Route = createFileRoute("/_auth/app/user/help-center")({
	head: () => ({ meta: [{ title: "Help Center · PaisaSpend" }] }),
	component: HelpCenterPage,
});
