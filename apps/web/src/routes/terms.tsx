import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal/legal-page";

export const Route = createFileRoute("/terms")({
	head: () => ({ meta: [{ title: "Terms and Conditions · PaisaSpend" }] }),
	component: Page,
});

// TODO: replace with the final legal text before launch.
function Page() {
	return (
		<LegalPage title="Terms and Conditions" updated="17 December 2026">
			<p>
				The full Terms and Conditions for PaisaSpend are being finalised.
				Questions? Email{" "}
				<a href="mailto:support@paisaspend.com">support@paisaspend.com</a>.
			</p>
		</LegalPage>
	);
}
