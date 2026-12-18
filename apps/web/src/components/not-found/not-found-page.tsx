import { buttonVariants } from "@paisaspend/ui/components/button";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, House } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Shown for any URL no route matches, and when a loader throws `notFound()`.
 * Full screen with no site header, so it works for signed-in and signed-out visitors.
 */
export function NotFoundPage({
	inApp = false,
}: {
	/** Inside the app shell: compact, sized to the content area. */
	inApp?: boolean;
} = {}) {
	const router = useRouter();
	const reduceMotion = useReducedMotion();

	if (inApp) {
		return (
			<div className="grid min-h-[60vh] place-items-center px-5 py-10">
				<div className="flex max-w-sm flex-col items-center text-center">
					<img
						src="/brand/paisaspend-pig.svg"
						alt=""
						className="mb-4 size-16"
					/>
					<p className="text-muted-foreground text-xs font-semibold tabular-nums">
						404
					</p>
					<h1 className="font-heading mt-1 text-xl font-extrabold tracking-tight">
						Page not found
					</h1>
					<p className="text-muted-foreground mt-1.5 text-sm text-pretty">
						The link may be broken, or the page moved.
					</p>
					<div className="mt-5 flex gap-2">
						<Link
							to="/app/user/dashboard"
							className={buttonVariants({ size: "sm" })}
						>
							<House className="size-3.5" aria-hidden="true" />
							Dashboard
						</Link>
						<button
							type="button"
							onClick={() => router.history.back()}
							className={buttonVariants({ variant: "outline", size: "sm" })}
						>
							<ArrowLeft className="size-3.5" aria-hidden="true" />
							Go back
						</button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="bg-background grid min-h-svh place-items-center overflow-hidden px-5 py-12">
			<div className="flex max-w-md flex-col items-center text-center">
				<div className="relative mb-6">
					<p
						aria-hidden="true"
						className="font-heading text-foreground/[0.07] text-[9rem] leading-none font-extrabold tracking-tighter select-none sm:text-[11rem]"
					>
						404
					</p>
					<motion.img
						src="/brand/paisaspend-pig.svg"
						alt=""
						className="absolute inset-0 m-auto size-28 sm:size-32"
						initial={reduceMotion ? false : { y: 12, opacity: 0, rotate: -6 }}
						animate={
							reduceMotion
								? undefined
								: { y: [0, -8, 0], opacity: 1, rotate: [-4, 4, -4] }
						}
						transition={
							reduceMotion
								? undefined
								: {
										opacity: { duration: 0.3 },
										y: {
											duration: 3.2,
											repeat: Number.POSITIVE_INFINITY,
											ease: "easeInOut",
										},
										rotate: {
											duration: 3.2,
											repeat: Number.POSITIVE_INFINITY,
											ease: "easeInOut",
										},
									}
						}
					/>
				</div>

				<h1 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
					This page wandered off
				</h1>
				<p className="text-muted-foreground mt-3 text-base text-pretty">
					The link may be broken, or the page was moved. Your money’s safe —
					only this page is missing.
				</p>

				<div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
					<Link
						to="/"
						className={buttonVariants({ variant: "gold", size: "lg" })}
					>
						<House className="size-4" aria-hidden="true" />
						Go home
					</Link>
					<button
						type="button"
						onClick={() => router.history.back()}
						className={buttonVariants({ variant: "outline", size: "lg" })}
					>
						<ArrowLeft className="size-4" aria-hidden="true" />
						Go back
					</button>
				</div>
			</div>
		</div>
	);
}
