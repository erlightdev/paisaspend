---

name: organization-rbac-architecture
description: Design, implement, and review multi-tenant RBAC with separate platform, organization, and project scopes, custom roles, tenant isolation, audited support sessions, and permission-aware UI.
---

# Organization RBAC Architecture

Design and review scalable, deny-by-default multi-tenant authorization systems across **Platform**, **Organization**, and **Project** scopes.

## When to Use

- Adding or auditing multi-tenant organizations, projects, roles, or granular permissions.
- Reviewing tenant isolation, IDOR protection, privilege escalation guards, or ownership transfer flows.
- Building admin/user dashboards with dynamic permission matrices and permission-aware navigation.

## Authorization Scope Rules

Keep the three ownership boundaries strictly separated:

| Scope            | Example Roles                                                                       | Controls                                                                     | Cross-Scope Inheritance                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Platform**     | `platform_owner`, `super_admin`, `platform_admin`, `platform_support`               | SaaS platform governance, user bans, platform roles, audited support         | **None.** Platform admins do not implicitly own or read tenant data without an active, audited support session. |
| **Organization** | `organization_owner`, `organization_admin`, custom org roles, `organization_member` | One tenant workspace, members, invitations, org roles, org settings, billing | Only explicit org-level `projects.*` permissions inherit across projects within that organization.              |
| **Project**      | `project_owner`, `project_manager`, custom project roles, `project_member`          | One project inside its parent organization                                   | Must hold active membership in the parent organization; cannot cross org boundaries.                            |

### Core Rules

1. **Deny by default**: Resolve effective permissions for `(userId, scope, organizationId?, projectId?)` from active assignments; reject if empty or missing the exact permission key.
2. **Check permissions, never role names alone**: Use `module.action` / `module.resource.action` keys (e.g., `users.read`, `organization.members.invite`, `projects.update`, `reports.export`).
3. **Multiple memberships & roles**: A user may belong to multiple organizations with different roles in each, hold multiple roles per scope (union of permissions), and hold different roles across projects.
4. **Suspended / banned states win**: A banned user gets zero permissions everywhere; a suspended organization member gets zero organization and project permissions in that tenant immediately.

## Database Schema Guidance

Model explicit scope boundaries in normalized tables with foreign keys, unique constraints (`NULLS NOT DISTINCT` on nullable scope keys in PostgreSQL), CHECK constraints, and tenant indexes:

- `user` (identity + `banned` / `banReason` / `banExpires`)
- `organization` (`id`, `slug` unique, `status`: `active | suspended | archived`)
- `member` (`organizationId`, `userId`, `status`: `active | suspended`, unique `(organizationId, userId)`)
- `projects` (`organizationId`, `slug`, `status`, unique `(organizationId, slug)`)
- `project_members` (`organizationId`, `projectId`, `userId`, `status`, unique `(projectId, userId)`)
- `roles` (`scope`, `organizationId` nullable, `projectId` nullable, `slug`, `isSystem`, scope CHECK constraint)
- `permissions` (`scope`, `key`, `module`, `action`, unique `(scope, key)`)
- `role_permissions` (`roleId`, `permissionId`)
- `member_role_assignments` (`userId`, `roleId`, `scope`, `organizationId` nullable, `projectId` nullable, scope CHECK constraint)
- `invitations` (`organizationId`, `email`, `role`, `status`, `expiresAt`, `inviterId`)
- `support_sessions` (`platformUserId`, `organizationId`, `reason`, `status`, `expiresAt`, `endedAt`)
- `audit_logs` (`actorUserId`, `scope`, `organizationId`, `projectId`, `supportSessionId`, `action`, `targetType`, `targetId`, `metadata`, `ipAddress`, `userAgent`)

## Stack Integration (Bun, Hono, PostgreSQL, Drizzle, Better Auth, oRPC)

- Reuse existing Better Auth for authentication, cookies, OAuth, and session state (`activeOrganizationId`), avoiding duplicate auth systems.
- When Better Auth `organization` or `admin` plugins are mounted solely for schema/session integration, disable raw plugin HTTP endpoints (`/organization/*`, `/admin/*`) via `disabledPaths` if your unified RBAC engine in oRPC owns suspension checks, custom multi-scope roles, and audit logging—preventing bypasses.
- Enforce permissions in backend oRPC procedures/middleware using Zod-validated `organizationId` and `projectId` inputs; treat `session.activeOrganizationId` as UI convenience only and validate live DB membership on every request.

## Security Checklist

- [ ] **Backend boundary**: Every protected oRPC/HTTP handler verifies active user, active tenant membership, and exact permission key.
- [ ] **Cross-tenant IDOR**: Project queries always filter `id = projectId AND organizationId = organizationId`; return `NOT_FOUND` on mismatch to avoid leaking existence.
- [ ] **Privilege escalation**: Non-owners cannot create/edit custom roles or assign roles containing permissions they do not hold themselves; only `platform_owner` grants/revokes `platform_owner`; only `organization_owner` grants/transfers `organization_owner`.
- [ ] **Last-owner protection**: Reject removing, suspending, demoting, or leaving as the last active `organization_owner` inside a transaction.
- [ ] **Audited support access**: Platform staff access tenant data only via explicit, reason-documented, expiring, read-only `support_sessions` logged to both platform and org audit trails.
- [ ] **Invitations**: Enforce recipient email match (case-insensitive), expiration check, pending status check, and atomic membership + role assignment inside a transaction.
- [ ] **Audit trail**: Record role, permission, membership, suspension, ownership transfer, invitation, project, and support-session events.

## Frontend Permission-Aware UI

- Gate routes, tabs, navigation, and action buttons from the resolved permission set, never trusting UI hiding as security.
- Display a Permission Matrix with **Modules as rows** and **Create / Read / Update / Delete / Manage as columns** (`✓` / `—` in read-only views, interactive checkboxes with escalation locks when editing custom roles).
- Provide explicit states for: unauthorized access, suspended membership, pending invitations, active support session banner, and empty organization onboarding.

## Implementation Workflow

1. **Inspect**: Map existing auth, session, DB schema, API router, and frontend conventions.
2. **Design**: Define permission taxonomy, scope rules, inheritance map, and normalized ER schema.
3. **Database**: Add schema, constraints, indexes, migrations, and idempotent system role/permission seed.
4. **Authorization & API**: Implement deny-by-default evaluator, escalation/last-owner guards, audit logger, and protected endpoints.
5. **UI**: Build workspace switcher, user view, admin view, permission matrix, role/member/project/audit managers.
6. **Verify**: Run tests, type checks, linter, and production build.

## Testing Checklist

Test both allowed and denied paths against real API endpoints:

- Platform vs non-platform isolation and platform-owner-not-tenant-owner boundary.
- Multi-organization role separation and cross-tenant IDOR (`orgA` + `projectInOrgB`).
- Project-level isolation inside the same organization and parent-org membership requirement.
- Custom role creation/update/revocation and multiple roles per member.
- Suspended member / banned user immediate revocation on existing sessions.
- Privilege escalation attempts and immutable system role protection.
- Last-owner protection and transactional ownership transfer.
- Invitation expiry, wrong-recipient denial, and acceptance.
- Support session read-only enforcement, audit logging, and expiry/termination.
