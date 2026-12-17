import { ORPCError } from "@orpc/server";
import { user } from "@paisaspend/db/schema/auth";
import { eq } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";
import { recordAuditLog } from "../rbac/audit";
import {
	buildDefaultOrgName,
	MAX_ORG_SLUG_LENGTH,
	MIN_ORG_SLUG_LENGTH,
	ORG_SLUG_REGEX,
} from "../rbac/org-policy";
import { createOwnedOrganizationInTx } from "../rbac/org-slug";

export const onboardingRouter = {
	complete: protectedProcedure
		.input(
			z.object({
				firstName: z.string().trim().min(1, "First name is required.").max(60),
				lastName: z.string().trim().min(1, "Last name is required.").max(60),
				gender: z.enum(["male", "female", "other"]).nullable().optional(),
				organizationName: z.string().trim().min(2).max(80).optional(),
				organizationSlug: z
					.string()
					.trim()
					.toLowerCase()
					.min(MIN_ORG_SLUG_LENGTH)
					.max(MAX_ORG_SLUG_LENGTH)
					.regex(
						ORG_SLUG_REGEX,
						"Slug may only contain lowercase letters, numbers, and hyphens.",
					),
			}),
		)
		.handler(async ({ context, input }) => {
			const now = new Date();
			const fullName = `${input.firstName} ${input.lastName}`.trim();
			const resolvedOrgName =
				input.organizationName ||
				buildDefaultOrgName(input.firstName, input.lastName);

			return context.db.transaction(async (tx) => {
				const [currentUser] = await tx
					.select({
						id: user.id,
						onboardingCompletedAt: user.onboardingCompletedAt,
					})
					.from(user)
					.where(eq(user.id, context.user.id))
					.limit(1);

				if (!currentUser) {
					throw new ORPCError("NOT_FOUND", {
						message: "User account not found.",
					});
				}

				if (currentUser.onboardingCompletedAt) {
					return {
						completed: true,
						organization: null,
					};
				}

				await tx
					.update(user)
					.set({
						firstName: input.firstName,
						lastName: input.lastName,
						name: fullName,
						gender: input.gender ?? null,
						onboardingCompletedAt: now,
					})
					.where(eq(user.id, context.user.id));

				const createdOrg = await createOwnedOrganizationInTx(tx, {
					userId: context.user.id,
					sessionId: context.session.session.id,
					name: resolvedOrgName,
					slug: input.organizationSlug,
					now,
					metadata: { onboarding: true },
					requestMeta: context.requestMeta,
				});

				await recordAuditLog(tx, {
					actorUserId: context.user.id,
					scope: "organization",
					organizationId: createdOrg.id,
					action: "user.onboarding.completed",
					targetType: "user",
					targetId: context.user.id,
					metadata: {
						organizationId: createdOrg.id,
						organizationSlug: createdOrg.slug,
						genderProvided: Boolean(input.gender),
					},
					ipAddress: context.requestMeta?.ipAddress,
					userAgent: context.requestMeta?.userAgent,
				});

				return {
					completed: true,
					organization: createdOrg,
				};
			});
		}),
};
