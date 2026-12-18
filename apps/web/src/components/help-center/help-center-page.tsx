import { cn } from "@paisaspend/ui/lib/utils";
import { CircleHelp } from "lucide-react";

import {
	BENTO,
	IconTile,
	SettingsPage,
	SettingsPageHeader,
} from "@/components/settings/settings-ui";

export function HelpCenterPage() {
	return (
		<SettingsPage>
			<SettingsPageHeader
				title="Help & Support"
				description="Guides and answers for using PaisaSpend."
			/>
			<section
				className={cn(
					BENTO,
					"grid place-items-center gap-3 px-5 py-14 text-center",
				)}
			>
				<IconTile tint="sky" size="lg">
					<CircleHelp />
				</IconTile>
				<div className="grid gap-1">
					<h3 className="font-heading text-base font-bold">
						No help articles yet
					</h3>
					<p className="text-muted-foreground text-sm">
						Guides and frequently asked questions will appear here.
					</p>
				</div>
			</section>
		</SettingsPage>
	);
}
