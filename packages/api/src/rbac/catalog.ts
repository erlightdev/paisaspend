import type { MatrixAction, RbacScope } from "@paisaspend/db/schema/rbac";

export type PermissionDef = {
	id: string;
	scope: RbacScope;
	key: string;
	module: string;
	action: MatrixAction;
	description: string;
};

export type SystemRoleDef = {
	id: string;
	scope: RbacScope;
	slug: string;
	name: string;
	description: string;
	permissionKeys: readonly string[];
};

const p = (
	scope: RbacScope,
	key: string,
	module: string,
	action: MatrixAction,
	description: string,
): PermissionDef => ({
	id: `${scope}:${key}`,
	scope,
	key,
	module,
	action,
	description,
});

export const PERMISSION_CATALOG: readonly PermissionDef[] = [
	// Platform scope
	p(
		"platform",
		"platform.organizations.create",
		"Platform Organizations",
		"create",
		"Create organizations at platform level",
	),
	p(
		"platform",
		"platform.organizations.read",
		"Platform Organizations",
		"read",
		"View all organizations on the platform",
	),
	p(
		"platform",
		"platform.organizations.update",
		"Platform Organizations",
		"update",
		"Update organization status or metadata",
	),
	p(
		"platform",
		"platform.organizations.delete",
		"Platform Organizations",
		"delete",
		"Delete or archive organizations",
	),
	p(
		"platform",
		"platform.organizations.suspend",
		"Platform Organizations",
		"manage",
		"Suspend or reactivate organizations",
	),
	p(
		"platform",
		"platform.users.create",
		"Platform Users",
		"create",
		"Create platform user accounts",
	),
	p(
		"platform",
		"platform.users.read",
		"Platform Users",
		"read",
		"View all users across the platform",
	),
	p(
		"platform",
		"platform.users.update",
		"Platform Users",
		"update",
		"Assign platform roles and update users",
	),
	p(
		"platform",
		"platform.users.delete",
		"Platform Users",
		"delete",
		"Delete platform user accounts",
	),
	p(
		"platform",
		"platform.users.ban",
		"Platform Users",
		"manage",
		"Ban or unban users platform-wide",
	),
	p(
		"platform",
		"platform.roles.read",
		"Platform Roles",
		"read",
		"View platform roles and permissions",
	),
	p(
		"platform",
		"platform.roles.manage",
		"Platform Roles",
		"manage",
		"Create, edit, and delete platform roles",
	),
	p(
		"platform",
		"platform.audit.read",
		"Platform Support & Audit",
		"read",
		"View platform-wide security audit logs",
	),
	p(
		"platform",
		"platform.support.access",
		"Platform Support & Audit",
		"manage",
		"Start and manage audited tenant support sessions",
	),

	// Organization scope
	p(
		"organization",
		"users.create",
		"Users",
		"create",
		"Create or provision user access in organization",
	),
	p(
		"organization",
		"users.read",
		"Users",
		"read",
		"View user profiles in organization",
	),
	p(
		"organization",
		"users.update",
		"Users",
		"update",
		"Update member profile metadata",
	),
	p(
		"organization",
		"users.delete",
		"Users",
		"delete",
		"Remove user access from organization",
	),
	p(
		"organization",
		"organization.settings.read",
		"Organization",
		"read",
		"View organization settings",
	),
	p(
		"organization",
		"organization.settings.update",
		"Organization",
		"update",
		"Update organization settings",
	),
	p(
		"organization",
		"organization.delete",
		"Organization",
		"delete",
		"Archive or delete organization",
	),
	p(
		"organization",
		"organization.ownership.transfer",
		"Organization",
		"manage",
		"Transfer organization ownership to another active member",
	),
	p(
		"organization",
		"organization.members.invite",
		"Members",
		"create",
		"Invite new members to the organization",
	),
	p(
		"organization",
		"organization.members.read",
		"Members",
		"read",
		"View organization members and pending invitations",
	),
	p(
		"organization",
		"organization.members.update",
		"Members",
		"update",
		"Assign or change member organization roles",
	),
	p(
		"organization",
		"organization.members.remove",
		"Members",
		"delete",
		"Remove members or revoke invitations",
	),
	p(
		"organization",
		"organization.members.suspend",
		"Members",
		"manage",
		"Suspend or reactivate organization members",
	),
	p(
		"organization",
		"organization.roles.read",
		"Roles",
		"read",
		"View organization roles and permission matrix",
	),
	p(
		"organization",
		"organization.roles.manage",
		"Roles",
		"manage",
		"Create, edit, and delete custom organization and project roles",
	),
	p(
		"organization",
		"projects.create",
		"Projects",
		"create",
		"Create projects inside the organization",
	),
	p(
		"organization",
		"projects.read",
		"Projects",
		"read",
		"View all projects in the organization",
	),
	p(
		"organization",
		"projects.update",
		"Projects",
		"update",
		"Edit any project in the organization",
	),
	p(
		"organization",
		"projects.delete",
		"Projects",
		"delete",
		"Delete or archive any project in the organization",
	),
	p(
		"organization",
		"projects.members.manage",
		"Projects",
		"manage",
		"Manage project membership across the organization",
	),
	p(
		"organization",
		"reports.read",
		"Reports",
		"read",
		"View organization spending and workspace reports",
	),
	p(
		"organization",
		"reports.export",
		"Reports",
		"manage",
		"Export organization reports",
	),
	p(
		"organization",
		"billing.read",
		"Billing",
		"read",
		"View organization billing details",
	),
	p(
		"organization",
		"billing.manage",
		"Billing",
		"manage",
		"Manage organization billing and plan",
	),
	p(
		"organization",
		"audit.read",
		"Audit",
		"read",
		"View organization audit logs",
	),

	// Project scope
	p(
		"project",
		"projects.read",
		"Projects",
		"read",
		"View project details and overview",
	),
	p(
		"project",
		"projects.update",
		"Projects",
		"update",
		"Update project details and configuration",
	),
	p("project", "projects.delete", "Projects", "delete", "Delete project"),
	p(
		"project",
		"projects.archive",
		"Projects",
		"manage",
		"Archive or restore project",
	),
	p(
		"project",
		"projects.members.read",
		"Project Members",
		"read",
		"View members assigned to the project",
	),
	p(
		"project",
		"projects.members.manage",
		"Project Members",
		"manage",
		"Add, remove, and update project members and roles",
	),
	p(
		"project",
		"projects.roles.read",
		"Project Roles",
		"read",
		"View project roles and permissions",
	),
	p(
		"project",
		"projects.roles.manage",
		"Project Roles",
		"manage",
		"Create or manage project-scoped custom roles",
	),
	p(
		"project",
		"reports.read",
		"Project Reports",
		"read",
		"View project spend and analytics reports",
	),
	p(
		"project",
		"reports.export",
		"Project Reports",
		"manage",
		"Export project reports",
	),
];

