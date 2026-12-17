import { defineRelationsPart, sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

export type RbacScope = "platform" | "organization" | "project";
export type ProjectStatus = "active" | "archived";
export type ProjectMemberStatus = "active" | "suspended";
export type MatrixAction = "create" | "read" | "update" | "delete" | "manage";
export type SupportSessionStatus = "active" | "ended" | "expired";

export const projects = pgTable(
	"projects",
	{
		id: text("id").primaryKey(),
		organizationId: text("organization_id")
			.notNull()
			.references(() => organization.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		slug: text("slug").notNull(),
		description: text("description"),
		status: text("status").$type<ProjectStatus>().default("active").notNull(),
		createdBy: text("created_by").references(() => user.id, {
			onDelete: "set null",
		}),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
		archivedAt: timestamp("archived_at"),
	},
	(table) => [
		uniqueIndex("projects_org_slug_uidx").on(table.organizationId, table.slug),
		index("projects_org_status_idx").on(table.organizationId, table.status),
	],
);

export const projectMembers = pgTable(
	"project_members",
	{
		id: text("id").primaryKey(),
		organizationId: text("organization_id")
			.notNull()
			.references(() => organization.id, { onDelete: "cascade" }),
		projectId: text("project_id")
			.notNull()
			.references(() => projects.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		status: text("status")
			.$type<ProjectMemberStatus>()
			.default("active")
			.notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		uniqueIndex("project_members_project_user_uidx").on(
			table.projectId,
			table.userId,
		),
		index("project_members_org_user_idx").on(
			table.organizationId,
			table.userId,
		),
		index("project_members_userId_idx").on(table.userId),
	],
);

export const roles = pgTable(
	"roles",
	{
		id: text("id").primaryKey(),
		scope: text("scope").$type<RbacScope>().notNull(),
		organizationId: text("organization_id").references(() => organization.id, {
			onDelete: "cascade",
		}),
		projectId: text("project_id").references(() => projects.id, {
			onDelete: "cascade",
		}),
		name: text("name").notNull(),
		slug: text("slug").notNull(),
		description: text("description"),
		isSystem: boolean("is_system").default(false).notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		unique("roles_scope_org_project_slug_uniq")
			.on(table.scope, table.organizationId, table.projectId, table.slug)
			.nullsNotDistinct(),
		index("roles_scope_org_project_idx").on(
			table.scope,
			table.organizationId,
			table.projectId,
		),
		check(
			"roles_scope_boundary_chk",
			sql`(
				(scope = 'platform' AND organization_id IS NULL AND project_id IS NULL) OR
				(scope = 'organization' AND project_id IS NULL AND ((is_system = true AND organization_id IS NULL) OR (is_system = false AND organization_id IS NOT NULL))) OR
				(scope = 'project' AND ((is_system = true AND organization_id IS NULL AND project_id IS NULL) OR (is_system = false AND organization_id IS NOT NULL)))
			)`,
		),
	],
);

export const permissions = pgTable(
	"permissions",
	{
		id: text("id").primaryKey(),
		scope: text("scope").$type<RbacScope>().notNull(),
		key: text("key").notNull(),
		module: text("module").notNull(),
		action: text("action").$type<MatrixAction>().notNull(),
		description: text("description").notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [
		uniqueIndex("permissions_scope_key_uidx").on(table.scope, table.key),
		index("permissions_scope_module_idx").on(table.scope, table.module),
	],
);

export const rolePermissions = pgTable(
	"role_permissions",
	{
		id: text("id").primaryKey(),
		roleId: text("role_id")
			.notNull()
			.references(() => roles.id, { onDelete: "cascade" }),
		permissionId: text("permission_id")
			.notNull()
			.references(() => permissions.id, { onDelete: "cascade" }),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [
		uniqueIndex("role_permissions_role_perm_uidx").on(
			table.roleId,
			table.permissionId,
		),
		index("role_permissions_permId_idx").on(table.permissionId),
	],
);

export const memberRoleAssignments = pgTable(
	"member_role_assignments",
	{
		id: text("id").primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		roleId: text("role_id")
			.notNull()
			.references(() => roles.id, { onDelete: "cascade" }),
		scope: text("scope").$type<RbacScope>().notNull(),
		organizationId: text("organization_id").references(() => organization.id, {
			onDelete: "cascade",
		}),
		projectId: text("project_id").references(() => projects.id, {
			onDelete: "cascade",
		}),
		assignedBy: text("assigned_by").references(() => user.id, {
			onDelete: "set null",
		}),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [
		unique("mra_user_role_scope_uniq")
			.on(
				table.userId,
				table.roleId,
				table.scope,
				table.organizationId,
				table.projectId,
			)
			.nullsNotDistinct(),
		index("mra_user_scope_org_proj_idx").on(
			table.userId,
			table.scope,
			table.organizationId,
			table.projectId,
		),
		index("mra_roleId_idx").on(table.roleId),
		check(
			"mra_scope_boundary_chk",
			sql`(
				(scope = 'platform' AND organization_id IS NULL AND project_id IS NULL) OR
				(scope = 'organization' AND organization_id IS NOT NULL AND project_id IS NULL) OR
				(scope = 'project' AND organization_id IS NOT NULL AND project_id IS NOT NULL)
			)`,
		),
	],
);

export const supportSessions = pgTable(
	"support_sessions",
	{
		id: text("id").primaryKey(),
		platformUserId: text("platform_user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		organizationId: text("organization_id")
			.notNull()
			.references(() => organization.id, { onDelete: "cascade" }),
		reason: text("reason").notNull(),
		status: text("status")
			.$type<SupportSessionStatus>()
			.default("active")
			.notNull(),
		expiresAt: timestamp("expires_at").notNull(),
		endedAt: timestamp("ended_at"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [
		index("support_sessions_user_org_status_idx").on(
			table.platformUserId,
			table.organizationId,
			table.status,
		),
	],
);

export const auditLogs = pgTable(
	"audit_logs",
	{
		id: text("id").primaryKey(),
		actorUserId: text("actor_user_id").references(() => user.id, {
			onDelete: "set null",
		}),
		scope: text("scope").$type<RbacScope>().notNull(),
		organizationId: text("organization_id").references(() => organization.id, {
			onDelete: "set null",
		}),
		projectId: text("project_id").references(() => projects.id, {
			onDelete: "set null",
		}),
		supportSessionId: text("support_session_id").references(
			() => supportSessions.id,
			{ onDelete: "set null" },
		),
		action: text("action").notNull(),
		targetType: text("target_type").notNull(),
		targetId: text("target_id"),
		metadata: jsonb("metadata").$type<Record<string, unknown>>(),
		ipAddress: text("ip_address"),
		userAgent: text("user_agent"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [
		index("audit_logs_scope_org_created_idx").on(
			table.scope,
			table.organizationId,
			table.createdAt,
		),
		index("audit_logs_project_created_idx").on(
			table.projectId,
			table.createdAt,
		),
		index("audit_logs_actor_created_idx").on(
			table.actorUserId,
			table.createdAt,
		),
	],
);

/**
 * One shareable join link per organization. Anyone signed in who opens it
 * joins with `roleId`, while the link is enabled, unexpired and seats remain.
 */
export const organizationInviteLinks = pgTable("organization_invite_links", {
	id: text("id").primaryKey(),
	organizationId: text("organization_id")
		.notNull()
		.unique()
		.references(() => organization.id, { onDelete: "cascade" }),
	token: text("token").notNull().unique(),
	roleId: text("role_id")
		.notNull()
		.references(() => roles.id, { onDelete: "cascade" }),
	enabled: boolean("enabled").default(true).notNull(),
	expiresAt: timestamp("expires_at").notNull(),
	createdBy: text("created_by").references(() => user.id, {
		onDelete: "set null",
	}),
	createdAt: timestamp("created_at").defaultNow().notNull(),
	updatedAt: timestamp("updated_at")
		.defaultNow()
		.$onUpdate(() => /* @__PURE__ */ new Date())
		.notNull(),
});

export const rbacRelations = defineRelationsPart(
	{
		user,
		organization,
		projects,
		projectMembers,
		roles,
		permissions,
		rolePermissions,
		memberRoleAssignments,
		supportSessions,
		auditLogs,
	},
	(r) => ({
		projects: {
			organization: r.one.organization({
				from: r.projects.organizationId,
				to: r.organization.id,
			}),
			creator: r.one.user({
				from: r.projects.createdBy,
				to: r.user.id,
			}),
			members: r.many.projectMembers({
				from: r.projects.id,
				to: r.projectMembers.projectId,
			}),
		},
		projectMembers: {
			organization: r.one.organization({
				from: r.projectMembers.organizationId,
				to: r.organization.id,
			}),
			project: r.one.projects({
				from: r.projectMembers.projectId,
				to: r.projects.id,
			}),
			user: r.one.user({
				from: r.projectMembers.userId,
				to: r.user.id,
			}),
		},
		roles: {
			organization: r.one.organization({
				from: r.roles.organizationId,
				to: r.organization.id,
			}),
			project: r.one.projects({
				from: r.roles.projectId,
				to: r.projects.id,
			}),
			rolePermissions: r.many.rolePermissions({
				from: r.roles.id,
				to: r.rolePermissions.roleId,
			}),
			assignments: r.many.memberRoleAssignments({
				from: r.roles.id,
				to: r.memberRoleAssignments.roleId,
			}),
		},
		permissions: {
			rolePermissions: r.many.rolePermissions({
				from: r.permissions.id,
				to: r.rolePermissions.permissionId,
			}),
		},
		rolePermissions: {
			role: r.one.roles({
				from: r.rolePermissions.roleId,
				to: r.roles.id,
			}),
			permission: r.one.permissions({
				from: r.rolePermissions.permissionId,
				to: r.permissions.id,
			}),
		},
		memberRoleAssignments: {
			user: r.one.user({
				from: r.memberRoleAssignments.userId,
				to: r.user.id,
			}),
			role: r.one.roles({
				from: r.memberRoleAssignments.roleId,
				to: r.roles.id,
			}),
			organization: r.one.organization({
				from: r.memberRoleAssignments.organizationId,
				to: r.organization.id,
			}),
			project: r.one.projects({
				from: r.memberRoleAssignments.projectId,
				to: r.projects.id,
			}),
		},
		supportSessions: {
			platformUser: r.one.user({
				from: r.supportSessions.platformUserId,
				to: r.user.id,
			}),
			organization: r.one.organization({
				from: r.supportSessions.organizationId,
				to: r.organization.id,
			}),
		},
		auditLogs: {
			actor: r.one.user({
				from: r.auditLogs.actorUserId,
				to: r.user.id,
			}),
			organization: r.one.organization({
				from: r.auditLogs.organizationId,
				to: r.organization.id,
			}),
			project: r.one.projects({
				from: r.auditLogs.projectId,
				to: r.projects.id,
			}),
			supportSession: r.one.supportSessions({
				from: r.auditLogs.supportSessionId,
				to: r.supportSessions.id,
			}),
		},
	}),
);
