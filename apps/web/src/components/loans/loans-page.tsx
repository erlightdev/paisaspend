import { HandCoins } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function LoansPage() {
	return (
		<FinancePlaceholderPage
			title="Loans"
			description="Money you've lent or borrowed, and what's still owed."
			emptyIcon={HandCoins}
			emptyTitle="No loans yet"
			emptyDescription="Loans you track, given or taken, will appear here with their balances."
		/>
	);
}
