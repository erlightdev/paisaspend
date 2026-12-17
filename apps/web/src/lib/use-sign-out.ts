import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";
import { useAppStore } from "@/stores/app-store";

/**
 * Resolves once better-auth's session store reports no user. Sign-out only
 * flags the store for a refetch, so components reading `useSession` still see
 * the old user for a moment; clearing the query cache in that window lets
 * session-gated queries refetch and fail with 401.
 */
function sessionCleared(timeoutMs = 3000): Promise<void> {
	const sessionAtom = authClient.$store.atoms.session;
	return new Promise((resolve) => {
		let unsubscribe = () => {};
		const timer = setTimeout(() => {
			unsubscribe();
			resolve();
		}, timeoutMs);
		unsubscribe = sessionAtom.subscribe((state) => {
			if (!state.isPending && !state.data) {
				clearTimeout(timer);
				queueMicrotask(() => unsubscribe());
				resolve();
			}
		});
	});
}

/**
 * Signs the user out without firing unauthenticated requests.
 *
 * Order matters. Signed-in pages keep live `rbac.context` queries; if the
 * session cookie disappears (or the cache is cleared) while they are mounted,
 * they refetch and hit the server with 401s. So:
 *   1. Go to the public home page while still signed in, which unmounts the
 *      signed-in pages. Its header reuses the cached RBAC context.
 *   2. Sign out and wait until the client session store is empty, so the
 *      header's session-gated query is disabled.
 *   3. Drop session-scoped state and cached data.
 *   4. Continue to the requested destination, if it is not home.
 */
export function useSignOut(to: "/" | "/login" = "/") {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const appStore = useAppStore();

	return async () => {
		await navigate({ to: "/", replace: true });
		await authClient.signOut();
		await sessionCleared();
		appStore.actions.resetSessionState();
		queryClient.clear();
		if (to !== "/") {
			await navigate({ to, replace: true });
		}
	};
}
