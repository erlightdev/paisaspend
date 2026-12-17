import { createFileRoute, Outlet } from "@tanstack/react-router";

import { SettingsShell } from "@/components/settings/settings-shell";

export const Route = createFileRoute("/_auth/app/settings")({
	component: SettingsLayout,
});

function SettingsLayout() {
	return (
		<SettingsShell>
			<Outlet />
		</SettingsShell>
	);
}
