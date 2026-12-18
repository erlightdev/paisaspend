import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. The page is now Bills. */
export const Route = createFileRoute("/_auth/app/user/recurring-bills")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/bills", replace: true });
	},
});
