/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";

import { PermissionMatrix } from "../permission-matrix";
import {
	hasAnyPerm,
	hasPerm,
	type PermissionCatalogItem,
	slugify,
} from "../types";

const sampleCatalog: PermissionCatalogItem[] = [
	{
		id: "organization:users.create",
		scope: "organization",
		key: "users.create",
		module: "Users",
		action: "create",
		description: "Create user",
	},
	{
		id: "organization:users.read",
		scope: "organization",
		key: "users.read",
		module: "Users",
		action: "read",
		description: "Read user",
	},
	{
		id: "organization:projects.create",
		scope: "organization",
		key: "projects.create",
		module: "Projects",
		action: "create",
		description: "Create project",
	},
	{
		id: "organization:projects.delete",
		scope: "organization",
		key: "projects.delete",
		module: "Projects",
		action: "delete",
		description: "Delete project",
	},
];

describe("PermissionMatrix UI and RBAC helpers", () => {
	test("renders modules as rows and granted/denied actions in read-only mode", () => {
		const html = renderToStaticMarkup(
			<PermissionMatrix
				scope="organization"
				catalog={sampleCatalog}
				selectedKeys={["users.read", "projects.create"]}
				caption="Test matrix"
			/>,
		);

		expect(html).toContain("Users");
		expect(html).toContain("Projects");
		expect(html).toContain("Granted: users.read");
		expect(html).toContain("Not granted: users.create");
		expect(html).toContain("Granted: projects.create");
		expect(html).toContain("Not granted: projects.delete");
	});

	test("renders editable checkboxes and marks escalated cells disabled", () => {
		const html = renderToStaticMarkup(
			<PermissionMatrix
				scope="organization"
				catalog={sampleCatalog}
				selectedKeys={["users.read"]}
				editable
				disabledKeys={new Set(["projects.delete"])}
				onToggle={() => {}}
				caption="Editable test matrix"
			/>,
		);

		expect(html).toContain('aria-label="Users Create (users.create)"');
		expect(html).toContain('aria-label="Projects Delete (projects.delete)"');
		expect(html).toContain('disabled=""');
	});

	test("permission helper functions evaluate permissions and slugs safely", () => {
		expect(hasPerm(["projects.read"], "projects.read")).toBe(true);
		expect(hasPerm(["projects.read"], "projects.delete")).toBe(false);
		expect(hasPerm(undefined, "projects.read")).toBe(false);
		expect(
			hasAnyPerm(["reports.read"], ["projects.delete", "reports.read"]),
		).toBe(true);
		expect(slugify("  Acme Finance & Ops! ")).toBe("acme-finance-ops");
	});
});
