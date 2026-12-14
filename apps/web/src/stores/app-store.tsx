import {
	createStore,
	createStoreContext,
	type Store,
	useSelector,
} from "@tanstack/react-store";
import z from "zod";

export type AuditViewScope = "organization" | "platform";
export type MembersSubTab = "members" | "invitations";
export type PlatformSubTab = "orgs" | "users" | "sessions";
export type RbacRoleScope = "platform" | "organization" | "project";

export interface AppUiState {
	hydrated: boolean;
	sidebarOpen: boolean;
	adminMenuOpen: boolean;
	activeOrganizationId: string | null;
	selectedProjectIdByOrg: Record<string, string>;
	selectedRoleIdByScope: Record<string, string>;
	rolesScope: RbacRoleScope;
	membersSubTab: MembersSubTab;
	platformTab: PlatformSubTab;
	auditScope: AuditViewScope;
	auditFilter: string;
	lastAppPath: string;
}

const STORAGE_KEY = "paisaspend:app-ui";

const PersistedUiSchema = z.object({
	sidebarOpen: z.boolean().optional(),
	adminMenuOpen: z.boolean().optional(),
	activeOrganizationId: z.string().nullable().optional(),
	selectedProjectIdByOrg: z.record(z.string(), z.string()).optional(),
	selectedRoleIdByScope: z.record(z.string(), z.string()).optional(),
	rolesScope: z.enum(["platform", "organization", "project"]).optional(),
	membersSubTab: z.enum(["members", "invitations"]).optional(),
	platformTab: z.enum(["orgs", "users", "sessions"]).optional(),
	auditScope: z.enum(["organization", "platform"]).optional(),
	lastAppPath: z.string().optional(),
});

function createInitialState(): AppUiState {
	return {
		hydrated: false,
		sidebarOpen: true,
		adminMenuOpen: true,
		activeOrganizationId: null,
		selectedProjectIdByOrg: {},
		selectedRoleIdByScope: {},
		rolesScope: "organization",
		membersSubTab: "members",
		platformTab: "orgs",
		auditScope: "organization",
		auditFilter: "",
		lastAppPath: "/app/user",
	};
}

function saveToStorage(state: AppUiState) {
	if (typeof window === "undefined") return;
	try {
		const payload: z.infer<typeof PersistedUiSchema> = {
			sidebarOpen: state.sidebarOpen,
			adminMenuOpen: state.adminMenuOpen,
			activeOrganizationId: state.activeOrganizationId,
			selectedProjectIdByOrg: state.selectedProjectIdByOrg,
			selectedRoleIdByScope: state.selectedRoleIdByScope,
			rolesScope: state.rolesScope,
			membersSubTab: state.membersSubTab,
			platformTab: state.platformTab,
			auditScope: state.auditScope,
			lastAppPath: state.lastAppPath,
		};
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
	} catch {
		// Ignore storage quota or private browsing errors.
	}
}

