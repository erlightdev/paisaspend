import { buttonVariants } from "@paisaspend/ui/components/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import z from "zod";

import { AuthShell, AuthSwitchLink } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

/**
 * Landing page for the emailed reset link. Better Auth checks the token and
 * redirects here with ?token=... when it is valid, or ?error=INVALID_TOKEN when
 * it is expired or already used.
 */
export const Route = createFileRoute("/_guest/reset-password")({
	validateSearch: z.object({
		token: z.string().optional(),
		error: z.string().optional(),
	}),
	head: () => ({
		meta: [
			{ title: "Reset password · PaisaSpend" },
			// The URL carries a one-time token; keep it out of search indexes and
			// out of the Referer header sent to other sites.
			{ name: "robots", content: "noindex" },
			{ name: "referrer", content: "no-referrer" },
		],
	}),
	component: ResetPasswordPage,
});

function ResetPasswordPage() {
	const { token: tokenFromUrl, error } = Route.useSearch();
	const navigate = Route.useNavigate();
	// Hold the token in memory and strip it from the address bar and history.
	const [token] = useState(tokenFromUrl);
	const [invalid, setInvalid] = useState(Boolean(error) || !tokenFromUrl);

	useEffect(() => {
		if (tokenFromUrl || error) navigate({ search: {}, replace: true });
	}, [tokenFromUrl, error, navigate]);

	if (invalid || !token) {
		return (
			<AuthShell
				title="Link expired"
				subtitle="This reset link is invalid, expired or already used."
				showSocialAuth={false}
				footer={
					<>
						Remembered it? <AuthSwitchLink to="/login">Log in</AuthSwitchLink>
					</>
				}
			>
				<Link
					to="/forgot-password"
					className={buttonVariants({ variant: "gold", className: "w-full" })}
				>
					Send a new link
				</Link>
			</AuthShell>
		);
	}

	return (
		<AuthShell
			title="Choose a new password"
			subtitle="You’ll be signed out on all devices once it’s saved."
			showSocialAuth={false}
			footer={
				<>
					Remembered it? <AuthSwitchLink to="/login">Log in</AuthSwitchLink>
				</>
			}
		>
			<ResetPasswordForm
				token={token}
				onInvalidToken={() => setInvalid(true)}
			/>
		</AuthShell>
	);
}
