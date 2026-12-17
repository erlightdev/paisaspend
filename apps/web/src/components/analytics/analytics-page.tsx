import { ChartPie } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function AnalyticsPage() {
	return (
		<FinancePlaceholderPage
			title="Reports & Insights"
			description="Trends and breakdowns of where your money goes."
			emptyIcon={ChartPie}
			emptyTitle="No data to analyse yet"
			emptyDescription="Charts and spending breakdowns will appear once you have some transactions."
		/>
	);
}
