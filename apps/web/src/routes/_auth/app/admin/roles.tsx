import { createFileRoute } from "@tanstack/react-router";
import z from "zod";

import { AdminRolesPanel } from "@/components/rbac/admin-roles-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/roles")({
	validateSearch: z.object({
		scope: z.enum(["platform", "organization", "project"]).optional(),
		roleId: z.string().optional(),
	}),
	head: () => ({ meta: [{ title: "Roles · Admin · PaisaSpend" }] }),
	component: AdminRolesRoute,
});

function AdminRolesRoute() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const {
		rbac,
		activeOrg,
		orgPerms,
		platPerms,
		isReadOnlySupport,
		hasOrgPerm,
		hasPlatPerm,
	} = useAdminRbac();

	if (
		!rbac ||
		(!(activeOrg && hasOrgPerm("organization.roles.read")) &&
			!hasPlatPerm("platform.roles.read"))
	) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing role management read permission.
			</p>
		);
	}

	return (
		<AdminRolesPanel
			organizationId={activeOrg?.id ?? null}
			orgPermissions={orgPerms}
			platformPermissions={platPerms}
			isOrganizationOwner={Boolean(activeOrg?.isOrganizationOwner)}
			isPlatformOwner={rbac.platform.isPlatformOwner}
			isReadOnlySupport={isReadOnlySupport}
			catalog={rbac.permissionCatalog}
			searchScope={search.scope}
			searchRoleId={search.roleId}
			onSearchChange={(next) =>
				navigate({
					search: (prev) => ({ ...prev, ...next }),
					replace: true,
				})
			}
		/>
	);
}
