import { account, user } from "@paisaspend/db/schema/auth";
import { and, eq, isNotNull } from "drizzle-orm";

import { protectedProcedure } from "../index";
import { getAccountDeletionBlockers } from "../rbac/account-deletion";

/** The signed-in user's own account settings. */
export const accountRouter = {
	overview: protectedProcedure.handler(async ({ context }) => {
		const [credential] = await context.db
			.select({ id: account.id })
			.from(account)
			.where(
				and(
					eq(account.userId, context.user.id),
					eq(account.providerId, "credential"),
					isNotNull(account.password),
				),
			)
			.limit(1);

		const [twoFactorRow] = await context.db
			.select({ enabled: user.twoFactorEnabled })
			.from(user)
			.where(eq(user.id, context.user.id))
			.limit(1);

		const linked = await context.db
			.select({ providerId: account.providerId })
			.from(account)
			.where(eq(account.userId, context.user.id));

		return {
			email: context.user.email,
			twoFactorEnabled: Boolean(twoFactorRow?.enabled),
			hasPassword: Boolean(credential),
			providers: [...new Set(linked.map((a) => a.providerId))],
			deletionBlockers: await getAccountDeletionBlockers(
				context.db,
				context.user.id,
			),
		};
	}),
};
