import { describeDevice } from "@paisaspend/auth/device";
import { Button } from "@paisaspend/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@paisaspend/ui/components/card";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Laptop, Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/rbac/status-badge";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

const SESSIONS_KEY = ["auth-sessions"];

const relativeTime = new Intl.RelativeTimeFormat(undefined, {
	numeric: "auto",
});

function lastActive(date: Date): string {
	const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
	if (Math.abs(minutes) < 1) return "Active now";
	if (Math.abs(minutes) < 60)
		return `Active ${relativeTime.format(minutes, "minute")}`;
	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24)
		return `Active ${relativeTime.format(hours, "hour")}`;
	return `Active ${relativeTime.format(Math.round(hours / 24), "day")}`;
}

async function unwrap<T>(
	promise: Promise<{
		data: T | null;
		error: Parameters<typeof authErrorMessage>[0] | null;
	}>,
): Promise<T> {
	const { data, error } = await promise;
	if (error) throw new Error(authErrorMessage(error));
	return data as T;
}

const PAGE_SIZE = 10;

export function SessionsCard() {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(0);
	const { data: current } = authClient.useSession();
	const currentToken = current?.session.token;

	const sessionsQuery = useQuery({
		queryKey: SESSIONS_KEY,
		queryFn: () => unwrap(authClient.listSessions()),
	});

	const revoke = useMutation({
		mutationFn: (token: string) => unwrap(authClient.revokeSession({ token })),
		onSuccess: () => {
			toast.success("Signed out of that device.");
			queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
		},
		onError: (err) => toast.error(err.message),
	});

	const revokeOthers = useMutation({
		mutationFn: () => unwrap(authClient.revokeOtherSessions()),
		onSuccess: () => {
			toast.success("Signed out of all other devices.");
			queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
		},
		onError: (err) => toast.error(err.message),
	});

	const sessions = [...(sessionsQuery.data ?? [])].sort((a, b) => {
		if (a.token === currentToken) return -1;
		if (b.token === currentToken) return 1;
		return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
	});
	const otherCount = sessions.filter((s) => s.token !== currentToken).length;
	const pageCount = Math.max(1, Math.ceil(sessions.length / PAGE_SIZE));
	// Clamp, so signing out the last session on a page doesn't strand you on an empty one.
	const currentPage = Math.min(page, pageCount - 1);
	const pageSessions = sessions.slice(
		currentPage * PAGE_SIZE,
		(currentPage + 1) * PAGE_SIZE,
	);

	return (
		<Card size="sm">
			<CardHeader>
				<CardTitle className="text-base">Where you’re logged in</CardTitle>
				<CardDescription>
					Sign out of any device you don’t recognise, then change your password.
				</CardDescription>
			</CardHeader>
			<CardContent className="grid gap-4">
				{sessionsQuery.isPending ? (
					<div className="grid gap-3" aria-busy="true">
						<Skeleton className="h-14 rounded-xl" />
						<Skeleton className="h-14 rounded-xl" />
					</div>
				) : sessionsQuery.isError ? (
					<p className="text-destructive text-sm">
						Couldn’t load your devices.{" "}
						<button
							type="button"
							className="cursor-pointer underline underline-offset-4"
							onClick={() => sessionsQuery.refetch()}
						>
							Try again
						</button>
					</p>
				) : (
					<ul className="divide-border divide-y">
						{pageSessions.map((s) => {
							const isCurrent = s.token === currentToken;
							const device = describeDevice(s.userAgent);
							const Icon = /iOS|Android|app/.test(device) ? Smartphone : Laptop;
							return (
								<li
									key={s.id}
									className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
								>
									<div className="flex min-w-0 items-center gap-3">
										<Icon
											className="text-muted-foreground size-5 shrink-0"
											aria-hidden="true"
										/>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2 font-semibold">
												{device}
												{isCurrent ? (
													<StatusBadge tone="active" label="This device" />
												) : null}
											</div>
											<div className="text-muted-foreground text-sm">
												{[
													isCurrent
														? "Active now"
														: lastActive(new Date(s.updatedAt)),
													s.ipAddress,
												]
													.filter(Boolean)
													.join(" · ")}
											</div>
										</div>
									</div>
									{isCurrent ? null : (
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={revoke.isPending}
											onClick={() => revoke.mutate(s.token)}
											aria-label={`Sign out ${device}`}
										>
											Sign out
										</Button>
									)}
								</li>
							);
						})}
					</ul>
				)}
				{pageCount > 1 ? (
					<nav
						aria-label="Session pages"
						className="flex items-center justify-between gap-3 text-xs"
					>
						<span className="text-muted-foreground tabular-nums">
							{currentPage * PAGE_SIZE + 1}–
							{Math.min((currentPage + 1) * PAGE_SIZE, sessions.length)} of{" "}
							{sessions.length}
						</span>
						<div className="flex items-center gap-1">
							<Button
								type="button"
								variant="ghost"
								size="xs"
								className="rounded-full"
								disabled={currentPage === 0}
								onClick={() => setPage(currentPage - 1)}
							>
								<ChevronLeft className="size-3.5" aria-hidden="true" />
								Previous
							</Button>
							<span className="text-muted-foreground px-1 tabular-nums">
								{currentPage + 1} / {pageCount}
							</span>
							<Button
								type="button"
								variant="ghost"
								size="xs"
								className="rounded-full"
								disabled={currentPage >= pageCount - 1}
								onClick={() => setPage(currentPage + 1)}
							>
								Next
								<ChevronRight className="size-3.5" aria-hidden="true" />
							</Button>
						</div>
					</nav>
				) : null}
				{otherCount > 1 ? (
					<Button
						type="button"
						variant="outline"
						className="justify-self-start"
						disabled={revokeOthers.isPending}
						onClick={() => revokeOthers.mutate()}
					>
						{revokeOthers.isPending
							? "Signing out…"
							: `Sign out of ${otherCount} other devices`}
					</Button>
				) : null}
			</CardContent>
		</Card>
	);
}
