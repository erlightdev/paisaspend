/**
 * Legal documents for paisaspend.com. One entry per page; the page, hub,
 * footer, sitemap and SEO tags all read from here.
 *
 * Inline links: write `[text](/path)`; the email address is linked
 * automatically. Update `LEGAL_UPDATED` whenever any text changes.
 */
export const SITE_URL = "https://paisaspend.com";
export const SUPPORT_EMAIL = "support@paisaspend.com";
export const LEGAL_UPDATED = "17 December 2026";
export const LEGAL_UPDATED_ISO = "2026-12-17";

export type LegalSection = {
	heading: string;
	paragraphs?: string[];
	items?: string[];
};

export type LegalDoc = {
	slug: string;
	title: string;
	/** Short label for the footer and hub. */
	label: string;
	/** One line for the hub card. */
	summary: string;
	/** Meta description, 120–160 characters. */
	description: string;
	sections: LegalSection[];
};

export const LEGAL_DISCLAIMER =
	"This page is provided for general information and is not legal advice. If you have a specific legal question, speak to a qualified lawyer.";

export const LEGAL_DOCS: LegalDoc[] = [
	{
		slug: "terms-of-service",
		title: "Terms of Service",
		label: "Terms of Service",
		summary: "The rules for using PaisaSpend.",
		description:
			"The terms that apply when you use PaisaSpend: your account, acceptable use, your data, limits of liability and how to contact us.",
		sections: [
			{
				heading: "Agreeing to these terms",
				paragraphs: [
					"These terms are an agreement between you and PaisaSpend (“we”, “us”) for your use of paisaspend.com and our apps (the “Service”). By creating an account or using the Service you agree to them. If you don’t agree, please don’t use the Service.",
					"You must be old enough to form a binding contract where you live, and at least 16 years old. If you use PaisaSpend for an organization, you confirm you can accept these terms for it.",
				],
			},
			{
				heading: "What PaisaSpend does",
				paragraphs: [
					"PaisaSpend is a spend tracker. It helps you record, categorise and understand your spending. It is a budgeting and information tool only.",
					"PaisaSpend is not a bank, lender, broker or financial adviser. Nothing in the Service is financial, tax, investment or legal advice, and you remain responsible for your own financial decisions. See our [Disclaimer](/legal/disclaimer).",
				],
			},
			{
				heading: "Your account",
				items: [
					"Give accurate details and keep them up to date.",
					"Keep your password and any two-factor codes safe. You are responsible for activity on your account.",
					"Tell us at support@paisaspend.com straight away if you think someone else has access.",
					"You can turn on two-factor authentication, see your signed-in devices and delete your account from Account security.",
				],
			},
			{
				heading: "Acceptable use",
				paragraphs: [
					"You agree to follow our [Acceptable Use Policy](/legal/acceptable-use-policy). In short: use the Service lawfully, don’t harm it or other people, and don’t try to get in where you aren’t allowed.",
				],
			},
			{
				heading: "Your data",
				paragraphs: [
					"You own the data you put into PaisaSpend. You give us permission to store and process it only so we can run and improve the Service for you, as described in our [Privacy Policy](/legal/privacy-policy).",
					"You can export or delete your data, and delete your account at any time. Deletion is final.",
				],
			},
			{
				heading: "Our rights",
				paragraphs: [
					"We own the Service, including its software, design, name and logo. You get a limited, personal, non-transferable right to use it under these terms. Don’t copy, resell or reverse engineer it, except where the law allows.",
					"If you send us feedback, we may use it without owing you anything.",
				],
			},
			{
				heading: "Paid plans and refunds",
				paragraphs: [
					"If we offer paid plans, the price and billing terms are shown before you pay. Refunds are covered in our [Refund Policy](/legal/refund-policy).",
				],
			},
			{
				heading: "Availability and changes",
				paragraphs: [
					"We work hard to keep PaisaSpend running, but we can’t promise it will always be available or error-free. We may change, pause or stop features. If we make a change that significantly harms you, we will give reasonable notice where we can.",
				],
			},
			{
				heading: "Suspension and ending",
				paragraphs: [
					"You can stop using the Service at any time. We may suspend or close an account that breaks these terms, puts others at risk, or is required by law. Where fair and possible we will tell you why.",
				],
			},
			{
				heading: "Disclaimers and liability",
				paragraphs: [
					"The Service is provided “as is” and “as available”. To the fullest extent the law allows, we disclaim all warranties, and we are not liable for indirect, incidental or consequential losses, lost profits or lost data.",
					"Our total liability for any claim relating to the Service is limited to the amount you paid us in the 12 months before the claim, or zero if you use the free service. Nothing here limits liability that can’t be limited by law.",
				],
			},
			{
				heading: "Changes to these terms",
				paragraphs: [
					"We may update these terms. The “Last updated” date above shows the current version. If a change is material we will tell you by email or in the app. Continuing to use the Service after a change means you accept it.",
				],
			},
			{
				heading: "Governing law and contact",
				paragraphs: [
					"These terms are governed by the laws that apply where PaisaSpend is established, and the courts there can hear disputes, unless the law of your country gives you rights that can’t be waived.",
					"Questions about these terms? Email support@paisaspend.com.",
				],
			},
		],
	},
	{
		slug: "disclaimer",
		title: "Disclaimer",
		label: "Disclaimer",
		summary: "What PaisaSpend is, and what it isn’t.",
		description:
			"PaisaSpend is a spend-tracking tool, not financial, tax or legal advice. Read what we do and don’t promise about accuracy, availability and third parties.",
		sections: [
			{
				heading: "Not financial advice",
				paragraphs: [
					"PaisaSpend is a tool for recording and understanding your spending. It is not a bank, lender, broker, accountant or financial adviser. Nothing in the app, on this website or in our emails is financial, investment, tax or legal advice.",
					"Insights, summaries, goals, streaks and categories are for information and motivation only. Make your own decisions, and speak to a qualified professional before acting on anything important.",
				],
			},
			{
				heading: "Accuracy of your data",
				paragraphs: [
					"The numbers you see depend on what you enter or sync, and on how transactions are categorised. Automatic categorisation can be wrong, and balances can be out of date or incomplete. Always check important figures against your bank or card statements, which are the official record.",
				],
			},
			{
				heading: "Availability",
				paragraphs: [
					"We work to keep PaisaSpend running, but it may be interrupted by maintenance, faults or things outside our control. We can’t promise it will always be available, secure from every threat, or free of errors.",
				],
			},
			{
				heading: "Third parties",
				paragraphs: [
					"Some features rely on other providers, such as email delivery and Google sign-in (see our [Subprocessors](/legal/subprocessors)). We aren’t responsible for their services, and links to other websites are provided for convenience, not endorsement.",
				],
			},
			{
				heading: "Limits of our responsibility",
				paragraphs: [
					"To the fullest extent the law allows, we aren’t liable for losses that come from relying on the Service or its content. This doesn’t limit any right you have that can’t be limited by law. The full terms are in our [Terms of Service](/legal/terms-of-service).",
				],
			},
			{
				heading: "Questions",
				paragraphs: [
					"If something here is unclear, email support@paisaspend.com.",
				],
			},
		],
	},
	{
		slug: "acceptable-use-policy",
		title: "Acceptable Use Policy",
		label: "Acceptable Use",
		summary: "What you can and can’t do on PaisaSpend.",
		description:
			"The rules for using PaisaSpend safely and fairly: what’s allowed, what’s banned, and how we handle misuse.",
		sections: [
			{
				heading: "Why this policy exists",
				paragraphs: [
					"PaisaSpend should be safe and reliable for everyone. This policy lists behaviour that isn’t allowed. It forms part of our [Terms of Service](/legal/terms-of-service).",
				],
			},
			{
				heading: "You must not",
				items: [
					"Break any law or regulation, or help someone else do so.",
					"Use the Service for fraud, money laundering or to hide the source of money.",
					"Access an account, device or data that isn’t yours, or try to guess or steal passwords, codes or sessions.",
					"Probe, scan or test our systems for weaknesses, or bypass security or rate limits, without our written permission.",
					"Send spam or bulk, unsolicited or misleading messages through the Service, including by abusing login, code or invite emails.",
					"Upload malware, or anything designed to damage or overload the Service.",
					"Use bots, scrapers or automated tools to collect data or create accounts at scale.",
					"Copy, resell or reverse engineer the Service, except where the law allows.",
					"Impersonate another person or organization, or give false details.",
					"Harass, threaten or abuse other people, including people in shared organizations.",
				],
			},
			{
				heading: "Organizations and shared workspaces",
				paragraphs: [
					"Owners and admins of an organization are responsible for how its members use PaisaSpend. Only invite people who are allowed to see the data in the workspace.",
				],
			},
			{
				heading: "Reporting a problem",
				paragraphs: [
					"If you see misuse, or you find a security issue, email support@paisaspend.com. Please give us reasonable time to fix a vulnerability before you share it publicly. See our [Security Overview](/legal/security-overview).",
				],
			},
			{
				heading: "What we may do",
				paragraphs: [
					"If you break this policy we may remove content, limit features, suspend or close your account, and report illegal activity to the authorities. We try to be proportionate, and to explain our decision, but serious or repeated misuse may mean we act without notice.",
				],
			},
		],
	},
	{
		slug: "privacy-policy",
		title: "Privacy Policy",
		label: "Privacy Policy",
		summary: "What we collect, why, and the choices you have.",
		description:
			"How PaisaSpend collects, uses, shares and protects your personal information, and the choices and rights you have over it.",
		sections: [
			{
				heading: "Who we are",
				paragraphs: [
					"PaisaSpend (“we”, “us”) runs paisaspend.com and the PaisaSpend apps. We decide how and why your personal information is used, so we are the “controller” of it. Contact us at support@paisaspend.com.",
				],
			},
			{
				heading: "What we collect",
				items: [
					"Account details: your name, email address and a securely hashed password (we never store your password in plain text). If you sign in with Google, we receive your name, email and profile image from Google.",
					"Profile and workspace details you give us: first and last name, gender (if you choose to share it), organization name and members.",
					"Your spending data: the transactions, categories and notes you add or sync.",
					"Security details: two-factor secrets and backup codes (stored protected), when you accepted our terms, and a log of security events such as logins, password changes and failed logins.",
					"Device and usage data: IP address, browser and device type, and the time of each session, so we can show your signed-in devices and protect your account.",
					"Messages: when you contact support, we keep your message and our reply.",
				],
			},
			{
				heading: "How we use it",
				items: [
					"To provide, secure and support the Service.",
					"To send emails you need: login codes, login links, password resets, security alerts and account notices.",
					"To detect and prevent fraud, abuse and unauthorised access.",
					"To understand how the Service is used, and to fix and improve it.",
					"To meet our legal duties.",
				],
			},
			{
				heading: "Why we’re allowed to (legal bases)",
				paragraphs: [
					"Where privacy law requires a legal basis, we rely on: performing our contract with you (running your account), our legitimate interests (security, fraud prevention and improving the Service), your consent (where we ask for it, and you can withdraw it), and legal obligations.",
				],
			},
			{
				heading: "No ads, no selling",
				paragraphs: [
					"We don’t show ads and we don’t sell your personal information. We don’t share it for other companies’ advertising.",
				],
			},
			{
				heading: "Who we share it with",
				paragraphs: [
					"Only with service providers who help us run PaisaSpend, under contract and only for our purposes. They are listed on our [Subprocessors](/legal/subprocessors) page. We may also share information if the law requires it, to protect people’s safety or our rights, or in a merger or sale of the business (we will tell you first).",
				],
			},
			{
				heading: "How long we keep it",
				paragraphs: [
					"We keep your information while your account is open. When you delete your account we delete or anonymise your personal data, except what we must keep for legal, security or accounting reasons, and backups that expire on a regular cycle. Security logs are kept for a limited period.",
				],
			},
			{
				heading: "Your choices and rights",
				paragraphs: [
					"Depending on where you live, you may have the right to access, correct, delete or export your information, to object to or restrict some uses, and to complain to your local privacy regulator. You can manage much of this yourself in the app, including deleting your account from Account security. For anything else, email support@paisaspend.com and we will reply within a reasonable time.",
				],
			},
			{
				heading: "Security",
				paragraphs: [
					"We use safeguards such as encrypted connections, hashed passwords, optional two-factor authentication, rate limiting and access controls. No system is perfectly secure. Read more in our [Security Overview](/legal/security-overview).",
				],
			},
			{
				heading: "International transfers",
				paragraphs: [
					"Our providers may process information in other countries. Where required, we use appropriate safeguards for those transfers.",
				],
			},
			{
				heading: "Children",
				paragraphs: [
					"PaisaSpend is not for children under 16, and we don’t knowingly collect their information. If you think a child has given us information, email us and we will delete it.",
				],
			},
			{
				heading: "Cookies",
				paragraphs: [
					"We use a small number of cookies and similar storage. See our [Cookie Policy](/legal/cookie-policy).",
				],
			},
			{
				heading: "Changes to this policy",
				paragraphs: [
					"We may update this policy. The “Last updated” date shows the current version, and we will tell you about important changes.",
				],
			},
		],
	},
	{
		slug: "cookie-policy",
		title: "Cookie Policy",
		label: "Cookie Policy",
		summary: "The cookies and local storage we use.",
		description:
			"The few cookies and browser storage PaisaSpend uses to keep you signed in, protect your account and remember your theme. No advertising cookies.",
		sections: [
			{
				heading: "What are cookies?",
				paragraphs: [
					"Cookies are small files a website saves in your browser. Similar technologies, like local storage, work in the same way. We use them to make PaisaSpend work.",
				],
			},
			{
				heading: "What we use",
				items: [
					"Sign-in cookies (essential): keep you logged in and protect against forgery. They are set by our server and hidden from page scripts.",
					"Two-factor cookies (essential): hold a short-lived pending login while you enter your code, and, if you choose “Don’t ask again on this device”, remember that device for 30 days.",
					"Theme preference (functional): remembers light or dark mode in your browser’s local storage.",
					"App preferences (functional): remember things like which sidebar sections you opened, in local storage.",
				],
			},
			{
				heading: "What we don’t use",
				paragraphs: [
					"We don’t use advertising or cross-site tracking cookies. If we add analytics later, we will update this page and ask for consent where the law requires it.",
				],
			},
			{
				heading: "Your choices",
				paragraphs: [
					"You can block or delete cookies in your browser settings, and clear local storage. If you block essential cookies you won’t be able to log in.",
				],
			},
			{
				heading: "Questions",
				paragraphs: [
					"See our [Privacy Policy](/legal/privacy-policy), or email support@paisaspend.com.",
				],
			},
		],
	},
	{
		slug: "security-overview",
		title: "Security Overview",
		label: "Security",
		summary: "How we protect your account and data.",
		description:
			"How PaisaSpend protects your account and data: encryption, two-factor authentication, session controls, monitoring and how to report a vulnerability.",
		sections: [
			{
				heading: "Our approach",
				paragraphs: [
					"Your spending data is personal. We design PaisaSpend so that only you, and people you choose, can see it. This page describes the main protections in place today. It is a summary, not a guarantee.",
				],
			},
			{
				heading: "Protecting your account",
				items: [
					"Passwords are stored as one-way hashes, never in plain text.",
					"Optional two-factor authentication with an authenticator app, plus single-use backup codes.",
					"Email codes and login links expire in minutes, and work only once.",
					"Password resets sign you out everywhere, and we email you whenever your password changes.",
					"We email you when a new device logs in, and you can sign out any device from Account security.",
					"Deleting an account must be confirmed from your email, so a stolen session alone can’t delete it.",
				],
			},
			{
				heading: "Protecting data",
				items: [
					"Connections to PaisaSpend use encryption in transit (HTTPS).",
					"Access to data is checked on the server on every request, using role-based permissions for organizations and projects.",
					"Sign-up, login and reset forms give the same answer for registered and unregistered emails, so they can’t be used to find out who has an account.",
				],
			},
			{
				heading: "Monitoring and limits",
				items: [
					"Login, password, two-factor and other security events are written to an audit log.",
					"Rate limits slow down password guessing and email abuse.",
				],
			},
			{
				heading: "Your part",
				items: [
					"Use a long, unique password and turn on two-factor authentication.",
					"Keep your email account secure, since it can reset your password.",
					"Sign out of devices you don’t use.",
				],
			},
			{
				heading: "Report a vulnerability",
				paragraphs: [
					"If you find a security problem, email support@paisaspend.com with the details and steps to reproduce it. Please don’t access other people’s data, and give us reasonable time to fix the issue before telling anyone else. We appreciate responsible reports.",
				],
			},
		],
	},
	{
		slug: "data-processing-agreement",
		title: "Data Processing Agreement",
		label: "DPA",
		summary: "How we process data on behalf of organizations.",
		description:
			"PaisaSpend’s Data Processing Agreement: how we process personal data for organizations, security measures, subprocessors, and your rights as a customer.",
		sections: [
			{
				heading: "Scope",
				paragraphs: [
					"This agreement applies when an organization uses PaisaSpend and we process personal data on its behalf. In that case the organization is the “controller” and PaisaSpend is the “processor”. It supplements our [Terms of Service](/legal/terms-of-service) and [Privacy Policy](/legal/privacy-policy).",
				],
			},
			{
				heading: "Details of processing",
				items: [
					"Subject and purpose: providing the PaisaSpend Service to the organization.",
					"Duration: for as long as the organization has an account, plus any short period needed to delete data.",
					"Types of data: account and profile details, spending data and notes, and security and usage logs.",
					"People concerned: the organization’s members and anyone whose information they add.",
				],
			},
			{
				heading: "Our commitments as processor",
				items: [
					"We process personal data only on the organization’s documented instructions, including these terms and its use of the Service, unless the law requires otherwise.",
					"People allowed to access the data are bound by confidentiality.",
					"We apply the security measures in our [Security Overview](/legal/security-overview).",
					"We use only the subprocessors on our [Subprocessors](/legal/subprocessors) page, under written terms with equivalent protections, and we stay responsible for them.",
					"We help the organization respond to requests from people exercising their data rights, as far as we reasonably can.",
					"We tell the organization without undue delay after we become aware of a personal data breach affecting its data.",
					"When the organization ends its account, we delete or return its personal data, unless the law requires us to keep it.",
					"We make information available to show compliance, and allow reasonable audits with notice, no more than once a year unless a breach has occurred.",
				],
			},
			{
				heading: "Controller’s responsibilities",
				paragraphs: [
					"The organization confirms it has a lawful basis for the data it puts into PaisaSpend, and that its instructions comply with the law.",
				],
			},
			{
				heading: "International transfers",
				paragraphs: [
					"Where personal data is transferred across borders, we use the safeguards that the applicable law requires, such as standard contractual clauses.",
				],
			},
			{
				heading: "Signing a copy",
				paragraphs: [
					"These terms apply automatically when you use PaisaSpend for an organization. If you need a signed copy, email support@paisaspend.com.",
				],
			},
		],
	},
	{
		slug: "subprocessors",
		title: "Subprocessors",
		label: "Subprocessors",
		summary: "The providers that help us run PaisaSpend.",
		description:
			"The third-party providers PaisaSpend uses to run the service, what each one does, and what data they handle. Updated when providers change.",
		sections: [
			{
				heading: "What is a subprocessor?",
				paragraphs: [
					"A subprocessor is a third-party provider we use that may handle personal information on our behalf. Each is bound by a written agreement and may use the data only to provide its service to us.",
				],
			},
			{
				heading: "Current subprocessors",
				items: [
					"Hostinger: sends our emails (login codes, login links, password resets and alerts). Handles your email address and the content of those messages.",
					"Google (sign-in): lets you sign in with Google, only if you choose to. Handles your name, email address and profile image.",
					"Cloud hosting and database providers: run the PaisaSpend application and store its data. Handle the data you store in PaisaSpend.",
				],
			},
			{
				heading: "Changes to this list",
				paragraphs: [
					"We update this page before adding or replacing a subprocessor that handles personal data. Organizations that need advance notice can email support@paisaspend.com to ask to be told, and may object on reasonable data protection grounds.",
				],
			},
			{
				heading: "Related",
				paragraphs: [
					"See our [Privacy Policy](/legal/privacy-policy) and [Data Processing Agreement](/legal/data-processing-agreement).",
				],
			},
		],
	},
	{
		slug: "refund-policy",
		title: "Refund Policy",
		label: "Refund Policy",
		summary: "When and how you can get your money back.",
		description:
			"PaisaSpend’s refund policy: when refunds are available for paid plans, how to ask for one, and how long it takes. Free use is always free.",
		sections: [
			{
				heading: "Free use",
				paragraphs: [
					"PaisaSpend’s free features cost nothing, so there is nothing to refund. You are never charged unless you choose a paid plan and confirm the price first.",
				],
			},
			{
				heading: "Paid plans",
				paragraphs: [
					"If you buy a paid plan, you can ask for a full refund within 14 days of your first payment, no questions asked. After that, payments for a period you have already used are generally not refunded, but you can cancel at any time and keep access until the end of the period you paid for.",
				],
			},
			{
				heading: "When we may refund after 14 days",
				items: [
					"You were charged by mistake, or charged twice.",
					"A serious fault on our side stopped you using the Service for a significant time.",
					"The law where you live gives you a right to a refund.",
				],
			},
			{
				heading: "How to ask",
				paragraphs: [
					"Email support@paisaspend.com from your account email with the date and amount of the payment. We aim to reply within 3 business days.",
				],
			},
			{
				heading: "How refunds are paid",
				paragraphs: [
					"Approved refunds go back to the original payment method. Banks and card providers can take 5 to 10 business days to show the money.",
				],
			},
			{
				heading: "Your legal rights",
				paragraphs: [
					"This policy doesn’t limit any rights you have under consumer protection law. See also our [Terms of Service](/legal/terms-of-service).",
				],
			},
		],
	},
];

export function getLegalDoc(slug: string): LegalDoc | undefined {
	return LEGAL_DOCS.find((doc) => doc.slug === slug);
}

export function legalPath(slug: string): string {
	return `/legal/${slug}`;
}
