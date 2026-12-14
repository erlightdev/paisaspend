# Multi-Tenant RBAC & Organization Management — Claude Code Implementation Guide

This guide combines all three steps:

1. Select the relevant Everything Claude Code (ECC) skills.
2. Give Claude Code the implementation prompt.
3. Create a reusable custom ECC skill for this architecture.

---

## Step 1 — ECC skills to use

Open the [ECC Skills Catalog](https://ecc.tools/skills) and check whether these skills are available in your installed ECC version. Skill names and paths can change between releases.

| Skill name          | Purpose                                                              |
| ------------------- | -------------------------------------------------------------------- |
| `backend-patterns`  | Backend architecture, service boundaries and authorization logic     |
| `api-design`        | Secure API design and endpoint access control                        |
| `postgres-patterns` | PostgreSQL schema design, relationships, constraints and indexes     |
| `security-review`   | Review authorization boundaries, tenant isolation and security risks |
| `frontend-patterns` | Protected routes, permission-aware navigation and UI patterns        |
| `tdd-workflow`      | Test-driven implementation of permission rules                       |
| `verification-loop` | Run checks and verify the implementation                             |

These are supporting engineering skills, not a prebuilt RBAC feature. Confirm their exact names in the current catalog before installing.

---

## Step 2 — Prompt for Claude Code

Copy the prompt below into Claude Code after installing the relevant skills.

# Build a Complete Multi-Tenant RBAC & Organization Management System

Act as a Senior Software Architect and Full-Stack Engineer. Design and implement a production-ready, scalable, multi-tenant Role-Based Access Control (RBAC) system in my existing application.

## 1. Inspect the existing project first

Before writing code:

- Inspect the existing architecture, database schema, authentication, API structure and frontend.
- Identify existing user, session, organization and project-related functionality.
- Reuse existing infrastructure wherever possible.
- Do not introduce duplicate authentication or authorization systems.
- Identify existing libraries and project conventions.
- Present an implementation plan, architecture proposal and key risks before making changes.
- Do not make destructive changes or break existing functionality.

## 2. Authorization hierarchy

Implement three distinct authorization scopes.

### A. Platform level

Platform-level roles may include:

- Platform Owner
- Super Admin
- Platform Admin
- Platform Support

Platform administrators manage the SaaS platform and organizations according to explicitly assigned platform permissions. Platform-level access must not be confused with organization ownership.

### B. Organization level

Each organization must support:

- Organization Owner
- Organization Admin
- Custom Organization Roles
- Organization Members

Organization owners should be able to:

- Manage organization settings.
- Invite, suspend and remove members.
- Assign organization roles.
- Create and manage custom organization roles.
- Create and manage projects.
- View organization-level audit activity.
- Transfer organization ownership through a secure workflow.

Organization admins should only be able to perform actions allowed by their assigned permissions. Custom roles must be configurable without code changes.

### C. Project level

Each organization can contain multiple projects. Each project must support:

- Project Owner
- Project Manager
- Custom Project Roles
- Project Members

Project owners and managers can manage project resources and members only within their authorized project and organization boundaries.

A user may belong to multiple organizations and have different roles in each. A user may also have different project roles across projects.

## 3. Permission management

Implement granular, dynamically configurable permissions.

Use a consistent permission naming convention, for example:

- `users.create`
- `users.read`
- `users.update`
- `users.delete`
- `organization.settings.update`
- `organization.members.invite`
- `organization.members.remove`
- `organization.roles.manage`
- `projects.create`
- `projects.read`
- `projects.update`
- `projects.delete`
- `projects.members.manage`
- `reports.read`
- `reports.export`
- `billing.manage`

Support:

- Creating, editing and deleting custom roles.
- Assigning permissions to roles.
- Assigning roles to users at the correct scope.
- Multiple roles per user where appropriate.
- Separate platform, organization and project permissions.
- Explicitly defined inheritance rules, if inheritance is required.
- Deny-by-default authorization.
- Safe handling of role changes and revoked permissions.

Do not rely on role names alone to authorize actions. Check permissions and their scope.

## 4. Database architecture

Design a normalized, scalable database schema. Consider these entities, adapting them to the existing schema and authentication library:

- `users`
- `organizations`
- `organization_members`
- `projects`
- `project_members`
- `roles`
- `permissions`
- `role_permissions`
- `member_role_assignments`
- `invitations`
- `audit_logs`

The schema must represent the scope of each role and assignment. Clearly distinguish platform roles, organization roles and project roles. Avoid ambiguous global role assignments.

Use:

- Proper foreign keys.
- Unique constraints.
- Appropriate indexes.
- Transaction-safe ownership and membership changes.
- Explicit deletion and archival behavior.
- Tenant-scoped relationships.
- Migrations compatible with the existing database.

Every organization-owned resource must be tenant-scoped. A user must never access another organization's data merely by changing an ID in a request.

Before implementing, provide an ER diagram and explain the important relationships and scope rules.

## 5. Security requirements

Security is critical.

- Never trust frontend permission checks as the security boundary.
- Enforce authorization on the backend for every protected operation.
- Prevent cross-organization and cross-project data access.
- Prevent privilege escalation.
- Protect platform, organization and project ownership boundaries.
- Prevent accidental removal or demotion of the last organization owner.
- Validate organization membership and project membership on every relevant request.
- Check that a project belongs to the organization in the current request context.
- Record role, permission, membership and ownership changes in audit logs.
- Use secure, expiring and appropriately scoped invitation workflows.
- Avoid leaking resource existence through unauthorized responses where appropriate.
- Test direct API calls, not only the frontend.

Define how platform support access works, including whether it requires an explicit audited support session. Do not silently grant platform staff unrestricted access to tenant data.

## 6. Frontend management interface

Build a professional administration interface consistent with the existing design system.

Include:

- Organization switcher.
- Organization settings.
- Organization member management.
- Invitation management.
- Organization role management.
- Permission management.
- Project management.
- Project member management.
- Project role assignment.
- Audit log viewer.
- Permission matrix.

The permission matrix should display modules as rows and actions as columns. Example:

| Module   | Create | Read | Update | Delete | Manage |
| -------- | -----: | ---: | -----: | -----: | -----: |
| Users    |      ✓ |    ✓ |      ✓ |      ✓ |      ✓ |
| Projects |      ✓ |    ✓ |      ✓ |      ✓ |      ✓ |
| Reports  |      — |    ✓ |      — |      — |      — |
| Settings |      — |    ✓ |      ✓ |      — |      — |

Permissions should dynamically control navigation, sidebar items, routes, buttons and actions. However, hiding a UI element must never replace backend authorization.

Provide clear states for users who lack access, have pending invitations or have no active organization/project context.

## 7. Technical constraints

Follow my existing project stack and conventions.

Where applicable, the stack includes:

- Bun runtime
- Hono backend
- PostgreSQL
- Drizzle ORM
- Better Auth
- oRPC
- TypeScript
- Existing frontend framework and UI components

Do not replace existing libraries without a compelling technical reason. Verify the installed versions and their actual APIs before implementation. Reuse existing authentication and organization capabilities where appropriate, but ensure the resulting authorization model meets the requirements above.

## 8. Testing

Create automated tests for:

- Platform-level access.
- Organization-level access and isolation.
- Project-level access and isolation.
- Custom role creation and assignment.
- Multiple organization memberships.
- Multiple project roles.
- Permission changes and revocation.
- Unauthorized API requests.
- Cross-tenant ID manipulation.
- Privilege escalation attempts.
- Organization ownership transfer.
- Last-owner protection.
- Invitation expiration and acceptance.
- Project-to-organization boundary validation.
- Frontend permission states where practical.

Include positive and negative tests. A user who should not have access must be denied even when calling an API directly.

## 9. Implementation workflow

Work in these phases:

1. Audit the existing architecture and identify reusable components.
2. Propose the authorization architecture and ER diagram.
3. Define permission naming, scope and ownership rules.
4. Design database schema and migrations.
5. Implement backend authorization services and reusable checks.
6. Implement API middleware and protected oRPC procedures.
7. Implement organization management UI.
8. Implement project management UI.
9. Implement role and permission management UI.
10. Add audit logging and invitation workflows.
11. Add comprehensive automated tests.
12. Run type checks, lint, tests and production build.

After presenting the plan, proceed with implementation in manageable phases. Do not stop after creating a design document. If a decision could cause data loss, weaken security or require a product decision, explain it and ask before proceeding.

## 10. Completion report

At completion, provide:

- Database schema overview.
- ER diagram.
- Authorization and permission architecture.
- Implemented features.
- New or changed files.
- Database migration instructions.
- Tests run and their results.
- Type-check, lint and build results.
- Security limitations or unresolved decisions.

Do not claim a test or check passed unless it was actually run.

---

## Step 3 — Create a reusable custom ECC skill

Create a custom skill named:

`organization-rbac-architecture`

Its purpose is to give Claude Code reusable guidance whenever it works on multi-tenancy, organizations, project ownership, roles, permissions or authorization.

### Prompt to create the custom skill

Use this prompt with Claude Code:

> Create a reusable ECC skill named `organization-rbac-architecture`.
>
> The skill must guide future implementation and review of multi-tenant authorization systems with three separate scopes:
>
> 1. Platform scope: Platform Owner, Super Admin and other explicitly permissioned platform roles.
> 2. Organization scope: Organization Owner, Organization Admin, custom roles and organization members.
> 3. Project scope: Project Owner, Project Manager, custom roles and project members.
>
> Include guidance for:
>
> - Tenant isolation and organization-scoped data access.
> - Project-to-organization ownership and scope validation.
> - Role and permission schema design.
> - Granular permission naming such as `projects.update` and `members.invite`.
> - Role assignments at platform, organization and project scope.
> - Multiple organizations per user and different roles in each.
> - Custom roles and permission management.
> - Deny-by-default authorization.
> - Backend authorization as the security boundary.
> - Frontend permission-aware navigation and controls.
> - Secure invitations and membership lifecycle.
> - Ownership transfer and last-owner protection.
> - Audit logging.
> - Automated authorization and tenant-isolation tests.
> - Common vulnerabilities, including IDOR and privilege escalation.
>
> Make the skill framework-aware but not tied to one stack. When a project uses Hono, Bun, PostgreSQL, Drizzle, Better Auth and oRPC, provide relevant implementation guidance while respecting the project's installed versions and conventions.
>
> Include a clear workflow: inspect the existing project, identify its current auth and data model, propose changes, implement incrementally, test both allowed and denied access, and report verification results.
>
> Follow the installed ECC skill format and place the skill in the correct project or user-level skills directory. Do not overwrite existing skills. After creating it, show the exact file path and explain how to invoke it.

### Expected skill structure

Use the directory convention supported by your installed ECC version. A typical skill may look like:

```text
organization-rbac-architecture/
└── SKILL.md
```

The `SKILL.md` should contain:

- Skill name and description.
- When to use the skill.
- Architecture principles.
- Authorization scope rules.
- Database design guidance.
- Security checklist.
- Implementation workflow.
- Testing checklist.

---

## Final architecture principles

Keep these ownership boundaries separate:

| Scope        | Owner              | Controls                           |
| ------------ | ------------------ | ---------------------------------- |
| Platform     | Platform Owner     | Entire SaaS platform               |
| Organization | Organization Owner | One organization                   |
| Project      | Project Owner      | One project within an organization |

**Important rules:**

1. A Platform Owner is not automatically the owner of every organization.
2. An Organization Owner controls their organization, not the entire platform.
3. A Project Owner controls their project within the limits of the organization.
4. A user can belong to multiple organizations with different roles.
5. A project must always belong to an organization.
6. Backend authorization is mandatory; frontend checks are only for user experience.
7. All tenant-owned data and authorization decisions must respect the active organization and project scope.

**Recommended outcome:** Build one reusable authorization layer with explicit platform, organization and project scopes, rather than separate, inconsistent permission systems for each module.
