import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Goals now lives at /app/user/planning/goals. */
export const Route = createFileRoute("/_auth/app/user/planning/savings-goals")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/planning/goals", replace: true });
	},
});
