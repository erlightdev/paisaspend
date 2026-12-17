import { TrendingUp } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function InvestmentsPage() {
	return (
		<FinancePlaceholderPage
			title="Investments"
			description="Your investment accounts and holdings."
			emptyIcon={TrendingUp}
			emptyTitle="No investments yet"
			emptyDescription="Investment accounts you add will show their value here."
		/>
	);
}
