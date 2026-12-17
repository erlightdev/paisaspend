import { createFileRoute } from "@tanstack/react-router";

import { ProfilePage } from "@/components/settings/profile-page";

export const Route = createFileRoute("/_auth/app/settings/profile")({
	head: () => ({ meta: [{ title: "Profile · Settings · PaisaSpend" }] }),
	component: ProfilePage,
});
