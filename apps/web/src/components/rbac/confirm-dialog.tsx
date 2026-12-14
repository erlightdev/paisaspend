import { Button } from "@paisaspend/ui/components/button";
import { useEffect, useId, useRef } from "react";

export function ConfirmDialog({
	open,
	title,
	description,
	confirmLabel = "Confirm",
	destructive = false,
	busy = false,
	children,
	onConfirm,
	onClose,
}: {
	open: boolean;
	title: string;
	description: string;
	confirmLabel?: string;
	destructive?: boolean;
	busy?: boolean;
	children?: React.ReactNode;
	onConfirm: () => void;
	onClose: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const titleId = useId();

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			onCancel={(e) => {
				e.preventDefault();
				if (!busy) onClose();
			}}
			onClose={() => {
				if (open) onClose();
			}}
			className="border-border bg-card text-card-foreground rounded-card shadow-float m-auto w-[min(460px,calc(100vw-2rem))] overflow-visible border p-6"
		>
			<h2
				id={titleId}
				className="font-heading text-lg font-extrabold text-balance"
			>
				{title}
			</h2>
			<p className="text-muted-foreground mt-2 text-sm leading-relaxed text-pretty">
				{description}
			</p>
			{children && <div className="mt-4">{children}</div>}
			<div className="mt-5 flex flex-wrap justify-end gap-2.5">
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="rounded-full"
					autoFocus
					disabled={busy}
					onClick={onClose}
				>
					Cancel
				</Button>
				<Button
					type="button"
					variant={destructive ? "destructive" : "default"}
					size="sm"
					className="rounded-full"
					disabled={busy}
					onClick={onConfirm}
				>
					{busy ? "Working…" : confirmLabel}
				</Button>
			</div>
		</dialog>
	);
}
