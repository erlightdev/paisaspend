import { createFileRoute } from "@tanstack/react-router";

import { AccountsLayout } from "@/components/accounts/accounts-layout";

export const Route = createFileRoute("/_auth/app/user/accounts")({
	component: AccountsLayout,
});