export function createAppStore() {
	return createStore(createInitialState(), ({ setState, get }) => {
		const updateAndPersist = (updater: (prev: AppUiState) => AppUiState) => {
			setState((prev) => {
				const next = updater(prev);
				saveToStorage(next);
				return next;
			});
		};

		return {
			hydrate: () => {
				if (typeof window === "undefined" || get().hydrated) return;
				try {
					const raw = window.localStorage.getItem(STORAGE_KEY);
					if (!raw) {
						setState((prev) => ({ ...prev, hydrated: true }));
						return;
					}
					const parsed = PersistedUiSchema.safeParse(JSON.parse(raw));
					if (!parsed.success) {
						setState((prev) => ({ ...prev, hydrated: true }));
						return;
					}
					setState((prev) => ({
						...prev,
						...parsed.data,
						hydrated: true,
					}));
				} catch {
					setState((prev) => ({ ...prev, hydrated: true }));
				}
			},

			setSidebarOpen: (open: boolean) => {
				updateAndPersist((prev) =>
					prev.sidebarOpen === open ? prev : { ...prev, sidebarOpen: open },
				);
			},

			setAdminMenuOpen: (open: boolean) => {
				updateAndPersist((prev) =>
					prev.adminMenuOpen === open ? prev : { ...prev, adminMenuOpen: open },
				);
			},

			syncActiveOrganization: (orgId: string | null) => {
				updateAndPersist((prev) =>
					prev.activeOrganizationId === orgId
						? prev
						: { ...prev, activeOrganizationId: orgId },
				);
			},

			setSelectedProject: (orgId: string, projectId: string | null) => {
				updateAndPersist((prev) => {
					const current = prev.selectedProjectIdByOrg[orgId];
					if (projectId === null) {
						if (current === undefined) return prev;
						const nextMap = { ...prev.selectedProjectIdByOrg };
						delete nextMap[orgId];
						return { ...prev, selectedProjectIdByOrg: nextMap };
					}
					if (current === projectId) return prev;
					return {
						...prev,
						selectedProjectIdByOrg: {
							...prev.selectedProjectIdByOrg,
							[orgId]: projectId,
						},
					};
				});
			},

			setSelectedRole: (scopeKey: string, roleId: string | null) => {
				updateAndPersist((prev) => {
					const current = prev.selectedRoleIdByScope[scopeKey];
					if (roleId === null) {
						if (current === undefined) return prev;
						const nextMap = { ...prev.selectedRoleIdByScope };
						delete nextMap[scopeKey];
						return { ...prev, selectedRoleIdByScope: nextMap };
					}
					if (current === roleId) return prev;
					return {
						...prev,
						selectedRoleIdByScope: {
							...prev.selectedRoleIdByScope,
							[scopeKey]: roleId,
						},
					};
				});
			},

			setRolesScope: (rolesScope: RbacRoleScope) => {
				updateAndPersist((prev) =>
					prev.rolesScope === rolesScope ? prev : { ...prev, rolesScope },
				);
			},

			setMembersSubTab: (membersSubTab: MembersSubTab) => {
				updateAndPersist((prev) =>
					prev.membersSubTab === membersSubTab
						? prev
						: { ...prev, membersSubTab },
				);
			},

			setPlatformTab: (platformTab: PlatformSubTab) => {
				updateAndPersist((prev) =>
					prev.platformTab === platformTab ? prev : { ...prev, platformTab },
				);
			},

			setAuditScope: (auditScope: AuditViewScope) => {
				updateAndPersist((prev) =>
					prev.auditScope === auditScope ? prev : { ...prev, auditScope },
				);
			},

			setAuditFilter: (auditFilter: string) => {
				setState((prev) =>
					prev.auditFilter === auditFilter ? prev : { ...prev, auditFilter },
				);
			},

			setLastAppPath: (path: string) => {
				updateAndPersist((prev) =>
					prev.lastAppPath === path ? prev : { ...prev, lastAppPath: path },
				);
			},

			resetSessionState: () => {
				updateAndPersist((prev) => ({
					...createInitialState(),
					hydrated: prev.hydrated,
					sidebarOpen: prev.sidebarOpen,
					adminMenuOpen: prev.adminMenuOpen,
				}));
			},
		};
	});
}

export type AppStore = ReturnType<typeof createAppStore>;

// Separate client singleton ensures SSR requests never leak state across users.
let clientStore: AppStore | null = null;

export function getClientAppStore(): AppStore {
	if (!clientStore) {
		clientStore = createAppStore();
	}
	return clientStore;
}

const { StoreProvider, useStoreContext } = createStoreContext<{
	appStore: AppStore;
}>();

export const AppStoreProvider = StoreProvider;

export function useAppStore(): Store<
	AppUiState,
	AppStore extends Store<AppUiState, infer TActions> ? TActions : never
> {
	return useStoreContext().appStore;
}

export function useAppSelector<TSelected>(
	selector: (state: AppUiState) => TSelected,
): TSelected {
	const { appStore } = useStoreContext();
	return useSelector(appStore, selector);
}
