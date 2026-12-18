import { createFileRoute } from "@tanstack/react-router";

import { CategoriesPage } from "@/components/settings/categories-page";

export const Route = createFileRoute("/_auth/app/settings/categories")({
	head: () => ({ meta: [{ title: "Categories · Settings · PaisaSpend" }] }),
	component: CategoriesPage,
});
