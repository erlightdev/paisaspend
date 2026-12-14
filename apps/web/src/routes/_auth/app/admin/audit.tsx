import { createFileRoute } from "@tanstack/react-router";
import z from "zod";

import { AdminAuditPanel } from "@/components/rbac/admin-audit-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/audit")({
	validateSearch: z.object({
		scope: z.enum(["organization", "platform"]).optional(),
		q: z.string().optional(),
	}),
	head: () => ({ meta: [{ title: "Audit Logs · Admin · PaisaSpend" }] }),
	component: AdminAuditRoute,
});

function AdminAuditRoute() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { activeOrg, orgPerms, platPerms, hasOrgPerm, hasPlatPerm } =
		useAdminRbac();

	if (
		!(activeOrg && hasOrgPerm("audit.read")) &&
		!hasPlatPerm("platform.audit.read")
	) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing audit log read permission.
			</p>
		);
	}

	return (
		<AdminAuditPanel
			organizationId={activeOrg?.id ?? null}
			orgPermissions={orgPerms}
			platformPermissions={platPerms}
			searchScope={search.scope}
			searchQuery={search.q}
			onSearchChange={(next) =>
				navigate({
					search: (prev) => ({ ...prev, ...next }),
					replace: true,
				})
			}
		/>
	);
}
