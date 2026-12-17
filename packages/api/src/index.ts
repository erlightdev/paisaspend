import { ORPCError, os } from "@orpc/server";
import { user } from "@paisaspend/db/schema/auth";
import { eq } from "drizzle-orm";
import type { Context } from "./context";
import {
	ensureRbacSeeded,
	syncPlatformOwnerIfConfigured,
} from "./rbac/bootstrap";
import { isUserBanned } from "./rbac/evaluator";

export const o = os.$context<Context>();

export const publicProcedure = o;

const requireAuth = o.middleware(async ({ context, next }) => {
	if (!context.session?.user) {
		throw new ORPCError("UNAUTHORIZED");
	}

	await ensureRbacSeeded(context.db);

	const [freshUser] = await context.db
		.select({
			id: user.id,
			email: user.email,
			name: user.name,
			role: user.role,
			banned: user.banned,
			banReason: user.banReason,
			banExpires: user.banExpires,
		})
		.from(user)
		.where(eq(user.id, context.session.user.id))
		.limit(1);

	if (!freshUser || isUserBanned(freshUser)) {
		throw new ORPCError("FORBIDDEN", {
			message: freshUser?.banReason || "Your account has been suspended.",
		});
	}

	await syncPlatformOwnerIfConfigured(
		context.db,
		freshUser,
		context.requestMeta?.platformOwnerEmail,
	);

	return next({
		context: {
			session: context.session,
			user: freshUser,
		},
	});
});

export const protectedProcedure = publicProcedure.use(requireAuth);
