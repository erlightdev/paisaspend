import { createFileRoute } from "@tanstack/react-router";

import { TwoFactorPage } from "@/components/account/two-factor-page";

export const Route = createFileRoute("/_auth/app/settings/two-factor")({
	head: () => ({
		meta: [{ title: "Two-factor · Settings · PaisaSpend" }],
	}),
	component: TwoFactorPage,
});
