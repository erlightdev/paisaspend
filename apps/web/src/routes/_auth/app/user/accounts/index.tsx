import { createFileRoute, redirect } from "@tanstack/react-router";

/** /app/user/accounts opens the first tab. */
export const Route = createFileRoute("/_auth/app/user/accounts/")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/accounts/cards", replace: true });
	},
});
