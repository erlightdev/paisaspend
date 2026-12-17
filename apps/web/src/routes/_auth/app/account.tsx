import { createFileRoute, redirect } from "@tanstack/react-router";
import z from "zod";

// Account security moved into Settings. Emails and the deletion flow still
// link here, so forward them (with any ?error=) to the new page.
export const Route = createFileRoute("/_auth/app/account")({
	validateSearch: z.object({ error: z.string().optional() }),
	beforeLoad: ({ search }) => {
		throw redirect({ to: "/app/settings/security", search, replace: true });
	},
});
