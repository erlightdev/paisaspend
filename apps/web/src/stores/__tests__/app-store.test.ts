/// <reference types="bun" />
import { describe, expect, test } from "bun:test";

import { createAppStore } from "../app-store";

describe("createAppStore", () => {
	test("initializes deterministic SSR-safe defaults and toggles sidebar state", () => {
		const store = createAppStore();
		expect(store.get().sidebarOpen).toBe(true);
		expect(store.get().adminMenuOpen).toBe(true);
		expect(store.get().hydrated).toBe(false);

		store.actions.setSidebarOpen(false);
		store.actions.setAdminMenuOpen(false);

		expect(store.get().sidebarOpen).toBe(false);
		expect(store.get().adminMenuOpen).toBe(false);
	});

	test("tracks project, role, and subtab state scoped per organization/scope", () => {
		const store = createAppStore();

		store.actions.syncActiveOrganization("org_1");
		store.actions.setSelectedProject("org_1", "proj_a");
		store.actions.setSelectedProject("org_2", "proj_b");
		store.actions.setRolesScope("project");
		store.actions.setSelectedRole("project:org_1", "role_custom");
		store.actions.setMembersSubTab("invitations");
		store.actions.setPlatformTab("users");
		store.actions.setAuditScope("platform");
		store.actions.setAuditFilter("role.created");

		expect(store.get().selectedProjectIdByOrg).toEqual({
			org_1: "proj_a",
			org_2: "proj_b",
		});
		expect(store.get().selectedRoleIdByScope["project:org_1"]).toBe(
			"role_custom",
		);
		expect(store.get().membersSubTab).toBe("invitations");
		expect(store.get().platformTab).toBe("users");
		expect(store.get().auditScope).toBe("platform");
		expect(store.get().auditFilter).toBe("role.created");

		store.actions.setSelectedProject("org_1", null);
		store.actions.setSelectedRole("project:org_1", null);
		expect(store.get().selectedProjectIdByOrg.org_1).toBeUndefined();
		expect(store.get().selectedRoleIdByScope["project:org_1"]).toBeUndefined();
	});

	test("resetSessionState clears tenant selections while keeping UI layout preferences", () => {
		const store = createAppStore();

		store.actions.setSidebarOpen(false);
		store.actions.syncActiveOrganization("org_1");
		store.actions.setSelectedProject("org_1", "proj_1");
		store.actions.setAuditFilter("member");

		store.actions.resetSessionState();

		expect(store.get().sidebarOpen).toBe(false);
		expect(store.get().activeOrganizationId).toBeNull();
		expect(store.get().selectedProjectIdByOrg).toEqual({});
		expect(store.get().auditFilter).toBe("");
	});
});