const allKeysForScope = (scope: RbacScope) =>
	PERMISSION_CATALOG.filter((item) => item.scope === scope).map(
		(item) => item.key,
	);

export const SYSTEM_ROLES: readonly SystemRoleDef[] = [
	// Platform system roles
	{
		id: "sys:platform:platform_owner",
		scope: "platform",
		slug: "platform_owner",
		name: "Platform Owner",
		description:
			"Full SaaS platform ownership including platform roles, admins, and governance.",
		permissionKeys: allKeysForScope("platform"),
	},
	{
		id: "sys:platform:super_admin",
		scope: "platform",
		slug: "super_admin",
		name: "Super Admin",
		description:
			"Manages platform users, organizations, roles, and support sessions.",
		permissionKeys: [
			"platform.organizations.create",
			"platform.organizations.read",
			"platform.organizations.update",
			"platform.organizations.suspend",
			"platform.users.create",
			"platform.users.read",
			"platform.users.update",
			"platform.users.ban",
			"platform.roles.read",
			"platform.roles.manage",
			"platform.audit.read",
			"platform.support.access",
		],
	},
	{
		id: "sys:platform:platform_admin",
		scope: "platform",
		slug: "platform_admin",
		name: "Platform Admin",
		description:
			"Administers platform organizations, users, and audit monitoring.",
		permissionKeys: [
			"platform.organizations.read",
			"platform.organizations.update",
			"platform.organizations.suspend",
			"platform.users.read",
			"platform.users.update",
			"platform.users.ban",
			"platform.roles.read",
			"platform.audit.read",
		],
	},
	{
		id: "sys:platform:platform_support",
		scope: "platform",
		slug: "platform_support",
		name: "Platform Support",
		description:
			"Read-only platform visibility with audited, time-boxed tenant support sessions.",
		permissionKeys: [
			"platform.organizations.read",
			"platform.users.read",
			"platform.support.access",
		],
	},

	// Organization system roles
	{
		id: "sys:org:organization_owner",
		scope: "organization",
		slug: "organization_owner",
		name: "Organization Owner",
		description:
			"Full control of a single organization, billing, ownership transfer, roles, members, and projects.",
		permissionKeys: allKeysForScope("organization"),
	},
	{
		id: "sys:org:organization_admin",
		scope: "organization",
		slug: "organization_admin",
		name: "Organization Admin",
		description:
			"Manages organization settings, members, invitations, roles, and projects (excluding org deletion & ownership transfer).",
		permissionKeys: [
			"users.create",
			"users.read",
			"users.update",
			"organization.settings.read",
			"organization.settings.update",
			"organization.members.invite",
			"organization.members.read",
			"organization.members.update",
			"organization.members.remove",
			"organization.members.suspend",
			"organization.roles.read",
			"organization.roles.manage",
			"projects.create",
			"projects.read",
			"projects.update",
			"projects.delete",
			"projects.members.manage",
			"reports.read",
			"reports.export",
			"billing.read",
			"audit.read",
		],
	},
	{
		id: "sys:org:organization_member",
		scope: "organization",
		slug: "organization_member",
		name: "Organization Member",
		description:
			"Standard organization member; project visibility comes from explicit project memberships.",
		permissionKeys: [
			"users.read",
			"organization.settings.read",
			"organization.members.read",
			"organization.roles.read",
		],
	},

	// Project system roles
	{
		id: "sys:project:project_owner",
		scope: "project",
		slug: "project_owner",
		name: "Project Owner",
		description: "Full control of a project within its parent organization.",
		permissionKeys: allKeysForScope("project"),
	},
	{
		id: "sys:project:project_manager",
		scope: "project",
		slug: "project_manager",
		name: "Project Manager",
		description: "Manages project settings, members, roles, and reports.",
		permissionKeys: [
			"projects.read",
			"projects.update",
			"projects.members.read",
			"projects.members.manage",
			"projects.roles.read",
			"reports.read",
			"reports.export",
		],
	},
	{
		id: "sys:project:project_member",
		scope: "project",
		slug: "project_member",
		name: "Project Member",
		description:
			"Standard project contributor with read access to project workspace and reports.",
		permissionKeys: ["projects.read", "projects.members.read", "reports.read"],
	},
];

