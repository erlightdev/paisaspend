import type { LinkProps } from "@tanstack/react-router";
import {
	Bell,
	KeyRound,
	Laptop,
	LifeBuoy,
	type LucideIcon,
	ShieldCheck,
	Tags,
	UserRound,
} from "lucide-react";

import {
	type AdminRouteId,
	getAdminRoutes,
	type RbacContextData,
} from "@/components/rbac/types";

export type SettingsNavItem = {
	id: string;
	label: string;
	to: NonNullable<LinkProps["to"]>;
	icon: LucideIcon;
};

export type SettingsNavSection = {
	id: string;
	label: string;
	items: SettingsNavItem[];
};

export const SETTINGS_ROOT = "/app/settings";

const ACCOUNT_ITEMS: SettingsNavItem[] = [
	{
		id: "profile",
		label: "Profile",
		to: "/app/settings/profile",
		icon: UserRound,
	},
	{
		id: "security",
		label: "Security",
		to: "/app/settings/security",
		icon: ShieldCheck,
	},
	{
		id: "two-factor",
		label: "Two-factor",
		to: "/app/settings/two-factor",
		icon: KeyRound,
	},
	{
		id: "sessions",
		label: "Sessions",
		to: "/app/settings/sessions",
		icon: Laptop,
	},
	{
		id: "notifications",
		label: "Notifications",
		to: "/app/settings/notifications",
		icon: Bell,
	},
	{
		id: "categories",
		label: "Categories",
		to: "/app/settings/categories",
		icon: Tags,
	},
];

/** Admin pages that live inside Settings. Projects stays in the main sidebar. */
const ORGANIZATION_IDS: AdminRouteId[] = [
	"overview",
	"settings",
	"members",
	"roles",
];
const PLATFORM_IDS: AdminRouteId[] = ["platform"];

/** Last group: help and support. */
const SUPPORT_ITEMS: SettingsNavItem[] = [
	{
		id: "help",
		label: "Help & Support",
		to: "/app/settings/help",
		icon: LifeBuoy,
	},
];

/**
 * Settings sections for the current user. Account is always present;
 * Organization and Platform only list the admin pages the user's
 * permissions allow, and disappear when none do.
 */
export function getSettingsSections(
	rbac: RbacContextData | undefined,
): SettingsNavSection[] {
	const admin = getAdminRoutes(rbac);
	const pick = (ids: AdminRouteId[]): SettingsNavItem[] =>
		ids.flatMap((id) => {
			const route = admin.find((r) => r.id === id);
			return route
				? [{ id: route.id, label: route.label, to: route.to, icon: route.icon }]
				: [];
		});

	return [
		{ id: "account", label: "Account", items: ACCOUNT_ITEMS },
		{
			id: "organization",
			label: "Organization",
			items: pick(ORGANIZATION_IDS),
		},
		{ id: "platform", label: "Platform", items: pick(PLATFORM_IDS) },
		{ id: "support", label: "Support", items: SUPPORT_ITEMS },
	].filter((section) => section.items.length > 0);
}

/** True for every page that renders inside the Settings shell. */
export function isSettingsPath(pathname: string): boolean {
	const path = pathname.replace(/\/+$/, "");
	return (
		path === SETTINGS_ROOT ||
		path.startsWith(`${SETTINGS_ROOT}/`) ||
		(path.startsWith("/app/admin") && path !== "/app/admin/projects")
	);
}
