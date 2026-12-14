import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";
import { hasAnyPerm, hasPerm, type RbacContextData } from "./types";

export function useAdminRbac() {
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const rbac = rbacQuery.data;
	const activeOrg = rbac?.activeOrganization ?? null;
	const orgPerms = activeOrg?.permissions ?? [];
	const platPerms = rbac?.platform.permissions ?? [];
	const isReadOnlySupport = Boolean(activeOrg?.isSupportSession);

	return {
		rbacQuery,
		rbac,
		activeOrg,
		orgPerms,
		platPerms,
		isReadOnlySupport,
		hasOrgPerm: (key: string) => hasPerm(orgPerms, key),
		hasAnyOrgPerm: (keys: readonly string[]) => hasAnyPerm(orgPerms, keys),
		hasPlatPerm: (key: string) => hasPerm(platPerms, key),
		hasAnyPlatPerm: (keys: readonly string[]) => hasAnyPerm(platPerms, keys),
	};
}

export type AdminRbacState = RbacContextData;
