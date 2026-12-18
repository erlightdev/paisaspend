import { CreditCard } from "lucide-react";

import { PanelEmptyState } from "@/components/rbac/panel-state";

export function CardsPage() {
	return (
		<PanelEmptyState
			icon={CreditCard}
			title="No cards linked"
			description="Add a credit or debit card to see its balance and spending here."
		/>
	);
}
