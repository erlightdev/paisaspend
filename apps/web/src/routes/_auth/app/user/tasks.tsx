import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Tasks was removed for now. */
export const Route = createFileRoute("/_auth/app/user/tasks")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/dashboard", replace: true });
	},
});
