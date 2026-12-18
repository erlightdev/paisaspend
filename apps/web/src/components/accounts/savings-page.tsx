import { PiggyBank } from "lucide-react";

import { PanelEmptyState } from "@/components/rbac/panel-state";

export function SavingsPage() {
	return (
		<PanelEmptyState
			icon={PiggyBank}
			title="No savings accounts yet"
			description="Savings accounts you add will show their balance here."
		/>
	);
}
