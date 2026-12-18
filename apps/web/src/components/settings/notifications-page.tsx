import { Switch } from "@paisaspend/ui/components/motion/switch";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Briefcase,
	Lock,
	type LucideIcon,
	ShieldAlert,
	Sparkles,
	Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import {
	BENTO,
	IconTile,
	SettingsPage,
	SettingsPageHeader,
	type Tint,
	WELL,
} from "@/components/settings/settings-ui";
import { orpc } from "@/utils/orpc";

type NotificationKey =
	| "weeklySummary"
	| "billReminders"
	| "budgetAlerts"
	| "workspaceActivity"
	| "productUpdates";

const GROUPS: {
	title: string;
	icon: LucideIcon;
	tint: Tint;
	rows: { key: NotificationKey; label: string; description: string }[];
}[] = [
	{
		title: "Money",
		icon: Wallet,
		tint: "lime",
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
		icon: Briefcase,
		tint: "gold",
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
		icon: Sparkles,
		tint: "violet",
		rows: [
			{
				key: "productUpdates",
				label: "Product updates",
				description: "New features and tips, about once a month.",
			},
		],
	},
];

// The beUI switch in lime when on.
const SWITCH_CLASSES = "[&_button[data-state=checked]]:bg-lime";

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
		<li
			className={cn(
				WELL,
				"flex items-center justify-between gap-4 px-3.5 py-3",
			)}
		>
			<div className="min-w-0">
				<p className="flex items-center gap-1.5 text-sm font-bold">{label}</p>
				<p className="text-muted-foreground mt-0.5 text-xs leading-snug text-pretty">
					{description}
				</p>
			</div>
			{children}
		</li>
	);
}

function GroupCard({
	title,
	icon: Icon,
	tint,
	children,
}: {
	title: string;
	icon: LucideIcon;
	tint: Tint;
	children: ReactNode;
}) {
	return (
		<section className={cn(BENTO, "grid gap-3 p-5")}>
			<div className="flex items-center gap-3">
				<IconTile tint={tint}>
					<Icon />
				</IconTile>
				<h3 className="font-heading text-base font-bold">{title}</h3>
			</div>
			<ul className="grid gap-2">{children}</ul>
		</section>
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
		<SettingsPage>
			<SettingsPageHeader
				title="Notifications"
				description="Emails we send you. Changes save as you go."
			/>

			{prefsQuery.isLoading ? (
				<div className="grid gap-3" aria-busy="true">
					<Skeleton className="h-36 rounded-2xl" />
					<Skeleton className="h-64 rounded-2xl" />
				</div>
			) : (
				<div className="grid gap-3">
					<GroupCard title="Security" icon={ShieldAlert} tint="pink">
						<Row
							label={
								<>
									Security alerts
									<Lock
										className="text-muted-foreground size-3.5"
										aria-hidden="true"
									/>
								</>
							}
							description="New log-ins, password and 2FA changes."
						>
							<Switch
								checked
								disabled
								onCheckedChange={() => {}}
								ariaLabel="Security alerts (always on)"
								className={SWITCH_CLASSES}
							/>
						</Row>
					</GroupCard>
					{GROUPS.map((group) => (
						<GroupCard
							key={group.title}
							title={group.title}
							icon={group.icon}
							tint={group.tint}
						>
							{group.rows.map((row) => (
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
							))}
						</GroupCard>
					))}
				</div>
			)}
		</SettingsPage>
	);
}
