import { createFileRoute } from "@tanstack/react-router";

import { LegalHub } from "@/components/legal/legal-page";
import { legalHubHead } from "@/components/legal/legal-seo";

export const Route = createFileRoute("/legal/")({
	head: () => legalHubHead(),
	component: LegalHub,
});
