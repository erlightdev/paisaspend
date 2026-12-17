import { createFileRoute } from "@tanstack/react-router";

import { JoinByLinkPage } from "@/components/workspace/join-by-link-page";

export const Route = createFileRoute("/join/$token")({
	ssr: false,
	head: () => ({ meta: [{ title: "Join workspace · PaisaSpend" }] }),
	component: JoinRoute,
});

function JoinRoute() {
	const { token } = Route.useParams();
	return <JoinByLinkPage token={token} />;
}
