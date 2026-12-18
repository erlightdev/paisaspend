import {
	AnimatedSidebarGroup,
	AnimatedSidebarGroupContent,
	AnimatedSidebarGroupLabel,
	AnimatedSidebarMenu,
	AnimatedSidebarMenuButton,
	AnimatedSidebarMenuItem,
} from "@paisaspend/ui/components/motion/animated-sidebar";
import { cn } from "@paisaspend/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";

import { type FinanceNavItem, normalizePath } from "./finance-nav-items";

/** A labelled group of plain nav rows, used for "Accounts" and "Planning". */
export function FinanceNavGroup({
	label,
	items,
	pathname,
}: {
	label: string;
	items: FinanceNavItem[];
	pathname: string;
}) {
	const navigate = useNavigate();
	const path = normalizePath(pathname);

	return (
		<AnimatedSidebarGroup className="py-0.5">
			<AnimatedSidebarGroupLabel className="mb-0 h-5 text-xs font-medium tracking-normal normal-case group-data-[state=collapsed]/sidebar:mb-0 group-data-[state=collapsed]/sidebar:h-0">
				{label}
			</AnimatedSidebarGroupLabel>
			<AnimatedSidebarGroupContent>
				<AnimatedSidebarMenu>
					{items.map((item) => {
						const Icon = item.icon;
						return (
							<AnimatedSidebarMenuItem key={item.id}>
								<AnimatedSidebarMenuButton
									icon={<Icon className={cn("size-4", item.iconClassName)} />}
									isActive={path === item.to}
									onSelect={() => navigate({ to: item.to })}
								>
									{item.label}
								</AnimatedSidebarMenuButton>
							</AnimatedSidebarMenuItem>
						);
					})}
				</AnimatedSidebarMenu>
			</AnimatedSidebarGroupContent>
		</AnimatedSidebarGroup>
	);
}
