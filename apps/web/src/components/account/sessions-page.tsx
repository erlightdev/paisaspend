import { SessionsCard } from "@/components/account/sessions-card";
import {
	SettingsPage,
	SettingsPageHeader,
} from "@/components/settings/settings-ui";

export function SessionsPage() {
	return (
		<SettingsPage>
			<SettingsPageHeader
				title="Sessions"
				description="Sign out any device you don’t recognise, then change your password. Tabs in one browser profile share a session."
			/>
			<SessionsCard />
		</SettingsPage>
	);
}
