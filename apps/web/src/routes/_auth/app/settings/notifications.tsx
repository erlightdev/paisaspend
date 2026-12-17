import { createFileRoute } from "@tanstack/react-router";

import { NotificationsPage } from "@/components/settings/notifications-page";

export const Route = createFileRoute("/_auth/app/settings/notifications")({
	head: () => ({ meta: [{ title: "Notifications · Settings · PaisaSpend" }] }),
	component: NotificationsPage,
});
