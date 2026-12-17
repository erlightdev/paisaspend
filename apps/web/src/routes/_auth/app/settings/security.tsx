import { createFileRoute } from "@tanstack/react-router";
import { useCallback } from "react";
import z from "zod";

import { AccountSecurityPage } from "@/components/account/account-security-page";

export const Route = createFileRoute("/_auth/app/settings/security")({
	validateSearch: z.object({ error: z.string().optional() }),
	head: () => ({ meta: [{ title: "Security · Settings · PaisaSpend" }] }),
	component: SecurityRoute,
});

function SecurityRoute() {
	const { error } = Route.useSearch();
	const navigate = Route.useNavigate();
	const clearError = useCallback(
		() => navigate({ search: {}, replace: true }),
		[navigate],
	);
	return <AccountSecurityPage error={error} onErrorShown={clearError} />;
}
