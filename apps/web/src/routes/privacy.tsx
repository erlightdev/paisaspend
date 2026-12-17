import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal/legal-page";

export const Route = createFileRoute("/privacy")({
	head: () => ({ meta: [{ title: "Privacy Policy · PaisaSpend" }] }),
	component: Page,
});

// TODO: replace with the final legal text before launch.
function Page() {
	return (
		<LegalPage title="Privacy Policy" updated="17 December 2026">
			<p>
				Our full Privacy Policy is being finalised. Questions? Email{" "}
				<a href="mailto:support@paisaspend.com">support@paisaspend.com</a>.
			</p>
		</LegalPage>
	);
}
