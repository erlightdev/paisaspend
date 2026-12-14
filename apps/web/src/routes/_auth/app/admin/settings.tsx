import { createFileRoute } from "@tanstack/react-router";

import { AdminSettingsPanel } from "@/components/rbac/admin-settings-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/settings")({
	head: () => ({ meta: [{ title: "Settings · Admin · PaisaSpend" }] }),
	component: AdminSettingsRoute,
});

function AdminSettingsRoute() {
	const { rbac, activeOrg, orgPerms, isReadOnlySupport, hasAnyOrgPerm } =
		useAdminRbac();

	if (
		!rbac ||
		!activeOrg ||
		!hasAnyOrgPerm([
			"organization.settings.read",
			"organization.settings.update",
			"organization.ownership.transfer",
			"organization.delete",
		])
	) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing organization settings permissions.
			</p>
		);
	}

	return (
		<AdminSettingsPanel
			organizationId={activeOrg.id}
			orgName={activeOrg.name}
			orgSlug={activeOrg.slug}
			orgLogo={activeOrg.logo}
			orgCreatedAt={activeOrg.createdAt}
			orgSlugUpdatedAt={activeOrg.slugUpdatedAt}
			orgPermissions={orgPerms}
			currentUserId={rbac.user.id}
			isOrganizationOwner={activeOrg.isOrganizationOwner}
			isReadOnlySupport={isReadOnlySupport}
		/>
	);
}
