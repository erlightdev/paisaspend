import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address, kept so existing links still work. */
export const Route = createFileRoute("/privacy")({
	beforeLoad: () => {
		throw redirect({
			to: "/legal/$slug",
			params: { slug: "privacy-policy" },
			statusCode: 301,
		});
	},
});
