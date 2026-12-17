import { createFileRoute, notFound } from "@tanstack/react-router";

import { getLegalDoc } from "@/components/legal/legal-content";
import { LegalDocument } from "@/components/legal/legal-page";
import { legalDocHead } from "@/components/legal/legal-seo";

/** One route serves every legal page; unknown slugs show the 404 page. */
export const Route = createFileRoute("/legal/$slug")({
	loader: ({ params }) => {
		const doc = getLegalDoc(params.slug);
		if (!doc) throw notFound();
		return { doc };
	},
	head: ({ loaderData }) => (loaderData ? legalDocHead(loaderData.doc) : {}),
	component: Page,
});

function Page() {
	const { doc } = Route.useLoaderData();
	return <LegalDocument doc={doc} />;
}
