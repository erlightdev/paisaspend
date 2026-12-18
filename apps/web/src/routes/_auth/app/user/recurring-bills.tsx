import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. The page is now Subscriptions. */
export const Route = createFileRoute("/_auth/app/user/recurring-bills")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/subscriptions", replace: true });
	},
});
