import { createORPCClient, ORPCError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import type { AppRouterClient } from "@paisaspend/api/routers/index";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { ENV } from "../env";

/** Auth failures are final: retrying them only repeats the same 401/403. */
function isAuthError(error: unknown): boolean {
	return (
		error instanceof ORPCError &&
		(error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN")
	);
}

export function createQueryClient() {
	return new QueryClient({
		queryCache: new QueryCache({
			onError: (error, query) => {
				if (query.meta?.handlesError) return;
				// A signed-out request is handled by the route guards; a toast
				// with a retry button would only invite another 401.
				if (error instanceof ORPCError && error.code === "UNAUTHORIZED") {
					return;
				}
				toast.error(`Error: ${error.message}`, {
					action: {
						label: "retry",
						onClick: () => {
							query.invalidate();
						},
					},
				});
			},
		}),
		defaultOptions: {
			queries: {
				staleTime: 60 * 1000,
				retry: (failureCount, error) => !isAuthError(error) && failureCount < 3,
			},
		},
	});
}

const link = new RPCLink({
	url: `${ENV.VITE_SERVER_URL.replace(/\/$/, "")}/rpc`,
	fetch(url, options) {
		return fetch(url, {
			...options,
			credentials: "include",
		});
	},
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
