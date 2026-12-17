import { Button } from "@paisaspend/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth/auth-shell";
import { authClient } from "@/lib/auth-client";
import { savePendingJoin } from "@/lib/pending-join";
import { orpc } from "@/utils/orpc";

const STATE_TEXT = {
	disabled: "Joining by link is turned off for this workspace.",
	expired: "This invite link has expired. Ask whoever sent it for a new one.",
	full: "This workspace has no free seats right now. Ask an admin to free one up.",
	inactive: "This workspace is no longer active.",
} as const;

export function JoinByLinkPage({ token }: { token: string }) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const session = authClient.useSession();
	const preview = useQuery({
		...orpc.inviteLinks.preview.queryOptions({ input: { token } }),
		retry: false,
	});

	const join = useMutation(
		orpc.inviteLinks.join.mutationOptions({
			onSuccess: (result) => {
				toast.success(
					result.alreadyMember
						? "You're already in this workspace."
						: `You joined ${preview.data?.organizationName ?? "the workspace"}.`,
				);
				queryClient.invalidateQueries();
				navigate({ to: "/app/user/dashboard" });
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const goToAuth = (to: "/login" | "/sign-up") => {
		savePendingJoin(token);
		navigate({ to });
	};

	if (preview.isLoading || session.isPending) {
		return (
			<AuthShell
				title="Checking your invite"
				subtitle="One moment…"
				showSocialAuth={false}
				showLegalNote={false}
			>
				<div className="bg-muted h-24 animate-pulse rounded-2xl" />
			</AuthShell>
		);
	}

	if (preview.isError || !preview.data) {
		return (
			<AuthShell
				title="Invite link not valid"
				subtitle="It may have been reset. Ask whoever sent it for a new one."
				showSocialAuth={false}
				showLegalNote={false}
			>
				<Button
					type="button"
					className="w-full rounded-full"
					onClick={() => navigate({ to: "/" })}
				>
					Go home
				</Button>
			</AuthShell>
		);
	}

	const { organizationName, roleName, state } = preview.data;
	const signedIn = Boolean(session.data);

	return (
		<AuthShell
			title={`Join ${organizationName}`}
			subtitle={
				state === "ok"
					? "You've been invited to this workspace on PaisaSpend."
					: STATE_TEXT[state]
			}
			showSocialAuth={false}
			showLegalNote={false}
		>
			<div className="grid gap-4">
				<div className="border-border flex items-center gap-3 rounded-2xl border p-4">
					<span className="bg-muted grid size-10 shrink-0 place-items-center rounded-full">
						<Building2 className="size-4" aria-hidden="true" />
					</span>
					<div className="min-w-0">
						<p className="truncate text-sm font-semibold">{organizationName}</p>
						<p className="text-muted-foreground text-xs">
							You'll join as {roleName.replace(/^Organization /, "")}
						</p>
					</div>
				</div>

				{state === "ok" && signedIn ? (
					<Button
						type="button"
						className="w-full rounded-full"
						disabled={join.isPending}
						onClick={() => join.mutate({ token })}
					>
						{join.isPending ? "Joining…" : `Join ${organizationName}`}
					</Button>
				) : null}
				{state === "ok" && !signedIn && (
					<div className="grid gap-2">
						<Button
							type="button"
							className="w-full rounded-full"
							onClick={() => goToAuth("/login")}
						>
							Log in to join
						</Button>
						<Button
							type="button"
							variant="outline"
							className="w-full rounded-full"
							onClick={() => goToAuth("/sign-up")}
						>
							Create an account
						</Button>
					</div>
				)}
				<Button
					type="button"
					variant="ghost"
					className="text-muted-foreground w-full rounded-full"
					disabled={join.isPending}
					onClick={() =>
						navigate({ to: signedIn ? "/app/user/dashboard" : "/" })
					}
				>
					{state === "ok" ? "Not now" : "Go back"}
				</Button>
			</div>
		</AuthShell>
	);
}
