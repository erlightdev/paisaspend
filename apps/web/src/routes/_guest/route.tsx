import {
	createFileRoute,
	Outlet,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

/**
 * Pathless layout for signed-out pages (log in, sign up). The root layout
 * hides the site header for these routes. Signed-in visitors go to the dashboard.
 */
export const Route = createFileRoute("/_guest")({
	// Client navigations: redirect before the page renders, so no flash.
	// On the server there is no session cookie to read, so skip there.
	beforeLoad: async () => {
		if (typeof window === "undefined") return;
		const { data } = await authClient.getSession();
		if (data) throw redirect({ to: "/app/user/dashboard", replace: true });
	},
	component: GuestLayout,
});

function GuestLayout() {
	const navigate = useNavigate();
	const { data: session } = authClient.useSession();

	// First hard load is server-rendered (beforeLoad skipped), so catch it here.
	useEffect(() => {
		if (session) navigate({ to: "/app/user/dashboard", replace: true });
	}, [session, navigate]);

	return <Outlet />;
}
