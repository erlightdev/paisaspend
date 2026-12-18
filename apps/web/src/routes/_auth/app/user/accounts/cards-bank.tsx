import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Cards and Banks are separate tabs now. */
export const Route = createFileRoute("/_auth/app/user/accounts/cards-bank")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/accounts/cards", replace: true });
	},
});
