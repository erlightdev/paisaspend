import { createFileRoute, redirect } from "@tanstack/react-router";

// The old workspace screen now lives on the dashboard (membership notices)
// and in Admin (projects, permissions); keep the URL working.
export const Route = createFileRoute("/_auth/app/user/")({
	beforeLoad: () => {
		throw redirect({ to: "/app/user/dashboard", replace: true });
	},
});
