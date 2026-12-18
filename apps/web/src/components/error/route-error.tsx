import { buttonVariants } from "@paisaspend/ui/components/button";
import {
	type ErrorComponentProps,
	Link,
	useRouter,
} from "@tanstack/react-router";
import { House, RotateCw } from "lucide-react";

/**
 * Default error screen for any route. It renders where the failing route
 * would have been, so inside the app it keeps the sidebar and header.
 */
export function RouteError({ error, reset }: ErrorComponentProps) {
	const router = useRouter();
	const message =
		error instanceof Error && error.message ? error.message : null;

	return (
		<div
			role="alert"
			className="grid min-h-[60vh] place-items-center px-5 py-10"
		>
			<div className="flex max-w-sm flex-col items-center text-center">
				<img
					src="/brand/paisaspend-pig.svg"
					alt=""
					className="mb-4 size-16 grayscale-[35%]"
				/>
				<h1 className="font-heading text-xl font-extrabold tracking-tight">
					Something went wrong
				</h1>
				<p className="text-muted-foreground mt-1.5 text-sm text-pretty">
					This page couldn’t load. Try again, or head back to your dashboard.
				</p>
				{message ? (
					<code className="bg-muted text-muted-foreground mt-3 line-clamp-2 max-w-full rounded-lg px-2.5 py-1.5 text-left font-mono text-xs break-words">
						{message}
					</code>
				) : null}
				<div className="mt-5 flex gap-2">
					<button
						type="button"
						onClick={() => {
							reset();
							router.invalidate();
						}}
						className={buttonVariants({ size: "sm" })}
					>
						<RotateCw className="size-3.5" aria-hidden="true" />
						Try again
					</button>
					<Link
						to="/app/user/dashboard"
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						<House className="size-3.5" aria-hidden="true" />
						Dashboard
					</Link>
				</div>
			</div>
		</div>
	);
}
