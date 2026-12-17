import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address, kept so existing links still work. */
export const Route = createFileRoute("/terms")({
	beforeLoad: () => {
		throw redirect({
			to: "/legal/$slug",
			params: { slug: "terms-of-service" },
			statusCode: 301,
		});
	},
});
