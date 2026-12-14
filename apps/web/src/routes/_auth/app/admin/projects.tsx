import { createFileRoute } from "@tanstack/react-router";
import z from "zod";

import { AdminProjectsPanel } from "@/components/rbac/admin-projects-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/projects")({
	validateSearch: z.object({
		projectId: z.string().optional(),
	}),
	head: () => ({ meta: [{ title: "Projects · Admin · PaisaSpend" }] }),
	component: AdminProjectsRoute,
});

function AdminProjectsRoute() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { activeOrg, orgPerms, isReadOnlySupport, hasAnyOrgPerm } =
		useAdminRbac();

	if (
		!activeOrg ||
		!hasAnyOrgPerm([
			"projects.create",
			"projects.read",
			"projects.update",
			"projects.delete",
			"projects.members.manage",
		])
	) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing project permissions.
			</p>
		);
	}

	return (
		<AdminProjectsPanel
			organizationId={activeOrg.id}
			orgPermissions={orgPerms}
			isReadOnlySupport={isReadOnlySupport}
			searchProjectId={search.projectId}
			onProjectChange={(projectId) =>
				navigate({
					search: projectId ? { projectId } : {},
					replace: true,
				})
			}
		/>
	);
}
