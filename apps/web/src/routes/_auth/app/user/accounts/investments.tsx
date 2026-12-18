import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Investments is its own sidebar page now. */
export const Route = createFileRoute("/_auth/app/user/accounts/investments")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/investments", replace: true });
	},
});
