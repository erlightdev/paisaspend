import { createFileRoute } from "@tanstack/react-router";

import { NotFoundPage } from "@/components/not-found/not-found-page";

/** Any unknown /app/* path: a compact 404 inside the app shell. */
export const Route = createFileRoute("/_auth/app/$")({
	head: () => ({ meta: [{ title: "Page not found · PaisaSpend" }] }),
	component: () => <NotFoundPage inApp />,
});
