import {
	invitation,
	member,
	organization,
	user,
} from "@paisaspend/db/schema/auth";
import { supportSessions } from "@paisaspend/db/schema/rbac";
import { and, eq, gt, sql } from "drizzle-orm";

import { protectedProcedure } from "../index";
import {
	ORG_ADMIN_CAPABLE_PERMISSIONS,
	PERMISSION_CATALOG,
	PLATFORM_ADMIN_CAPABLE_PERMISSIONS,
} from "../rbac/catalog";
import {
	getOrganizationAuthorization,
	getPlatformAuthorization,
} from "../rbac/evaluator";

export const rbacRouter = {
	context: protectedProcedure.handler(async ({ context }) => {
		const userId = context.user.id;
		const [platformAuth, [userProfile]] = await Promise.all([
			getPlatformAuthorization(context.db, userId),
			context.db
				.select({
					firstName: user.firstName,
					lastName: user.lastName,
					gender: user.gender,
					onboardingCompletedAt: user.onboardingCompletedAt,
				})
				.from(user)
				.where(eq(user.id, userId))
				.limit(1),
		]);

		const memberships = await context.db
			.select({
				memberId: member.id,
				memberStatus: member.status,
				organizationId: organization.id,
				name: organization.name,
				slug: organization.slug,
				logo: organization.logo,
				organizationStatus: organization.status,
				createdByUserId: organization.createdByUserId,
				createdAt: organization.createdAt,
				slugUpdatedAt: organization.slugUpdatedAt,
			})
			.from(member)
			.innerJoin(organization, eq(member.organizationId, organization.id))
			.where(eq(member.userId, userId));

		const organizations = await Promise.all(
			memberships.map(async (m) => {
				const authz = await getOrganizationAuthorization(
					context.db,
					userId,
					m.organizationId,
				);
				const permissions = authz ? [...authz.permissions] : [];
				const canAccessAdmin = permissions.some((p) =>
					(ORG_ADMIN_CAPABLE_PERMISSIONS as readonly string[]).includes(p),
				);
				return {
					id: m.organizationId,
					name: m.name,
					slug: m.slug,
					logo: m.logo,
					status: m.organizationStatus,
					memberStatus: m.memberStatus,
					roleSlugs: authz?.roleSlugs ?? [],
					permissions,
					isOrganizationOwner: authz?.isOrganizationOwner ?? false,
					isOrganizationCreator: m.createdByUserId === userId,
					createdAt: m.createdAt,
					slugUpdatedAt: m.slugUpdatedAt,
					canAccessAdmin,
					isSupportSession: false,
				};
			}),
		);

		// Include active support sessions if user has platform.support.access
		const activeSupportSessions = platformAuth.permissions.has(
			"platform.support.access",
		)
			? await context.db
					.select({
						id: supportSessions.id,
						organizationId: supportSessions.organizationId,
						reason: supportSessions.reason,
						expiresAt: supportSessions.expiresAt,
						orgName: organization.name,
						orgSlug: organization.slug,
						orgLogo: organization.logo,
						orgStatus: organization.status,
					})
					.from(supportSessions)
					.innerJoin(
						organization,
						eq(supportSessions.organizationId, organization.id),
					)
					.where(
						and(
							eq(supportSessions.platformUserId, userId),
							eq(supportSessions.status, "active"),
							gt(supportSessions.expiresAt, new Date()),
						),
					)
			: [];

		for (const ss of activeSupportSessions) {
			if (!organizations.some((o) => o.id === ss.organizationId)) {
				const authz = await getOrganizationAuthorization(
					context.db,
					userId,
					ss.organizationId,
				);
				organizations.push({
					id: ss.organizationId,
					name: ss.orgName,
					slug: ss.orgSlug,
					logo: ss.orgLogo,
					status: ss.orgStatus,
					memberStatus: null as unknown as "active",
					roleSlugs: authz?.roleSlugs ?? ["platform_support_session"],
					permissions: authz ? [...authz.permissions] : [],
					isOrganizationOwner: false,
					isOrganizationCreator: false,
					createdAt: null as unknown as Date,
					slugUpdatedAt: null,
					canAccessAdmin: true,
					isSupportSession: true,
				});
			}
		}

		const sessionOrgId =
			(context.session.session as { activeOrganizationId?: string | null })
				.activeOrganizationId ?? null;

		const resolvedActiveOrg =
			organizations.find((o) => o.id === sessionOrgId) ??
			organizations.find((o) => o.memberStatus === "active") ??
			organizations[0] ??
			null;

		const pendingInvitations = await context.db
			.select({
				id: invitation.id,
				organizationId: invitation.organizationId,
				organizationName: organization.name,
				organizationSlug: organization.slug,
				email: invitation.email,
				role: invitation.role,
				expiresAt: invitation.expiresAt,
				createdAt: invitation.createdAt,
				inviterName: user.name,
			})
			.from(invitation)
			.innerJoin(organization, eq(invitation.organizationId, organization.id))
			.innerJoin(user, eq(invitation.inviterId, user.id))
			.where(
				and(
					eq(sql`lower(${invitation.email})`, context.user.email.toLowerCase()),
					eq(invitation.status, "pending"),
					gt(invitation.expiresAt, new Date()),
				),
			);

		const platformPermissions = [...platformAuth.permissions];
		const canAccessPlatformAdmin = platformPermissions.some((p) =>
			(PLATFORM_ADMIN_CAPABLE_PERMISSIONS as readonly string[]).includes(p),
		);
		const canAccessAdmin =
			canAccessPlatformAdmin || organizations.some((org) => org.canAccessAdmin);

		const activeSupportSession =
			resolvedActiveOrg &&
			activeSupportSessions.find(
				(s) => s.organizationId === resolvedActiveOrg.id,
			);

		return {
			user: {
				id: context.user.id,
				name: context.user.name,
				firstName: userProfile?.firstName ?? null,
				lastName: userProfile?.lastName ?? null,
				gender: userProfile?.gender ?? null,
				onboardingCompletedAt: userProfile?.onboardingCompletedAt ?? null,
				email: context.user.email,
				role: context.user.role,
			},
			platform: {
				roleIds: platformAuth.roleIds,
				roleSlugs: platformAuth.roleSlugs,
				permissions: platformPermissions,
				isPlatformOwner: platformAuth.isPlatformOwner,
				canAccessPlatformAdmin,
			},
			activeOrganization: resolvedActiveOrg,
			activeSupportSession: activeSupportSession ?? null,
			organizations,
			pendingInvitations,
			canAccessAdmin,
			permissionCatalog: PERMISSION_CATALOG,
		};
	}),
};
