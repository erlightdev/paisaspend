import type { AppRouterClient } from "@paisaspend/api/routers/index";
import {
	Activity,
	FolderKanban,
	Globe,
	KeyRound,
	LayoutDashboard,
	type LucideIcon,
	Settings,
	Users,
} from "lucide-react";

export type RbacContextData = Awaited<
	ReturnType<AppRouterClient["rbac"]["context"]>
>;

export type PermissionCatalogItem =
	RbacContextData["permissionCatalog"][number];

export type RbacScope = PermissionCatalogItem["scope"];
export type MatrixAction = PermissionCatalogItem["action"];

export const MATRIX_ACTIONS: readonly MatrixAction[] = [
	"create",
	"read",
	"update",
	"delete",
	"manage",
];

export function hasPerm(
	permissions: readonly string[] | undefined,
	key: string,
): boolean {
	return Boolean(permissions?.includes(key));
}

export function hasAnyPerm(
	permissions: readonly string[] | undefined,
	keys: readonly string[],
): boolean {
	if (!permissions) return false;
	return keys.some((k) => permissions.includes(k));
}

export function slugify(value: string): string {
	return value
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
}

export const ADMIN_ROUTE_PATHS = [
	"/app/admin",
	"/app/admin/members",
	"/app/admin/roles",
	"/app/admin/projects",
	"/app/admin/audit",
	"/app/admin/settings",
	"/app/admin/platform",
] as const;

export type AdminRoutePath = (typeof ADMIN_ROUTE_PATHS)[number];

export type AdminRouteId =
	| "overview"
	| "members"
	| "roles"
	| "projects"
	| "audit"
	| "settings"
	| "platform";

export type AdminRouteDef = {
	id: AdminRouteId;
	to: AdminRoutePath;
	label: string;
	icon: LucideIcon;
};

export const ADMIN_TAB_ICONS: Record<AdminRouteId, LucideIcon> = {
	overview: LayoutDashboard,
	members: Users,
	roles: KeyRound,
	projects: FolderKanban,
	audit: Activity,
	settings: Settings,
	platform: Globe,
};

export function getAdminRoutes(
	rbac: RbacContextData | undefined,
): AdminRouteDef[] {
	if (!rbac) return [];
	const activeOrg = rbac.activeOrganization ?? null;
	const orgPerms = activeOrg?.permissions ?? [];
	const platPerms = rbac.platform.permissions ?? [];

	const list: AdminRouteDef[] = [
		{
			id: "overview",
			to: "/app/admin",
			label: "Overview",
			icon: ADMIN_TAB_ICONS.overview,
		},
	];

	if (activeOrg && hasPerm(orgPerms, "organization.members.read")) {
		list.push({
			id: "members",
			to: "/app/admin/members",
			label: "Members",
			icon: ADMIN_TAB_ICONS.members,
		});
	}
	if (
		(activeOrg && hasPerm(orgPerms, "organization.roles.read")) ||
		hasPerm(platPerms, "platform.roles.read")
	) {
		list.push({
			id: "roles",
			to: "/app/admin/roles",
			label: "Roles",
			icon: ADMIN_TAB_ICONS.roles,
		});
	}
	if (
		activeOrg &&
		hasAnyPerm(orgPerms, [
			"projects.create",
			"projects.read",
			"projects.update",
			"projects.delete",
			"projects.members.manage",
		])
	) {
		list.push({
			id: "projects",
			to: "/app/admin/projects",
			label: "Projects",
			icon: ADMIN_TAB_ICONS.projects,
		});
	}
	if (
		(activeOrg && hasPerm(orgPerms, "audit.read")) ||
		hasPerm(platPerms, "platform.audit.read")
	) {
		list.push({
			id: "audit",
			to: "/app/admin/audit",
			label: "Audit Logs",
			icon: ADMIN_TAB_ICONS.audit,
		});
	}
	if (
		activeOrg &&
		hasAnyPerm(orgPerms, [
			"organization.settings.read",
			"organization.settings.update",
			"organization.ownership.transfer",
			"organization.delete",
		])
	) {
		list.push({
			id: "settings",
			to: "/app/admin/settings",
			label: "Settings",
			icon: ADMIN_TAB_ICONS.settings,
		});
	}
	if (
		hasAnyPerm(platPerms, [
			"platform.organizations.read",
			"platform.users.read",
			"platform.support.access",
		])
	) {
		list.push({
			id: "platform",
			to: "/app/admin/platform",
			label: "Platform",
			icon: ADMIN_TAB_ICONS.platform,
		});
	}

	return list;
}
