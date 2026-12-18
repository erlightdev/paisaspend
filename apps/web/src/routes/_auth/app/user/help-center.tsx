import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address. Help & Support now lives inside Settings. */
export const Route = createFileRoute("/_auth/app/user/help-center")({
	beforeLoad: () => {
		throw redirect({ to: "/app/settings/help", replace: true });
	},
});
