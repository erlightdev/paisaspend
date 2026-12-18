import { Landmark } from "lucide-react";

import { PanelEmptyState } from "@/components/rbac/panel-state";

export function BanksPage() {
	return (
		<PanelEmptyState
			icon={Landmark}
			title="No banks linked"
			description="Link a bank account to see its balance and activity here."
		/>
	);
}
