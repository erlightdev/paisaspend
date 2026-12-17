import { ListTodo } from "lucide-react";

import { FinancePlaceholderPage } from "@/components/finance/finance-placeholder-page";

export function TasksPage() {
	return (
		<FinancePlaceholderPage
			title="Tasks"
			description="Money-related to-dos: bills to pay, transactions to review."
			emptyIcon={ListTodo}
			emptyTitle="Nothing to do yet"
			emptyDescription="Tasks like bills to pay or transactions to review will show up here."
		/>
	);
}
