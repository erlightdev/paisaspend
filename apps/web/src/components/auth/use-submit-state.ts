import type { ButtonState } from "@paisaspend/ui/components/motion/button/stateful";
import { useEffect, useRef, useState } from "react";

/**
 * Drives the stateful submit button: loading while the request runs, then a
 * short success or error beat before returning to idle.
 */
export function useSubmitState() {
	const [state, setState] = useState<ButtonState>("idle");
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(timer.current), []);

	function settle(next: "success" | "error") {
		setState(next);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => setState("idle"), 1800);
	}

	return {
		state,
		start: () => setState("loading"),
		succeed: () => settle("success"),
		fail: () => settle("error"),
	};
}
