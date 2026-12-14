import { buttonVariants } from "@paisaspend/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@paisaspend/ui/components/motion/dropdown-menu";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	ChevronDown,
	LayoutDashboard,
	LogOut,
	ShieldCheck,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";

export default function UserMenu() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const appStore = useAppStore();
	const { data: session, isPending } = authClient.useSession();
	const rbacQuery = useQuery({
		...orpc.rbac.context.queryOptions(),
		enabled: Boolean(session),
	});

	if (isPending) {
		return <Skeleton className="h-10 w-20 rounded-md" />;
	}

	if (!session) {
		return (
			<Link
				to="/login"
				className={buttonVariants({ variant: "outline", size: "sm" })}
			>
				Log in
			</Link>
		);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger>
				<button
					type="button"
					className={buttonVariants({
						variant: "outline",
						size: "sm",
						className: "group",
					})}
				>
					<span>{session.user.name}</span>
					<ChevronDown
						aria-hidden="true"
						className="text-muted-foreground size-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180"
					/>
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="bg-card w-60">
				<DropdownMenuLabel className="grid gap-0.5">
					<span className="text-foreground font-semibold">My Account</span>
					<span className="truncate">{session.user.email}</span>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={() => navigate({ to: "/app/user" })}>
					<LayoutDashboard aria-hidden="true" />
					User Dashboard
				</DropdownMenuItem>
				{rbacQuery.data?.canAccessAdmin && (
					<DropdownMenuItem onSelect={() => navigate({ to: "/app/admin" })}>
						<ShieldCheck aria-hidden="true" />
						Admin Dashboard
					</DropdownMenuItem>
				)}
				<DropdownMenuSeparator />
				<DropdownMenuItem
					tone="destructive"
					onSelect={() => {
						authClient.signOut({
							fetchOptions: {
								onSuccess: () => {
									appStore.actions.resetSessionState();
									queryClient.clear();
									navigate({
										to: "/",
									});
								},
							},
						});
					}}
				>
					<LogOut aria-hidden="true" />
					Sign Out
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
