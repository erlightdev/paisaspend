import { Input } from "@paisaspend/ui/components/input";
import { Label } from "@paisaspend/ui/components/label";
import { cn } from "@paisaspend/ui/lib/utils";
import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";

type AuthFieldProps = Omit<ComponentProps<"input">, "id"> & {
	label: string;
	/** Classes for the label, e.g. the uppercase Settings style. */
	labelClassName?: string;
	/** Small control on the label row, e.g. a "Forgot?" link. */
	labelAction?: ReactNode;
	errors?: Array<{ message?: string } | undefined>;
};

/**
 * Labelled input with an error row. Password fields get a show/hide toggle.
 * Errors are announced through aria-describedby.
 */
export function AuthField({
	label,
	labelClassName,
	labelAction,
	errors = [],
	type = "text",
	...props
}: AuthFieldProps) {
	const id = useId();
	const errorId = `${id}-error`;
	const [revealed, setRevealed] = useState(false);
	const isPassword = type === "password";
	const message = errors.find((e) => e?.message)?.message;

	return (
		<div className="grid gap-1.5">
			<div className="flex items-baseline justify-between gap-3">
				<Label htmlFor={id} className={labelClassName}>
					{label}
				</Label>
				{labelAction}
			</div>
			<div className="relative">
				<Input
					id={id}
					type={isPassword && revealed ? "text" : type}
					aria-invalid={message ? true : undefined}
					aria-describedby={message ? errorId : undefined}
					{...props}
					className={cn(
						"short:min-h-11 short:py-2.5",
						isPassword && "pr-12",
						props.className,
					)}
				/>
				{isPassword && (
					<button
						type="button"
						onClick={() => setRevealed((v) => !v)}
						aria-label={revealed ? "Hide password" : "Show password"}
						aria-pressed={revealed}
						className="text-muted-foreground hover:bg-accent hover:text-foreground absolute top-1/2 right-2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md transition-colors duration-140 ease-out"
					>
						{revealed ? (
							<EyeOff className="size-4" />
						) : (
							<Eye className="size-4" />
						)}
					</button>
				)}
			</div>
			<p
				id={errorId}
				className="text-destructive min-h-4 text-[13px] leading-4 font-semibold"
				aria-live="polite"
			>
				{message}
			</p>
		</div>
	);
}
