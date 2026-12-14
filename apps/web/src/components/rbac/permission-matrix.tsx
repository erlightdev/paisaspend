import { Checkbox } from "@paisaspend/ui/components/motion/checkbox";
import { Tooltip } from "@paisaspend/ui/components/motion/tooltip";
import { cn } from "@paisaspend/ui/lib/utils";
import { Check, Minus } from "lucide-react";

import {
	MATRIX_ACTIONS,
	type MatrixAction,
	type PermissionCatalogItem,
	type RbacScope,
} from "./types";

const actionLabels: Record<MatrixAction, string> = {
	create: "Create",
	read: "Read",
	update: "Update",
	delete: "Delete",
	manage: "Manage",
};

export function PermissionMatrix({
	scope,
	catalog,
	selectedKeys,
	editable = false,
	disabledKeys,
	onToggle,
	caption,
}: {
	scope: RbacScope;
	catalog: readonly PermissionCatalogItem[];
	selectedKeys: readonly string[];
	editable?: boolean;
	disabledKeys?: ReadonlySet<string>;
	onToggle?: (permissionKey: string, nextChecked: boolean) => void;
	caption: string;
}) {
	const scopedItems = catalog.filter((item) => item.scope === scope);
	const modules = [...new Set(scopedItems.map((item) => item.module))];
	const selectedSet = new Set(selectedKeys);

	const lookup = new Map<string, PermissionCatalogItem>();
	for (const item of scopedItems) {
		lookup.set(`${item.module}::${item.action}`, item);
	}

	return (
		<section
			aria-label={caption}
			className="border-border bg-card overflow-x-auto rounded-2xl border"
		>
			<table className="w-full min-w-[540px] border-collapse text-left text-sm">
				<caption className="sr-only">{caption}</caption>
				<thead className="bg-muted/60 border-border sticky top-0 z-10 border-b">
					<tr>
						<th
							scope="col"
							className="text-muted-foreground px-4 py-2.5 text-xs font-semibold"
						>
							Module
						</th>
						{MATRIX_ACTIONS.map((action) => (
							<th
								key={action}
								scope="col"
								className="text-muted-foreground px-3 py-2.5 text-center text-xs font-semibold"
							>
								{actionLabels[action]}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-border divide-y">
					{modules.map((mod) => (
						<tr
							key={mod}
							className="hover:bg-muted/30 transition-colors duration-140 ease-out"
						>
							<th
								scope="row"
								className="text-foreground px-4 py-2.5 font-semibold whitespace-nowrap"
							>
								{mod}
							</th>
							{MATRIX_ACTIONS.map((action) => {
								const perm = lookup.get(`${mod}::${action}`);
								if (!perm) {
									return (
										<td
											key={action}
											className="text-muted-foreground px-3 py-2.5 text-center"
										>
											<span className="sr-only">Not applicable</span>
											<Minus
												className="mx-auto size-3.5 opacity-40"
												aria-hidden="true"
											/>
										</td>
									);
								}

								const checked = selectedSet.has(perm.key);
								const isDisabled = Boolean(disabledKeys?.has(perm.key));
								const tooltipLabel = isDisabled
									? `Requires holding ${perm.key}`
									: perm.description;

								if (editable && onToggle) {
									return (
										<td key={action} className="px-3 py-2.5 text-center">
											<Tooltip content={tooltipLabel} side="top" arrow>
												<div className="inline-flex items-center justify-center">
													<Checkbox
														aria-label={`${mod} ${actionLabels[action]} (${perm.key})`}
														checked={checked}
														disabled={isDisabled}
														onCheckedChange={(val) =>
															onToggle(perm.key, Boolean(val))
														}
													/>
												</div>
											</Tooltip>
										</td>
									);
								}

								return (
									<td key={action} className="px-3 py-2.5 text-center">
										<Tooltip content={perm.description} side="top" arrow>
											{checked ? (
												<span
													className={cn(
														"bg-success/15 text-success dark:bg-lime/15 dark:text-lime inline-flex size-6 items-center justify-center rounded-md",
													)}
												>
													<Check className="size-3.5" aria-hidden="true" />
													<span className="sr-only">Granted: {perm.key}</span>
												</span>
											) : (
												<span className="text-muted-foreground inline-flex size-6 items-center justify-center">
													<Minus
														className="mx-auto size-3.5 opacity-50"
														aria-hidden="true"
													/>
													<span className="sr-only">
														Not granted: {perm.key}
													</span>
												</span>
											)}
										</Tooltip>
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}