// Explicit org-to-project inheritance: only members holding org-level
// project permissions inherit matching capabilities across org projects.
export const ORG_TO_PROJECT_INHERITED_PERMISSIONS: Readonly<
	Record<string, readonly string[]>
> = {
	"projects.read": [
		"projects.read",
		"projects.members.read",
		"projects.roles.read",
	],
	"projects.update": ["projects.update", "projects.archive"],
	"projects.delete": ["projects.delete"],
	"projects.members.manage": [
		"projects.members.manage",
		"projects.roles.manage",
	],
	"reports.read": ["reports.read"],
	"reports.export": ["reports.export"],
};

// Audited support sessions grant read-only diagnostic visibility into a tenant org.
export const SUPPORT_SESSION_ORG_PERMISSIONS: readonly string[] = [
	"organization.settings.read",
	"organization.members.read",
	"organization.roles.read",
	"projects.read",
	"reports.read",
	"audit.read",
];

export const SUPPORT_SESSION_PROJECT_PERMISSIONS: readonly string[] = [
	"projects.read",
	"projects.members.read",
	"projects.roles.read",
	"reports.read",
];

export const SYSTEM_ROLE_IDS = {
	PLATFORM_OWNER: "sys:platform:platform_owner",
	SUPER_ADMIN: "sys:platform:super_admin",
	PLATFORM_ADMIN: "sys:platform:platform_admin",
	PLATFORM_SUPPORT: "sys:platform:platform_support",
	ORG_OWNER: "sys:org:organization_owner",
	ORG_ADMIN: "sys:org:organization_admin",
	ORG_MEMBER: "sys:org:organization_member",
	PROJECT_OWNER: "sys:project:project_owner",
	PROJECT_MANAGER: "sys:project:project_manager",
	PROJECT_MEMBER: "sys:project:project_member",
} as const;

export const ORG_ADMIN_CAPABLE_PERMISSIONS = [
	"organization.settings.update",
	"organization.delete",
	"organization.ownership.transfer",
	"organization.members.invite",
	"organization.members.update",
	"organization.members.remove",
	"organization.members.suspend",
	"organization.roles.manage",
	"projects.create",
	"projects.update",
	"projects.delete",
	"projects.members.manage",
	"audit.read",
	"billing.manage",
] as const;

export const PLATFORM_ADMIN_CAPABLE_PERMISSIONS = [
	"platform.organizations.read",
	"platform.organizations.create",
	"platform.organizations.update",
	"platform.organizations.delete",
	"platform.organizations.suspend",
	"platform.users.read",
	"platform.users.create",
	"platform.users.update",
	"platform.users.delete",
	"platform.users.ban",
	"platform.roles.read",
	"platform.roles.manage",
	"platform.audit.read",
	"platform.support.access",
] as const;
