import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import { RouteError } from "./components/error/route-error";
import Loader from "./components/loader";
import { NotFoundPage } from "./components/not-found/not-found-page";
import { routeTree } from "./routeTree.gen";
import { createAppStore, getClientAppStore } from "./stores/app-store";
import { createQueryClient, orpc } from "./utils/orpc";

export const getRouter = () => {
	const queryClient = createQueryClient();
	const appStore =
		typeof window === "undefined" ? createAppStore() : getClientAppStore();

	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
		// Start loading a page when its link is hovered or focused.
		defaultPreload: "intent",
		// Cross-fade between pages with the View Transition API (where supported).
		defaultViewTransition: true,
		defaultPreloadStaleTime: 0,
		context: { orpc, queryClient, appStore },
		defaultPendingComponent: () => <Loader />,
		defaultNotFoundComponent: () => <NotFoundPage />,
		defaultErrorComponent: RouteError,
	});

	setupRouterSsrQueryIntegration({
		router,
		queryClient,
	});

	return router;
};

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
