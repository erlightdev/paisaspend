import { Button } from "@paisaspend/ui/components/button";
import {
	Tabs,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { cn } from "@paisaspend/ui/lib/utils";
import {
	BookOpen,
	BriefcaseBusiness,
	Car,
	Clapperboard,
	Gift,
	HeartPulse,
	House,
	Landmark,
	type LucideIcon,
	MoreHorizontal,
	Percent,
	Plane,
	Plus,
	Receipt,
	RotateCcw,
	ShoppingBag,
	ShoppingBasket,
	Tv,
	UtensilsCrossed,
	Zap,
} from "lucide-react";
import { useState } from "react";

import {
	BENTO,
	IconTile,
	SettingsPage,
	SettingsPageHeader,
	type Tint,
	tactile,
} from "@/components/settings/settings-ui";

/*
 * Static design. The sample list below stands in for a `categories` table
 * (name, type, icon, colour, parent, workspace) until the API exists.
 */

type Category = {
	id: string;
	name: string;
	icon: LucideIcon;
	tint: Tint;
	examples: string;
	subcategories?: string[];
	custom?: boolean;
};

const EXPENSE: Category[] = [
	{
		id: "housing",
		name: "Housing",
		icon: House,
		tint: "violet",
		examples: "Rent, maintenance, repairs",
	},
	{
		id: "utilities",
		name: "Utilities",
		icon: Zap,
		tint: "gold",
		examples: "Electricity, water, gas, internet, phone",
	},
	{
		id: "transport",
		name: "Transport",
		icon: Car,
		tint: "sky",
		examples: "Fuel, parking, vehicle service",
		subcategories: ["Fuel", "Parking", "Service", "Insurance"],
	},
	{
		id: "groceries",
		name: "Groceries",
		icon: ShoppingBasket,
		tint: "lime",
		examples: "Supermarket, vegetables, milk",
	},
	{
		id: "food",
		name: "Food & dining",
		icon: UtensilsCrossed,
		tint: "orange",
		examples: "Restaurants, delivery, coffee",
	},
	{
		id: "shopping",
		name: "Shopping",
		icon: ShoppingBag,
		tint: "pink",
		examples: "Gadgets, appliances, clothes",
	},
	{
		id: "subscriptions",
		name: "Subscriptions",
		icon: Tv,
		tint: "violet",
		examples: "Netflix, ChatGPT, Spotify",
	},
	{
		id: "health",
		name: "Health",
		icon: HeartPulse,
		tint: "pink",
		examples: "Doctor, pharmacy, gym",
	},
	{
		id: "entertainment",
		name: "Entertainment",
		icon: Clapperboard,
		tint: "orange",
		examples: "Movies, events, games",
	},
	{
		id: "education",
		name: "Education",
		icon: BookOpen,
		tint: "sky",
		examples: "Courses, books, school fees",
	},
	{
		id: "travel",
		name: "Travel",
		icon: Plane,
		tint: "sky",
		examples: "Flights, hotels, trips",
	},
	{
		id: "pets",
		name: "Pets",
		icon: Gift,
		tint: "gold",
		examples: "Food, vet, grooming",
		custom: true,
	},
	{
		id: "other-expense",
		name: "Other",
		icon: Receipt,
		tint: "lime",
		examples: "Anything that doesn't fit elsewhere",
	},
];

const INCOME: Category[] = [
	{
		id: "salary",
		name: "Salary",
		icon: BriefcaseBusiness,
		tint: "lime",
		examples: "Monthly pay, bonus",
	},
	{
		id: "freelance",
		name: "Freelance",
		icon: BriefcaseBusiness,
		tint: "violet",
		examples: "Client work, side projects",
	},
	{
		id: "rent-received",
		name: "Rent received",
		icon: House,
		tint: "gold",
		examples: "Tenants, parking space",
	},
	{
		id: "interest",
		name: "Interest",
		icon: Percent,
		tint: "sky",
		examples: "Savings, fixed deposits, dividends",
	},
	{
		id: "refunds",
		name: "Refunds",
		icon: RotateCcw,
		tint: "orange",
		examples: "Returns, cashback",
	},
	{
		id: "other-income",
		name: "Other",
		icon: Landmark,
		tint: "pink",
		examples: "Gifts, sales, anything else",
	},
];

export function CategoriesPage() {
	const [type, setType] = useState<"expense" | "income">("expense");
	const list = type === "expense" ? EXPENSE : INCOME;

	return (
		<SettingsPage>
			<SettingsPageHeader
				title="Categories"
				description="Every transaction gets one. They drive Analytics and Budget limits."
			/>

			<div className="flex items-center justify-between gap-3">
				<Tabs
					value={type}
					onValueChange={(v) => setType(v as "expense" | "income")}
					variant="segment"
				>
					<TabsList
						aria-label="Category type"
						className="bg-muted rounded-xl p-1"
					>
						<TabsTrigger
							value="expense"
							className="rounded-lg px-3 py-1.5 text-xs font-semibold"
							indicatorClassName="rounded-lg"
						>
							Expenses
							<span className="text-muted-foreground ml-1 tabular-nums">
								{EXPENSE.length}
							</span>
						</TabsTrigger>
						<TabsTrigger
							value="income"
							className="rounded-lg px-3 py-1.5 text-xs font-semibold"
							indicatorClassName="rounded-lg"
						>
							Income
							<span className="text-muted-foreground ml-1 tabular-nums">
								{INCOME.length}
							</span>
						</TabsTrigger>
					</TabsList>
				</Tabs>
				<Button
					type="button"
					size="sm"
					className={cn(tactile("lime"), "h-9 px-3.5 text-xs")}
				>
					<Plus className="size-3.5" />
					New category
				</Button>
			</div>

			<section className={cn(BENTO, "p-2")}>
				<ul className="divide-border/50 grid divide-y">
					{list.map((c) => {
						const Icon = c.icon;
						return (
							<li
								key={c.id}
								className="hover:bg-muted/50 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 ease-out"
							>
								<IconTile tint={c.tint}>
									<Icon />
								</IconTile>
								<div className="min-w-0 flex-1">
									<p className="flex items-center gap-2 text-sm font-medium">
										{c.name}
										{c.custom ? (
											<span className="bg-muted text-muted-foreground rounded-full px-2 py-px text-[11px] font-medium">
												Custom
											</span>
										) : null}
									</p>
									<p className="text-muted-foreground truncate text-xs">
										{c.subcategories ? c.subcategories.join(" · ") : c.examples}
									</p>
								</div>
								<button
									type="button"
									aria-label={`Options for ${c.name}`}
									className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
								>
									<MoreHorizontal className="size-4" aria-hidden="true" />
								</button>
							</li>
						);
					})}
				</ul>
			</section>
		</SettingsPage>
	);
}
