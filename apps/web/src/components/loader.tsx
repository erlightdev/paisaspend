import Logo from "./logo";

/** Route-level pending screen: the PaisaSpend logo, centred, gently breathing. */
export default function Loader() {
	return (
		<div
			role="status"
			className="bg-background fixed inset-0 z-50 grid place-items-center"
		>
			<span className="sr-only">Loading</span>
			<div aria-hidden="true" className="motion-safe:animate-pulse">
				<Logo className="h-10" />
			</div>
		</div>
	);
}
