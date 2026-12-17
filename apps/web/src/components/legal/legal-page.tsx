import { buttonVariants } from "@paisaspend/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

/** Shared layout for the Terms and Privacy pages. */
export function LegalPage({
	title,
	updated,
	children,
}: {
	title: string;
	updated: string;
	children: ReactNode;
}) {
	return (
		<main className="mx-auto w-full max-w-3xl px-5 py-12 sm:px-8">
			<Link
				to="/"
				className={buttonVariants({
					variant: "ghost",
					size: "sm",
					className: "-ml-3 mb-6",
				})}
			>
				<ArrowLeft className="size-4" aria-hidden="true" />
				Home
			</Link>
			<h1 className="font-heading text-4xl font-extrabold tracking-tight">
				{title}
			</h1>
			<p className="text-muted-foreground mt-2 text-sm">
				Last updated {updated}
			</p>
			<div className="[&_h2]:font-heading mt-8 grid gap-4 text-base leading-7 [&_a]:underline [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold">
				{children}
			</div>
		</main>
	);
}
