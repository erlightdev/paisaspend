import { createFileRoute } from "@tanstack/react-router";
import z from "zod";

import { AdminPlatformPanel } from "@/components/rbac/admin-platform-panel";
import { useAdminRbac } from "@/components/rbac/use-admin-rbac";

export const Route = createFileRoute("/_auth/app/admin/platform")({
	validateSearch: z.object({
		tab: z.enum(["orgs", "users", "sessions"]).optional(),
	}),
	head: () => ({ meta: [{ title: "Platform · Admin · PaisaSpend" }] }),
	component: AdminPlatformRoute,
});

function AdminPlatformRoute() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { rbac, platPerms, hasAnyPlatPerm } = useAdminRbac();

	if (
		!rbac ||
		!hasAnyPlatPerm([
			"platform.organizations.read",
			"platform.users.read",
			"platform.support.access",
		])
	) {
		return (
			<p className="text-muted-foreground text-sm">
				Missing platform administration permissions.
			</p>
		);
	}

	return (
		<AdminPlatformPanel
			platformPermissions={platPerms}
			isPlatformOwner={rbac.platform.isPlatformOwner}
			currentUserId={rbac.user.id}
			searchTab={search.tab}
			onTabChange={(tab) => navigate({ search: { tab }, replace: true })}
		/>
	);
}
