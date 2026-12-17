import { Link } from "@tanstack/react-router";
import { ArrowRight, Info } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { Wrap } from "../home/wrap";
import {
	LEGAL_DISCLAIMER,
	LEGAL_DOCS,
	LEGAL_UPDATED,
	type LegalDoc,
	legalPath,
	SITE_URL,
	SUPPORT_EMAIL,
} from "./legal-content";

const LINK_CLASS = "text-foreground underline underline-offset-4";
const INLINE = /\[([^\]]+)\]\((\/[^)\s]*)\)|support@paisaspend\.com/g;

/** Turns `[text](/path)` and the support email into links. */
function Inline({ text }: { text: string }) {
	const nodes: ReactNode[] = [];
	let last = 0;
	for (const match of text.matchAll(INLINE)) {
		const index = match.index ?? 0;
		if (index > last) nodes.push(text.slice(last, index));
		if (match[1] && match[2]) {
			nodes.push(
				<Link key={index} to={match[2]} className={LINK_CLASS}>
					{match[1]}
				</Link>,
			);
		} else {
			nodes.push(
				<a key={index} href={`mailto:${SUPPORT_EMAIL}`} className={LINK_CLASS}>
					{SUPPORT_EMAIL}
				</a>,
			);
		}
		last = index + match[0].length;
	}
	if (last < text.length) nodes.push(text.slice(last));
	return <>{nodes}</>;
}

const slugify = (heading: string) =>
	heading
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

function Disclaimer() {
	return (
		<aside
			aria-label="Disclaimer"
			className="bg-muted/60 text-muted-foreground mt-6 flex gap-3 rounded-xl border p-4 text-sm leading-6"
		>
			<Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			<p>{LEGAL_DISCLAIMER}</p>
		</aside>
	);
}

/** Shared frame: same rhythm for the legal hub and each legal page. */
function Frame({ children }: { children: ReactNode }) {
	return <Wrap className="pt-10 pb-20 sm:pt-12">{children}</Wrap>;
}

/** Home / Legal / Page: one quiet line above the title. */
function Crumbs({ current }: { current?: string }) {
	const link =
		"hover:text-foreground underline-offset-4 transition-colors duration-150 ease-out hover:underline";
	return (
		<nav
			aria-label="Breadcrumb"
			className="text-muted-foreground mb-5 flex flex-wrap items-center gap-x-2 text-sm"
		>
			<Link to="/" className={link}>
				Home
			</Link>
			<span aria-hidden="true">/</span>
			{current ? (
				<>
					<Link to="/legal" className={link}>
						Legal
					</Link>
					<span aria-hidden="true">/</span>
					<span aria-current="page" className="text-foreground">
						{current}
					</span>
				</>
			) : (
				<span aria-current="page" className="text-foreground">
					Legal
				</span>
			)}
		</nav>
	);
}

/** Highlights the section currently in view. */
function useActiveSection(ids: string[]) {
	const [active, setActive] = useState(ids[0] ?? "");
	// biome-ignore lint/correctness/useExhaustiveDependencies: ids never change for a page
	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				const visible = entries
					.filter((entry) => entry.isIntersecting)
					.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
				if (visible[0]) setActive(visible[0].target.id);
			},
			{ rootMargin: "-90px 0px -65% 0px" },
		);
		for (const id of ids) {
			const el = document.getElementById(id);
			if (el) observer.observe(el);
		}
		return () => observer.disconnect();
	}, [ids.join("|")]);
	return active;
}

function SideIndex({ doc }: { doc: LegalDoc }) {
	const ids = doc.sections.map((section) => slugify(section.heading));
	const active = useActiveSection(ids);

	return (
		<nav
			aria-label="On this page"
			className="sticky top-24 hidden max-h-[calc(100svh-8rem)] self-start overflow-y-auto pr-2 lg:block"
		>
			<p className="text-muted-foreground mb-3 text-xs font-semibold tracking-[0.08em] uppercase">
				On this page
			</p>
			<ol className="grid border-l text-sm">
				{doc.sections.map((section, index) => {
					const id = ids[index];
					const isActive = id === active;
					return (
						<li key={section.heading}>
							<a
								href={`#${id}`}
								aria-current={isActive ? "location" : undefined}
								className={`-ml-px block border-l-2 py-1.5 pl-4 leading-snug transition-colors duration-150 ease-out ${
									isActive
										? "border-foreground text-foreground font-semibold"
										: "text-muted-foreground hover:text-foreground border-transparent"
								}`}
							>
								{section.heading}
							</a>
						</li>
					);
				})}
			</ol>
		</nav>
	);
}

