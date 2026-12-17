import {
	LEGAL_UPDATED_ISO,
	type LegalDoc,
	legalPath,
	SITE_URL,
} from "./legal-content";

type Head = {
	meta: Record<string, string>[];
	links: Record<string, string>[];
	scripts: { type: string; children: string }[];
};

function build(options: {
	title: string;
	description: string;
	path: string;
	jsonLd: Record<string, unknown>[];
}): Head {
	const url = `${SITE_URL}${options.path}`;
	const title = `${options.title} · PaisaSpend`;
	return {
		meta: [
			{ title },
			{ name: "description", content: options.description },
			{ name: "robots", content: "index, follow" },
			{ property: "og:title", content: title },
			{ property: "og:description", content: options.description },
			{ property: "og:type", content: "article" },
			{ property: "og:url", content: url },
			{ property: "og:site_name", content: "PaisaSpend" },
			{ name: "twitter:card", content: "summary" },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: options.description },
		],
		links: [{ rel: "canonical", href: url }],
		scripts: options.jsonLd.map((data) => ({
			type: "application/ld+json",
			children: JSON.stringify(data),
		})),
	};
}

const crumb = (position: number, name: string, path?: string) => ({
	"@type": "ListItem",
	position,
	name,
	...(path ? { item: `${SITE_URL}${path}` } : {}),
});

export function legalDocHead(doc: LegalDoc): Head {
	const path = legalPath(doc.slug);
	return build({
		title: doc.title,
		description: doc.description,
		path,
		jsonLd: [
			{
				"@context": "https://schema.org",
				"@type": "WebPage",
				name: `${doc.title} · PaisaSpend`,
				description: doc.description,
				url: `${SITE_URL}${path}`,
				dateModified: LEGAL_UPDATED_ISO,
				inLanguage: "en",
				isPartOf: { "@type": "WebSite", name: "PaisaSpend", url: SITE_URL },
			},
			{
				"@context": "https://schema.org",
				"@type": "BreadcrumbList",
				itemListElement: [
					crumb(1, "Home", "/"),
					crumb(2, "Legal", "/legal"),
					crumb(3, doc.title),
				],
			},
		],
	});
}

export function legalHubHead(): Head {
	return build({
		title: "Legal",
		description:
			"PaisaSpend legal pages: Terms of Service, Privacy Policy, Cookie Policy, Acceptable Use, Security, DPA, Subprocessors and Refund Policy.",
		path: "/legal",
		jsonLd: [
			{
				"@context": "https://schema.org",
				"@type": "CollectionPage",
				name: "PaisaSpend legal",
				url: `${SITE_URL}/legal`,
				dateModified: LEGAL_UPDATED_ISO,
				isPartOf: { "@type": "WebSite", name: "PaisaSpend", url: SITE_URL },
			},
		],
	});
}
