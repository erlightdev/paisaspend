import { Tooltip } from "@paisaspend/ui/components/motion/tooltip";
import { cn } from "@paisaspend/ui/lib/utils";
import { Check, Lock, Minus } from "lucide-react";
import { Fragment } from "react";

import {
	MATRIX_ACTIONS,
	type MatrixAction,
	type PermissionCatalogItem,
	type RbacScope,
} from "./types";

const ACTION_LABELS: Record<MatrixAction, string> = {
	create: "Create",
	read: "View",
	update: "Edit",
	delete: "Delete",
	manage: "Manage",
};

export type ComparedRole = {
	id: string;
	name: string;
	isSystem: boolean;
	permissionKeys: readonly string[];
};

/**
 * Pricing-table style comparison: one column per role, permissions as rows
 * grouped by module. Clicking a role's header selects it; the selected
 * column is tinted the way a highlighted plan is.
 */
export function RoleComparison({
	scope,
	catalog,
	roles,
	activeRoleId,
	onSelect,
	roleLabel,
}: {
	scope: RbacScope;
	catalog: readonly PermissionCatalogItem[];
	roles: readonly ComparedRole[];
	activeRoleId: string | null;
	onSelect: (roleId: string) => void;
	roleLabel: (name: string) => string;
}) {
	const items = catalog.filter((item) => item.scope === scope);
	const modules = [...new Set(items.map((item) => item.module))];
	const grants = roles.map((r) => new Set(r.permissionKeys));
	const scopedCount = (keys: Set<string>) =>
		items.filter((item) => keys.has(item.key)).length;

	const activeCell = (roleId: string) =>
		roleId === activeRoleId && "bg-lime-mist/45 dark:bg-lime/6";

	return (
		<div className="-mx-px overflow-x-auto">
			<table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm">
				<caption className="sr-only">{`${scope} roles compared`}</caption>
				<thead>
					<tr>
						<th
							scope="col"
							className="bg-card sticky left-0 z-10 w-[34%] p-4 text-left align-bottom"
						>
							<span className="text-muted-foreground text-xs font-medium">
								Permissions
							</span>
						</th>
						{roles.map((role, i) => {
							const active = role.id === activeRoleId;
							return (
								<th
									key={role.id}
									scope="col"
									className={cn(
										"p-2 pb-3 align-bottom",
										active && "rounded-t-xl",
										activeCell(role.id),
									)}
								>
									<button
										type="button"
										aria-pressed={active}
										onClick={() => onSelect(role.id)}
										className={cn(
											"focus-visible:ring-ring grid w-full cursor-pointer justify-items-center gap-0.5 rounded-lg px-2 py-2 text-center transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
											!active && "hover:bg-muted/60",
										)}
									>
										<span className="flex items-center gap-1 text-sm font-semibold">
											{roleLabel(role.name)}
											{role.isSystem ? (
												<Lock
													className="text-muted-foreground size-3"
													aria-label="Built-in"
												/>
											) : null}
										</span>
										<span className="text-muted-foreground text-xs tabular-nums">
											{scopedCount(grants[i])} permissions
										</span>
									</button>
								</th>
							);
						})}
					</tr>
				</thead>
				<tbody>
					{modules.map((mod) => {
						const actions = MATRIX_ACTIONS.filter((action) =>
							items.some((it) => it.module === mod && it.action === action),
						);
						return (
							<Fragment key={mod}>
								<tr>
									<th
										scope="rowgroup"
										colSpan={1}
										className="bg-card sticky left-0 z-10 px-4 pt-4 pb-1.5 text-left text-xs font-semibold"
									>
										{mod}
									</th>
									{roles.map((role) => (
										<td key={role.id} className={cn(activeCell(role.id))} />
									))}
								</tr>
								{actions.map((action) => {
									const perm = items.find(
										(it) => it.module === mod && it.action === action,
									);
									if (!perm) return null;
									return (
										<tr key={perm.key} className="group">
											<th
												scope="row"
												className="bg-card border-border/50 sticky left-0 z-10 border-t px-4 py-2 text-left font-normal"
											>
												<Tooltip content={perm.description} side="right">
													<span className="text-muted-foreground cursor-default text-[13px] underline decoration-transparent decoration-dotted underline-offset-4 group-hover:decoration-current">
														{ACTION_LABELS[action]}
													</span>
												</Tooltip>
											</th>
											{roles.map((role, i) => {
												const granted = grants[i].has(perm.key);
												return (
													<td
														key={role.id}
														className={cn(
															"border-border/50 border-t py-2 text-center",
															activeCell(role.id),
														)}
													>
														{granted ? (
															<Check
																className="text-lime-deep dark:text-lime mx-auto size-4"
																strokeWidth={2.75}
																aria-label="Granted"
															/>
														) : (
															<Minus
																className="text-muted-foreground/35 mx-auto size-3.5"
																aria-label="Not granted"
															/>
														)}
													</td>
												);
											})}
										</tr>
									);
								})}
							</Fragment>
						);
					})}
					<tr>
						<td className="bg-card sticky left-0 h-3" />
						{roles.map((role) => (
							<td
								key={role.id}
								className={cn(
									"h-3",
									role.id === activeRoleId && "rounded-b-xl",
									activeCell(role.id),
								)}
							/>
						))}
					</tr>
				</tbody>
			</table>
		</div>
	);
}
