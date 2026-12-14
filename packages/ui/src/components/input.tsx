import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@paisaspend/ui/lib/utils";
import type * as React from "react";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				"border-input bg-card text-foreground file:text-foreground placeholder:text-muted-foreground autofill:shadow-[inset_0_0_0_1000px_var(--card)] autofill:[-webkit-text-fill-color:var(--foreground)] focus-visible:border-ring focus-visible:outline-ring aria-invalid:border-destructive aria-invalid:outline-destructive min-h-12 w-full min-w-0 rounded-lg border px-4 py-3 text-base transition-[border-color,box-shadow] duration-140 ease-out outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-3 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
				className,
			)}
			{...props}
		/>
	);
}

export { Input };
