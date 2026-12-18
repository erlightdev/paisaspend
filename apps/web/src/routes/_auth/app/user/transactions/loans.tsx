import { createFileRoute, redirect } from "@tanstack/react-router";

/** Loans sits under Transactions in the sidebar but lives at /app/user/loans. */
export const Route = createFileRoute("/_auth/app/user/transactions/loans")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/loans", replace: true });
	},
});
