import { cn } from "@paisaspend/ui/lib/utils";
import {
	AlertTriangle,
	CheckCircle2,
	Clock,
	Lock,
	ShieldAlert,
	ShieldCheck,
} from "lucide-react";

type BadgeTone =
	| "active"
	| "suspended"
	| "archived"
	| "pending"
	| "system"
	| "support"
	| "neutral";

const toneStyles: Record<BadgeTone, string> = {
	active:
		"border-success/30 bg-success/12 text-success dark:border-lime/30 dark:bg-lime/15 dark:text-lime",
	suspended:
		"border-destructive/30 bg-destructive/10 text-destructive dark:border-destructive/40",
	archived: "border-border bg-muted text-muted-foreground",
	pending:
		"border-gold/50 bg-gold/25 text-ink dark:border-gold/40 dark:bg-gold/20 dark:text-gold",
	system: "border-border bg-secondary text-secondary-foreground",
	support:
		"border-ink/20 bg-gold text-ink dark:border-gold/40 dark:bg-gold dark:text-ink",
	neutral: "border-border bg-card text-foreground",
};

const toneIcons: Record<BadgeTone, typeof CheckCircle2> = {
	active: CheckCircle2,
	suspended: ShieldAlert,
	archived: AlertTriangle,
	pending: Clock,
	system: Lock,
	support: ShieldCheck,
	neutral: ShieldCheck,
};

export function StatusBadge({
	tone = "neutral",
	label,
	showIcon = true,
	className,
}: {
	tone?: BadgeTone;
	label: string;
	showIcon?: boolean;
	className?: string;
}) {
	const Icon = toneIcons[tone];
	return (
		<span
			className={cn(
				"rounded-pill font-heading inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-xs font-bold capitalize",
				toneStyles[tone],
				className,
			)}
		>
			{showIcon && <Icon className="size-3 shrink-0" aria-hidden="true" />}
			<span>{label}</span>
		</span>
	);
}
