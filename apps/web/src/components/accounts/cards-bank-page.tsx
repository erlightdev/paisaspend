import { CreditCard } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function CardsBankPage() {
	return (
		<FinancePlaceholderPage
			title="Cards & Bank"
			description="Your linked bank accounts and cards."
			emptyIcon={CreditCard}
			emptyTitle="No cards or banks linked"
			emptyDescription="Link a bank account or card to see its balance and activity here."
		/>
	);
}
