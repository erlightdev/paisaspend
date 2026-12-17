import {
	AnimatedSidebarGroup,
	AnimatedSidebarGroupContent,
	AnimatedSidebarGroupLabel,
	AnimatedSidebarMenu,
	AnimatedSidebarMenuButton,
	AnimatedSidebarMenuItem,
	AnimatedSidebarMenuSub,
	AnimatedSidebarMenuSubButton,
	AnimatedSidebarMenuSubItem,
} from "@paisaspend/ui/components/motion/animated-sidebar";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { FinanceNavGroup } from "./finance-nav-group";
import {
	ACCOUNT_ITEMS,
	ALL_TRANSACTIONS_ITEM,
	FINANCE_BOTTOM_ITEMS,
	FINANCE_TOP_ITEMS,
	type FinanceNavItem,
	LOANS_ITEM,
	normalizePath,
	PLANNING_ITEMS,
	TRANSACTION_FILTER_ITEMS,
	TRANSACTIONS_GROUP_ICON,
	TRANSACTIONS_PATH,
} from "./finance-nav-items";

/**
 * User-facing finance navigation built from beUI's animated-sidebar parts:
 * Dashboard and Analytics, a collapsible Transactions item (it opens All
 * transactions; Income, Expenses, Pending and Loans sit beneath it) and Recurring Bills. The
 * active row follows the URL; the shared highlight slides between rows.
 */
export function FinanceSidebarNav({
	pathname,
	dashboardBadge = 0,
}: {
	pathname: string;
	/** Pending invitations; they are answered on the dashboard. */
	dashboardBadge?: number;
}) {
	const navigate = useNavigate();
	const path = normalizePath(pathname);
	const isTransactionsRoute =
		path === TRANSACTIONS_PATH || path.startsWith(`${TRANSACTIONS_PATH}/`);
	const [transactionsOpen, setTransactionsOpen] = useState(isTransactionsRoute);

	// Follow the URL: open on a transactions page, fold when leaving.
	useEffect(() => {
		setTransactionsOpen(isTransactionsRoute);
	}, [isTransactionsRoute]);

	const go = (item: FinanceNavItem) => () => navigate({ to: item.to });

	const topLevel = (item: FinanceNavItem) => {
		const Icon = item.icon;
		return (
			<AnimatedSidebarMenuItem key={item.id}>
				<AnimatedSidebarMenuButton
					icon={<Icon className="size-4" />}
					isActive={path === item.to}
					badge={
						item.id === "dashboard" && dashboardBadge > 0 ? (
							<span
								className="tabular-nums"
								title={`${dashboardBadge} pending invitation${dashboardBadge === 1 ? "" : "s"}`}
							>
								{dashboardBadge}
							</span>
						) : undefined
					}
					onSelect={go(item)}
				>
					{item.label}
				</AnimatedSidebarMenuButton>
			</AnimatedSidebarMenuItem>
		);
	};

	const subRow = (item: FinanceNavItem) => {
		const Icon = item.icon;
		return (
			<AnimatedSidebarMenuSubButton
				icon={<Icon className="size-3.5" />}
				isActive={path === item.to}
				badge={
					item.placeholderCount === undefined ? undefined : (
						<span title="Placeholder count until transaction data exists">
							{item.placeholderCount}
						</span>
					)
				}
				onSelect={go(item)}
			>
				{item.label}
			</AnimatedSidebarMenuSubButton>
		);
	};

	const TransactionsIcon = TRANSACTIONS_GROUP_ICON;
	const TRANSACTION_ITEMS = [...TRANSACTION_FILTER_ITEMS, LOANS_ITEM];

	return (
		<>
			<AnimatedSidebarGroup>
				<AnimatedSidebarGroupLabel className="text-xs font-medium tracking-normal normal-case group-data-[state=collapsed]/sidebar:mb-0 group-data-[state=collapsed]/sidebar:h-0">
					Money
				</AnimatedSidebarGroupLabel>
				<AnimatedSidebarGroupContent>
					<AnimatedSidebarMenu>
						{FINANCE_TOP_ITEMS.map(topLevel)}

						<AnimatedSidebarMenuItem>
							<AnimatedSidebarMenuButton
								icon={<TransactionsIcon className="size-4" />}
								// The parent is the All transactions page; it also carries the
								// highlight for a child page while the group is folded.
								isActive={
									path === ALL_TRANSACTIONS_ITEM.to ||
									(isTransactionsRoute && !transactionsOpen)
								}
								ariaExpanded={transactionsOpen}
								onSelect={() => {
									// Already on the overview: the click folds or unfolds the group.
									if (path === ALL_TRANSACTIONS_ITEM.to) {
										setTransactionsOpen((open) => !open);
										return;
									}
									setTransactionsOpen(true);
									navigate({ to: ALL_TRANSACTIONS_ITEM.to });
								}}
							>
								Transactions
							</AnimatedSidebarMenuButton>

							<AnimatedSidebarMenuSub open={transactionsOpen}>
								{TRANSACTION_ITEMS.map((item) => (
									<AnimatedSidebarMenuSubItem key={item.id}>
										{subRow(item)}
									</AnimatedSidebarMenuSubItem>
								))}
							</AnimatedSidebarMenuSub>
						</AnimatedSidebarMenuItem>

						{FINANCE_BOTTOM_ITEMS.map(topLevel)}
					</AnimatedSidebarMenu>
				</AnimatedSidebarGroupContent>
			</AnimatedSidebarGroup>

			<FinanceNavGroup
				label="Accounts"
				items={ACCOUNT_ITEMS}
				pathname={pathname}
			/>
			<FinanceNavGroup
				label="Planning"
				items={PLANNING_ITEMS}
				pathname={pathname}
			/>
		</>
	);
}
