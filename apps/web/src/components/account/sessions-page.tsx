import { SessionsCard } from "@/components/account/sessions-card";

export function SessionsPage() {
	return (
		<div className="grid max-w-2xl gap-4">
			<div className="grid gap-1">
				<h2 className="text-2xl font-extrabold tracking-tight">Sessions</h2>
				<p className="text-muted-foreground text-sm">
					Devices you’re logged in on. Sign out any you don’t recognise.
				</p>
			</div>
			<SessionsCard />
		</div>
	);
}
