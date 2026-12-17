import { ORPCError } from "@orpc/client";
import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

import type { orpc } from "@/utils/orpc";

/**
 * Resolves `rbac.context` before a protected route renders, clearing stale
 * queries if the active session belongs to a different user so onboarding
 * redirects run before any layout mounts.
 */
export async function ensureSessionRbacContext(
	queryClient: QueryClient,
	api: typeof orpc,
	sessionUserId: string,
) {
	const options = api.rbac.context.queryOptions();
	try {
		const cached = await queryClient.ensureQueryData(options);
		if (cached.user.id === sessionUserId) {
			return cached;
		}
		await queryClient.resetQueries();
		return await queryClient.fetchQuery(options);
	} catch (error) {
		if (error instanceof ORPCError && error.code === "UNAUTHORIZED") {
			throw redirect({ to: "/login", replace: true });
		}
		throw error;
	}
}
