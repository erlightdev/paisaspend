import { Checkbox } from "@paisaspend/ui/components/motion/checkbox";
import { Tooltip } from "@paisaspend/ui/components/motion/tooltip";
import { Check } from "lucide-react";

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
		<section aria-label={caption} className="-mx-1 overflow-x-auto px-1">
			<table className="w-full min-w-[380px] border-collapse text-left text-sm">
				<caption className="sr-only">{caption}</caption>
				<thead>
					<tr className="border-border border-b">
						<th
							scope="col"
							className="text-muted-foreground bg-card sticky left-0 py-2 pr-3 text-[11px] font-medium tracking-[0.08em] uppercase"
						>
							Module
						</th>
						{MATRIX_ACTIONS.map((action) => (
							<th
								key={action}
								scope="col"
								className="text-muted-foreground w-[14%] px-0.5 py-2 text-center text-[11px] font-medium tracking-[0.08em] uppercase"
							>
								{actionLabels[action]}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-border/60 divide-y">
					{modules.map((mod) => (
						<tr key={mod}>
							<th
								scope="row"
								className="text-foreground bg-card sticky left-0 py-1.5 pr-3 text-sm font-medium whitespace-nowrap"
							>
								{mod}
							</th>
							{MATRIX_ACTIONS.map((action) => {
								const perm = lookup.get(`${mod}::${action}`);
								if (!perm) {
									return (
										<td key={action} className="px-1 py-1.5 text-center">
											<span className="sr-only">Not applicable</span>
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
										<td key={action} className="px-1 py-1.5 text-center">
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
									<td key={action} className="px-1 py-1.5 text-center">
										<Tooltip content={perm.description} side="top" arrow>
											<span className="inline-flex size-6 items-center justify-center">
												{checked ? (
													<Check
														className="text-success dark:text-lime size-4"
														strokeWidth={2.5}
														aria-hidden="true"
													/>
												) : (
													<span
														className="bg-muted-foreground/20 size-1 rounded-full"
														aria-hidden="true"
													/>
												)}
												<span className="sr-only">
													{checked ? "Granted" : "Not granted"}: {perm.key}
												</span>
											</span>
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
