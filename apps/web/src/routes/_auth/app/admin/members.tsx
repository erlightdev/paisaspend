import { createFileRoute } from "@tanstack/react-router";
import z from "zod";

import { AdminMembersPanel } from "@/components/rbac/admin-members-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/members")({
	validateSearch: z.object({
		tab: z.enum(["members", "invitations"]).optional(),
	}),
	head: () => ({ meta: [{ title: "Members · Admin · PaisaSpend" }] }),
	component: AdminMembersRoute,
});

function AdminMembersRoute() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { rbac, activeOrg, orgPerms, isReadOnlySupport, hasOrgPerm } =
		useAdminRbac();

	if (!rbac || !activeOrg || !hasOrgPerm("organization.members.read")) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing organization member read permission.
			</p>
		);
	}

	return (
		<AdminMembersPanel
			organizationId={activeOrg.id}
			permissions={orgPerms}
			currentUserId={rbac.user.id}
			isOrganizationOwner={activeOrg.isOrganizationOwner}
			isReadOnlySupport={isReadOnlySupport}
			rbacContext={rbac}
			searchTab={search.tab}
			onTabChange={(tab) => navigate({ search: { tab }, replace: true })}
		/>
	);
}
