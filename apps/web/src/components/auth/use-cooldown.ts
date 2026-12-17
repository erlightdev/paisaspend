import { useEffect, useState } from "react";

/** Seconds left before an action (like "resend") may run again. */
export function useCooldown(initialSeconds = 0) {
	const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

	useEffect(() => {
		if (secondsLeft <= 0) return;
		const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
		return () => clearTimeout(timer);
	}, [secondsLeft]);

	return {
		secondsLeft,
		ready: secondsLeft <= 0,
		start: (seconds: number) => setSecondsLeft(seconds),
	};
}
