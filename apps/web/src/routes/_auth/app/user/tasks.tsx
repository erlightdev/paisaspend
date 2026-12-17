import { createFileRoute } from "@tanstack/react-router";

import { TasksPage } from "@/components/tasks/tasks-page";

export const Route = createFileRoute("/_auth/app/user/tasks")({
	head: () => ({ meta: [{ title: "Tasks · PaisaSpend" }] }),
	component: TasksPage,
});