export function LegalDocument({ doc }: { doc: LegalDoc }) {
	const others = LEGAL_DOCS.filter((d) => d.slug !== doc.slug);

	return (
		<Frame>
			<div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
				<SideIndex doc={doc} />
				<div className="max-w-3xl min-w-0">
					<Crumbs current={doc.label} />
					<article>
						<h1 className="font-heading text-4xl font-extrabold tracking-tight">
							{doc.title}
						</h1>
						<p className="text-muted-foreground mt-2 text-sm">
							Last updated <time dateTime="2026-12-17">{LEGAL_UPDATED}</time>
						</p>
						<Disclaimer />

						<nav
							aria-label="On this page"
							className="mt-8 rounded-xl border p-5 lg:hidden"
						>
							<p className="font-heading text-sm font-bold">On this page</p>
							<ol className="text-muted-foreground mt-2 grid list-decimal gap-1 pl-5 text-sm sm:grid-cols-2 sm:gap-x-8">
								{doc.sections.map((section) => (
									<li key={section.heading}>
										<a
											href={`#${slugify(section.heading)}`}
											className="hover:text-foreground underline-offset-4 hover:underline"
										>
											{section.heading}
										</a>
									</li>
								))}
							</ol>
						</nav>

						<div className="mt-10 grid gap-10">
							{doc.sections.map((section) => (
								<section
									key={section.heading}
									id={slugify(section.heading)}
									className="scroll-mt-24"
								>
									<h2 className="font-heading text-xl font-bold">
										{section.heading}
									</h2>
									<div className="mt-3 grid gap-3 text-base leading-7">
										{section.paragraphs?.map((paragraph) => (
											<p key={paragraph}>
												<Inline text={paragraph} />
											</p>
										))}
										{section.items ? (
											<ul className="grid list-disc gap-2 pl-5">
												{section.items.map((item) => (
													<li key={item}>
														<Inline text={item} />
													</li>
												))}
											</ul>
										) : null}
									</div>
								</section>
							))}
						</div>
					</article>

					<section aria-labelledby="more-legal" className="mt-14 border-t pt-8">
						<h2 id="more-legal" className="font-heading text-lg font-bold">
							More legal pages
						</h2>
						<ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
							{others.map((other) => (
								<li key={other.slug}>
									<Link
										to={legalPath(other.slug)}
										className="text-muted-foreground hover:text-foreground underline underline-offset-4"
									>
										{other.label}
									</Link>
								</li>
							))}
						</ul>
						<p className="text-muted-foreground mt-6 text-sm">
							Questions? Email <Inline text={SUPPORT_EMAIL} />.
						</p>
					</section>
				</div>
			</div>
		</Frame>
	);
}

export function LegalHub() {
	return (
		<Frame>
			<Crumbs />
			<h1 className="font-heading text-4xl font-extrabold tracking-tight">
				Legal
			</h1>
			<p className="text-muted-foreground mt-3 text-lg text-pretty">
				The terms, policies and security details for{" "}
				{SITE_URL.replace("https://", "")}. Last updated{" "}
				<time dateTime="2026-12-17">{LEGAL_UPDATED}</time>.
			</p>
			<Disclaimer />
			<ul className="mt-8 grid gap-3 sm:grid-cols-2">
				{LEGAL_DOCS.map((doc) => (
					<li key={doc.slug}>
						<Link
							to={legalPath(doc.slug)}
							className="hover:border-foreground/40 group flex h-full flex-col rounded-xl border p-5 transition-colors duration-150 ease-out"
						>
							<span className="font-heading flex items-center justify-between text-lg font-bold">
								{doc.title}
								<ArrowRight
									className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
									aria-hidden="true"
								/>
							</span>
							<span className="text-muted-foreground mt-1 text-sm">
								{doc.summary}
							</span>
						</Link>
					</li>
				))}
			</ul>
			<p className="text-muted-foreground mt-10 text-sm">
				Questions? Email <Inline text={SUPPORT_EMAIL} />.
			</p>
		</Frame>
	);
}
