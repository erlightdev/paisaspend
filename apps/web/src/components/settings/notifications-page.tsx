import { Switch } from "@paisaspend/ui/components/motion/switch";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

type NotificationKey =
	| "weeklySummary"
	| "billReminders"
	| "budgetAlerts"
	| "workspaceActivity"
	| "productUpdates";

const GROUPS: {
	title: string;
	rows: { key: NotificationKey; label: string; description: string }[];
}[] = [
	{
		title: "Money",
		rows: [
			{
				key: "weeklySummary",
				label: "Weekly summary",
				description: "What you spent and saved, every Monday.",
			},
			{
				key: "billReminders",
				label: "Bill reminders",
				description: "A heads-up two days before a recurring bill is due.",
			},
			{
				key: "budgetAlerts",
				label: "Budget alerts",
				description: "When a budget passes 80% and when it runs out.",
			},
		],
	},
	{
		title: "Workspace",
		rows: [
			{
				key: "workspaceActivity",
				label: "Workspace activity",
				description: "Invites, role changes and new members.",
			},
		],
	},
	{
		title: "PaisaSpend",
		rows: [
			{
				key: "productUpdates",
				label: "Product updates",
				description: "New features and tips, about once a month.",
			},
		],
	},
];

// The beUI switch at a size that sits in a compact row.
const SWITCH_CLASSES =
	"[&_button[data-state=checked]]:bg-lime [&_button]:h-6 [&_button]:w-10 [&_button>div]:size-4 [&_button>div>div]:size-4";

function Row({
	label,
	description,
	children,
}: {
	label: ReactNode;
	description: string;
	children: ReactNode;
}) {
	return (
		<li className="hover:bg-muted/30 flex items-center gap-4 px-4 py-2.5 transition-colors duration-150 ease-out">
			<div className="min-w-0 flex-1">
				<p className="flex items-center gap-1.5 text-sm font-medium">{label}</p>
				<p className="text-muted-foreground truncate text-xs">{description}</p>
			</div>
			{children}
		</li>
	);
}

function GroupLabel({ children }: { children: ReactNode }) {
	return (
		<li className="text-muted-foreground bg-muted/20 px-4 pt-3 pb-1.5 text-[11px] font-medium tracking-[0.08em] uppercase">
			{children}
		</li>
	);
}

export function NotificationsPage() {
	const queryClient = useQueryClient();
	const prefsQuery = useQuery(orpc.account.notifications.queryOptions());
	const prefsKey = orpc.account.notifications.queryKey();

	// Optimistic: the switch moves at once and rolls back if saving fails.
	const savePrefs = useMutation(
		orpc.account.updateNotifications.mutationOptions({
			onMutate: async (patch) => {
				await queryClient.cancelQueries({ queryKey: prefsKey });
				const previous = queryClient.getQueryData(prefsKey);
				queryClient.setQueryData(prefsKey, (old) =>
					old ? { ...old, ...patch } : old,
				);
				return { previous };
			},
			onError: (err, _patch, ctx) => {
				queryClient.setQueryData(prefsKey, ctx?.previous);
				toast.error(err.message);
			},
			onSuccess: (prefs) => queryClient.setQueryData(prefsKey, prefs),
		}),
	);

	return (
		<div className="grid max-w-2xl gap-4">
			<header className="flex items-end justify-between gap-3">
				<div className="grid gap-1">
					<h2 className="text-2xl font-extrabold tracking-tight">
						Notifications
					</h2>
					<p className="text-muted-foreground text-sm text-pretty">
						Choose which emails you get. Changes save as you go.
					</p>
				</div>
			</header>

			{prefsQuery.isLoading ? (
				<Skeleton className="h-80 rounded-2xl" />
			) : (
				<ul className="border-border bg-card divide-border/60 divide-y overflow-hidden rounded-2xl border">
					<GroupLabel>Security</GroupLabel>
					<Row
						label={
							<>
								Security alerts
								<Lock
									className="text-muted-foreground size-3"
									aria-hidden="true"
								/>
							</>
						}
						description="New sign-ins, password and 2FA changes. Always on."
					>
						<Switch
							checked
							disabled
							onCheckedChange={() => {}}
							ariaLabel="Security alerts (always on)"
							className={SWITCH_CLASSES}
						/>
					</Row>
					{GROUPS.map((group) => [
						<GroupLabel key={`${group.title}-label`}>{group.title}</GroupLabel>,
						...group.rows.map((row) => (
							<Row
								key={row.key}
								label={row.label}
								description={row.description}
							>
								<Switch
									checked={Boolean(prefsQuery.data?.[row.key])}
									onCheckedChange={(value) =>
										savePrefs.mutate({ [row.key]: value })
									}
									ariaLabel={row.label}
									className={SWITCH_CLASSES}
								/>
							</Row>
						)),
					])}
				</ul>
			)}
		</div>
	);
}
