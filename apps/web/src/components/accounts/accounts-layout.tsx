import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { Outlet, useLocation, useNavigate } from "@tanstack/react-router";

import { ACCOUNT_ITEMS } from "@/components/finance/finance-nav-items";

/**
 * Accounts page: one heading, tabs for Cards, Banks and Savings. Each tab is its own route, so links and refreshes keep it.
 */
export function AccountsLayout() {
	const navigate = useNavigate();
	const pathname = useLocation({ select: (l) => l.pathname });
	const active =
		ACCOUNT_ITEMS.find((item) => pathname.startsWith(item.to))?.id ??
		ACCOUNT_ITEMS[0].id;

	return (
		<div className="grid gap-5">
			<header className="grid gap-1">
				<h1 className="text-2xl font-extrabold tracking-tight">Accounts</h1>
				<p className="text-muted-foreground text-pretty">
					Your cards, bank accounts and savings.
				</p>
			</header>
			<Tabs
				value={active}
				onValueChange={(id) => {
					const item = ACCOUNT_ITEMS.find((i) => i.id === id);
					if (item) navigate({ to: item.to });
				}}
				variant="segment"
			>
				<TabsList
					aria-label="Account types"
					className="bg-muted w-fit rounded-xl p-1"
				>
					{ACCOUNT_ITEMS.map((item) => {
						const Icon = item.icon;
						return (
							<TabsTrigger
								key={item.id}
								value={item.id}
								icon={
									<Icon className={item.iconClassName} aria-hidden="true" />
								}
								className="rounded-lg px-3 py-1.5 text-xs font-semibold"
								indicatorClassName="rounded-lg"
							>
								{item.label}
							</TabsTrigger>
						);
					})}
				</TabsList>
			</Tabs>
			<Outlet />
		</div>
	);
}
