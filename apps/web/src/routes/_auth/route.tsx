import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";
import { takePendingJoin } from "@/lib/pending-join";

export const Route = createFileRoute("/_auth")({
	ssr: false,
	component: AuthLayout,
	beforeLoad: async ({ context }) => {
		context.appStore.actions.hydrate();
		const session = await authClient.getSession();
		if (!session.data) {
			throw redirect({
				to: "/login",
			});
		}
		// Signed in after opening an invite link: finish joining first.
		const pendingJoin = takePendingJoin();
		if (pendingJoin) {
			throw redirect({ to: "/join/$token", params: { token: pendingJoin } });
		}
		return { session: session.data };
	},
});

function AuthLayout() {
	return <Outlet />;
}
