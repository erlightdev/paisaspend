import { describeDevice } from "@paisaspend/auth/device";
import { Button } from "@paisaspend/ui/components/button";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Laptop, Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	Chip,
	SettingsIconTile,
	SettingsSection,
	tactile,
	WELL,
} from "@/components/settings/settings-ui";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { client } from "@/utils/orpc";

const SESSIONS_KEY = ["auth-sessions"];

const relativeTime = new Intl.RelativeTimeFormat(undefined, {
	numeric: "auto",
});

function lastUpdated(date: Date): string {
	const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
	if (!Number.isFinite(minutes)) return "Last refreshed unknown";
	if (Math.abs(minutes) < 1) return "Refreshed just now";
	if (Math.abs(minutes) < 60)
		return `Refreshed ${relativeTime.format(minutes, "minute")}`;
	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24)
		return `Refreshed ${relativeTime.format(hours, "hour")}`;
	return `Refreshed ${relativeTime.format(Math.round(hours / 24), "day")}`;
}

class SessionRequestError extends Error {
	constructor(
		message: string,
		readonly code?: string,
	) {
		super(message);
	}
}

async function unwrap<T>(
	promise: Promise<{
		data: T | null;
		error: Parameters<typeof authErrorMessage>[0] | null;
	}>,
): Promise<T> {
	const { data, error } = await promise;
	if (error) throw new SessionRequestError(authErrorMessage(error), error.code);
	return data as T;
}

const PAGE_SIZE = 10;

export function SessionsCard() {
	const queryClient = useQueryClient();
	const [page, setPage] = useState(0);
	const { data: current } = authClient.useSession();
	const currentId = current?.session.id;

	const sessionsQuery = useQuery({
		queryKey: [...SESSIONS_KEY, currentId],
		queryFn: () => client.account.sessions(),
		enabled: !!currentId,
		meta: { handlesError: true },
	});

	const revoke = useMutation({
		mutationFn: async (id: string) => {
			const result = await client.account.revokeSession({ id });
			if (!result.revoked)
				throw new Error("Couldn’t sign out that session. Try again.");
		},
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
		if (a.id === currentId) return -1;
		if (b.id === currentId) return 1;
		return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
	});
	const otherCount = sessions.filter((s) => s.id !== currentId).length;
	const pageCount = Math.max(1, Math.ceil(sessions.length / PAGE_SIZE));
	// Clamp, so signing out the last session on a page doesn't strand you on an empty one.
	const currentPage = Math.min(page, pageCount - 1);
	const pageSessions = sessions.slice(
		currentPage * PAGE_SIZE,
		(currentPage + 1) * PAGE_SIZE,
	);

	return (
		<SettingsSection
			aside={
				!sessionsQuery.isError && otherCount > 1 ? (
					<Button
						type="button"
						size="sm"
						className={cn(tactile("soft"), "h-9 px-3.5 text-xs")}
						disabled={revokeOthers.isPending || revoke.isPending || !currentId}
						onClick={() => revokeOthers.mutate()}
					>
						{revokeOthers.isPending
							? "Signing out…"
							: `Sign out ${otherCount} other devices`}
					</Button>
				) : null
			}
		>
			<div className="grid gap-4">
				{sessionsQuery.isPending ? (
					<div className="grid gap-3" aria-busy="true">
						<Skeleton className="h-16 rounded-2xl" />
						<Skeleton className="h-16 rounded-2xl" />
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
				) : sessions.length === 0 ? (
					<p className="text-muted-foreground text-sm">
						No active sessions found. Try refreshing this page.
					</p>
				) : (
					<ul className="grid gap-2">
						{pageSessions.map((s) => {
							const isCurrent = s.id === currentId;
							const device = describeDevice(s.userAgent);
							const Icon = /iOS|Android|app/.test(device) ? Smartphone : Laptop;
							return (
								<li
									key={s.id}
									className={cn(
										WELL,
										"flex flex-wrap items-center justify-between gap-3 px-4 py-3",
									)}
								>
									<div className="flex min-w-0 items-center gap-3">
										<SettingsIconTile>
											<Icon />
										</SettingsIconTile>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2 text-sm font-bold">
												{device}
												{isCurrent ? (
													<Chip>
														<span
															aria-hidden="true"
															className="bg-lime size-1.5 rounded-full"
														/>
														This device
													</Chip>
												) : null}
											</div>
											<div className="text-muted-foreground mt-0.5 text-xs">
												{[
													isCurrent
														? "Active now"
														: lastUpdated(new Date(s.updatedAt)),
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
											size="sm"
											className={cn(tactile("soft"), "h-9 px-3.5 text-xs")}
											disabled={
												revoke.isPending || revokeOthers.isPending || !currentId
											}
											onClick={() => revoke.mutate(s.id)}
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
				{!sessionsQuery.isError && pageCount > 1 ? (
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
			</div>
		</SettingsSection>
	);
}
