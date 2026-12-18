import type { LinkProps } from "@tanstack/react-router";
import {
	ArrowLeftRight,
	CalendarClock,
	ChartPie,
	CircleHelp,
	CreditCard,
	Flag,
	Gauge,
	HandCoins,
	House,
	Inbox,
	Landmark,
	type LucideIcon,
	PiggyBank,
	ReceiptText,
	Settings,
	TrendingUp,
	Wallet,
} from "lucide-react";

export type FinanceNavItem = {
	id: string;
	label: string;
	to: NonNullable<LinkProps["to"]>;
	icon: LucideIcon;
	/**
	 * PLACEHOLDER: static count shown in the sidebar until transaction data
	 * exists. Replace with a real query result.
	 */
	placeholderCount?: number;
	/** Tints the icon, e.g. to match a mockup's per-account colour. */
	iconClassName?: string;
};

export const FINANCE_TOP_ITEMS: FinanceNavItem[] = [
	{
		id: "dashboard",
		label: "Dashboard",
		to: "/app/user/dashboard",
		icon: House,
	},
	{
		id: "analytics",
		label: "Analytics",
		to: "/app/user/analytics",
		icon: ChartPie,
	},
];

export const ALL_TRANSACTIONS_ITEM: FinanceNavItem = {
	id: "transactions",
	label: "All transactions",
	to: "/app/user/transactions",
	icon: ArrowLeftRight,
};

/** Transaction filters, listed under the Transactions parent. */
export const TRANSACTION_FILTER_ITEMS: FinanceNavItem[] = [
	{
		id: "income",
		label: "Income",
		to: "/app/user/transactions/income",
		icon: Inbox,
		placeholderCount: 0,
	},
	{
		id: "expenses",
		label: "Expenses",
		to: "/app/user/transactions/expenses",
		icon: ReceiptText,
		placeholderCount: 0,
	},
];

export const FINANCE_BOTTOM_ITEMS: FinanceNavItem[] = [
	{
		id: "loans",
		label: "Loans",
		to: "/app/user/loans",
		icon: HandCoins,
	},
	{
		id: "subscriptions",
		label: "Subscriptions",
		to: "/app/user/subscriptions",
		icon: CalendarClock,
	},
];

export const TRANSACTIONS_PATH = "/app/user/transactions";
export const TRANSACTIONS_GROUP_ICON = Wallet;

export const ACCOUNTS_PATH = "/app/user/accounts";

/** Single sidebar entry; Cards, Banks and Savings are tabs inside it. */
export const ACCOUNTS_ITEM: FinanceNavItem = {
	id: "accounts",
	label: "Accounts",
	to: "/app/user/accounts/cards",
	icon: Landmark,
};

export const INVESTMENTS_ITEM: FinanceNavItem = {
	id: "investments",
	label: "Investments",
	to: "/app/user/investments",
	icon: TrendingUp,
};

export const ACCOUNT_ITEMS: FinanceNavItem[] = [
	{
		id: "cards",
		label: "Cards",
		to: "/app/user/accounts/cards",
		icon: CreditCard,
		iconClassName: "text-violet-500",
	},
	{
		id: "banks",
		label: "Banks",
		to: "/app/user/accounts/banks",
		icon: Landmark,
		iconClassName: "text-emerald-600",
	},
	{
		id: "savings",
		label: "Savings",
		to: "/app/user/accounts/savings",
		icon: PiggyBank,
		iconClassName: "text-blue-500",
	},
];

export const PLANNING_ITEMS: FinanceNavItem[] = [
	{
		id: "goals",
		label: "Goals",
		to: "/app/user/planning/goals",
		icon: Flag,
	},
	{
		id: "budget-limits",
		label: "Budget Limits",
		to: "/app/user/planning/budget-limits",
		icon: Gauge,
	},
];

export const FOOTER_ITEMS: FinanceNavItem[] = [
	{
		id: "help-center",
		label: "Help Center",
		to: "/app/settings/help",
		icon: CircleHelp,
	},
	{
		id: "user-settings",
		label: "Settings",
		to: "/app/settings/profile",
		icon: Settings,
	},
];

const ALL_FINANCE_ITEMS = [
	...FINANCE_TOP_ITEMS,
	ALL_TRANSACTIONS_ITEM,
	...TRANSACTION_FILTER_ITEMS,
	...FINANCE_BOTTOM_ITEMS,
	...ACCOUNT_ITEMS,
	INVESTMENTS_ITEM,
	...PLANNING_ITEMS,
	...FOOTER_ITEMS,
];

/** Strips a trailing slash so "/app/user/transactions/" matches its nav item. */
export function normalizePath(pathname: string): string {
	return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

export function findFinanceNavItem(
	pathname: string,
): FinanceNavItem | undefined {
	const path = normalizePath(pathname);
	return ALL_FINANCE_ITEMS.find((item) => item.to === path);
}
