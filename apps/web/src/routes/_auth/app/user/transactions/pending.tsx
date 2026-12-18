import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Pending was removed; it shows all transactions instead. */
export const Route = createFileRoute("/_auth/app/user/transactions/pending")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/transactions", replace: true });
	},
});
