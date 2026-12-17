import { CircleHelp } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function HelpCenterPage() {
	return (
		<FinancePlaceholderPage
			title="Help Center"
			description="Guides and answers for using PaisaSpend."
			emptyIcon={CircleHelp}
			emptyTitle="No help articles yet"
			emptyDescription="Guides and frequently asked questions will appear here."
		/>
	);
}
