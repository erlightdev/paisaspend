import { Button } from "@paisaspend/ui/components/button";
import {
	AnimatedSidebar,
	AnimatedSidebarClose,
	AnimatedSidebarContent,
	AnimatedSidebarFooter,
	AnimatedSidebarGroup,
	AnimatedSidebarGroupContent,
	AnimatedSidebarGroupLabel,
	AnimatedSidebarHeader,
	AnimatedSidebarInset,
	AnimatedSidebarMenu,
	AnimatedSidebarMenuButton,
	AnimatedSidebarMenuItem,
	AnimatedSidebarProvider,
	AnimatedSidebarRail,
	AnimatedSidebarTrigger,
} from "@paisaspend/ui/components/motion/animated-sidebar";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@paisaspend/ui/components/motion/breadcrumb";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@paisaspend/ui/components/motion/dropdown-menu";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Tooltip,
	TooltipProvider,
} from "@paisaspend/ui/components/motion/tooltip";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
	useNavigate,
	useRouterState,
} from "@tanstack/react-router";
import {
	Building2,
	ChevronsUpDown,
	FolderKanban,
	Headphones,
	Home,
	KeyRound,
	LayoutDashboard,
	LogOut,
	PanelLeft,
	Plus,
	Settings,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
	FOOTER_ITEMS,
	findFinanceNavItem,
} from "@/components/finance/finance-nav-items";
import { FinanceSidebarNav } from "@/components/finance/finance-sidebar-nav";
import Logo from "@/components/logo";
import { ConfirmDialog } from "@/components/rbac/confirm-dialog";
import { StatusBadge } from "@/components/rbac/status-badge";
import { getAdminRoutes, slugify } from "@/components/rbac/types";
import {
	getSettingsSections,
	isSettingsPath,
} from "@/components/settings/settings-nav-items";
import ThemeToggle from "@/components/theme-toggle";
import { ensureSessionRbacContext } from "@/lib/rbac-guard";
import { useSignOut } from "@/lib/use-sign-out";
import { useAppSelector, useAppStore } from "@/stores/app-store";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/app")({
	beforeLoad: async ({ context }) => {
		const rbac = await ensureSessionRbacContext(
			context.queryClient,
			context.orpc,
			context.session.user.id,
		);
		if (!rbac.user.onboardingCompletedAt) {
			throw redirect({ to: "/onboarding", replace: true });
		}
	},
	component: AppWorkspaceLayout,
});

/** "organization_owner" -> "Organization owner" */
function formatRoleLabel(slug: string): string {
	const words = slug.replace(/_/g, " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}

function getInitials(name: string): string {
	return name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

function AppWorkspaceLayout() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const appStore = useAppStore();
	const signOut = useSignOut("/");
	const sidebarOpen = useAppSelector((s) => s.sidebarOpen);
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());

	const inSettings = isSettingsPath(pathname);

	const [brandHovered, setBrandHovered] = useState(false);
	const [createOrgOpen, setCreateOrgOpen] = useState(false);
	const [orgName, setOrgName] = useState("");
	const [orgSlug, setOrgSlug] = useState("");

	useEffect(() => {
		if (pathname.startsWith("/app/")) {
			appStore.actions.setLastAppPath(pathname);
		}
	}, [appStore, pathname]);

	const switchOrgMutation = useMutation(
		orpc.organization.switchActive.mutationOptions({
			onSuccess: () => {
				queryClient.invalidateQueries();
				toast.success("Switched organization");
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const createOrgMutation = useMutation(
		orpc.organization.create.mutationOptions({
			onSuccess: (created) => {
				toast.success(`Created "${created.name}"`);
				setCreateOrgOpen(false);
				setOrgName("");
				setOrgSlug("");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const endSupportMutation = useMutation(
		orpc.platform.endSupportSession.mutationOptions({
			onSuccess: () => {
				toast.success("Support session ended");
				queryClient.invalidateQueries();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const rbac = rbacQuery.data;
	const activeOrg = rbac?.activeOrganization;
	const activeSupport = rbac?.activeSupportSession;
	const adminRoutes = getAdminRoutes(rbac);
	const projectsRoute = adminRoutes.find((r) => r.id === "projects");
	const activeSettingsItem = inSettings
		? getSettingsSections(rbac)
				.flatMap((section) => section.items)
				.find((item) => item.to === pathname.replace(/\/+$/, ""))
		: undefined;
	const pendingCount = rbac?.pendingInvitations.length ?? 0;
	const activeFinanceItem = findFinanceNavItem(pathname);

	useEffect(() => {
		if (rbac && !rbac.user.onboardingCompletedAt) {
			navigate({ to: "/onboarding", replace: true });
		}
	}, [navigate, rbac]);

	useEffect(() => {
		if (rbac) {
			appStore.actions.syncActiveOrganization(activeOrg?.id ?? null);
		}
	}, [activeOrg?.id, appStore, rbac]);

	return (
		<TooltipProvider>
			<AnimatedSidebarProvider
				open={sidebarOpen}
				onOpenChange={appStore.actions.setSidebarOpen}
				className="bg-background"
				style={{
					"--sidebar-width": "15.5rem",
					"--sidebar-width-icon": "4.75rem",
				}}
			>
				<AnimatedSidebar
					ariaLabel="PaisaSpend workspace"
					variant="inset"
					collapsible="icon"
					panelClassName="bg-transparent"
				>
					<AnimatedSidebarHeader className="gap-2 p-2.5 pb-1">
						{/* biome-ignore lint/a11y/noStaticElementInteractions: hover only reveals the collapsed toggle; every control inside stays reachable and operable on its own. */}
						<div
							className="relative flex min-h-10 items-center gap-2 overflow-hidden px-1 group-data-[state=collapsed]/sidebar:justify-center"
							onMouseEnter={() => setBrandHovered(true)}
							onMouseLeave={() => setBrandHovered(false)}
						>
							<Link
								to="/app/user/dashboard"
								aria-label="PaisaSpend dashboard"
								onFocus={() => setBrandHovered(false)}
								className="hover:bg-muted/60 focus-visible:ring-ring flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-xl px-1.5 py-1 transition-colors outline-none group-data-[state=collapsed]/sidebar:flex-none group-data-[state=collapsed]/sidebar:px-0 focus-visible:ring-2"
							>
								{/* Wrapped: the dark-mode wordmark's own dark:block would beat a hidden class on it. */}
								<span className="contents group-data-[state=collapsed]/sidebar:hidden">
									<Logo className="h-6.5" />
								</span>
								<img
									src="/brand/paisaspend-icon.svg"
									alt="PaisaSpend"
									width={32}
									height={32}
									className={cn(
										"hidden size-8 shrink-0 rounded-lg transition-opacity group-data-[state=collapsed]/sidebar:block",
										brandHovered &&
											"group-data-[state=collapsed]/sidebar:opacity-0",
									)}
								/>
							</Link>
							{/* Collapsed rail: the toggle hides behind the icon until the
							    row is hovered, so the rail stays as narrow as the icon. */}
							<Tooltip
								content="Toggle sidebar (⌘B)"
								side="bottom"
								align="end"
								arrow
							>
								<AnimatedSidebarTrigger
									onFocus={() => setBrandHovered(true)}
									onBlur={() => setBrandHovered(false)}
									className={cn(
										"text-muted-foreground hover:bg-muted hover:text-foreground hidden size-8 shrink-0 md:flex",
										"group-data-[state=collapsed]/sidebar:absolute group-data-[state=collapsed]/sidebar:inset-0 group-data-[state=collapsed]/sidebar:m-auto group-data-[state=collapsed]/sidebar:transition-opacity",
										!brandHovered &&
											"group-data-[state=collapsed]/sidebar:pointer-events-none group-data-[state=collapsed]/sidebar:opacity-0",
									)}
								>
									<PanelLeft aria-hidden="true" className="size-4" />
								</AnimatedSidebarTrigger>
							</Tooltip>
							<AnimatedSidebarClose className="text-muted-foreground hover:bg-muted shrink-0 md:hidden">
								<X aria-hidden="true" className="size-4" />
							</AnimatedSidebarClose>
						</div>

						<div className="flex min-h-11 items-center gap-2 group-data-[state=collapsed]/sidebar:justify-center">
							{rbacQuery.isLoading ? (
								<Skeleton className="border-border h-11 flex-1 rounded-2xl border" />
							) : (
								<DropdownMenu>
									<DropdownMenuTrigger>
										<button
											type="button"
											aria-label="Switch organization"
											className="border-border bg-card/50 hover:bg-muted/70 focus-visible:ring-ring flex w-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-2xl border px-2 py-1.5 text-left transition-[transform,background-color,border-color] duration-140 ease-out outline-none group-data-[state=collapsed]/sidebar:w-auto group-data-[state=collapsed]/sidebar:flex-none group-data-[state=collapsed]/sidebar:justify-center group-data-[state=collapsed]/sidebar:p-1 hover:border-(--color-border-strong) focus-visible:ring-2 motion-safe:active:scale-[0.98]"
										>
											<span className="bg-lime text-ink border-ink/12 grid size-8 shrink-0 place-items-center rounded-lg border">
												<Building2 className="size-4" aria-hidden="true" />
											</span>
											<span className="min-w-0 flex-1 group-data-[state=collapsed]/sidebar:hidden">
												<span className="font-heading text-foreground block truncate text-sm font-bold">
													{activeOrg ? activeOrg.name : "No Organization"}
												</span>
												<span className="text-muted-foreground block truncate text-xs">
													{activeOrg
														? activeOrg.roleSlugs[0]
															? formatRoleLabel(activeOrg.roleSlugs[0])
															: "Member"
														: "Create or join"}
												</span>
											</span>
											<ChevronsUpDown
												aria-hidden="true"
												className="text-muted-foreground size-3.5 shrink-0 group-data-[state=collapsed]/sidebar:hidden"
											/>
										</button>
									</DropdownMenuTrigger>
									<DropdownMenuContent
										align="start"
										className="bg-card min-w-64"
									>
										<DropdownMenuLabel>Organizations</DropdownMenuLabel>
										<DropdownMenuSeparator />
										{(rbac?.organizations ?? []).length === 0 ? (
											<div className="text-muted-foreground px-3 py-2 text-xs">
												No organizations yet.
											</div>
										) : (
											<DropdownMenuRadioGroup
												value={activeOrg?.id ?? ""}
												onValueChange={(orgId) => {
													if (orgId && orgId !== activeOrg?.id) {
														appStore.actions.syncActiveOrganization(orgId);
														switchOrgMutation.mutate({ organizationId: orgId });
													}
												}}
											>
												{(rbac?.organizations ?? []).map((org) => (
													<DropdownMenuRadioItem
														key={org.id}
														value={org.id}
														closeOnSelect
														textValue={org.name}
														className="gap-3 py-2"
													>
														<div className="min-w-0">
															<div className="truncate font-medium">
																{org.name}
															</div>
															<div className="text-muted-foreground truncate text-xs">
																{org.isSupportSession
																	? "Support (read-only)"
																	: org.roleSlugs
																			.map(formatRoleLabel)
																			.join(", ") || "Member"}
															</div>
														</div>
													</DropdownMenuRadioItem>
												))}
											</DropdownMenuRadioGroup>
										)}
										<DropdownMenuSeparator />
										<DropdownMenuItem
											className="font-semibold"
											onSelect={() => setCreateOrgOpen(true)}
										>
											<Plus aria-hidden="true" />
											New organization
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							)}
						</div>
					</AnimatedSidebarHeader>

					{/* Rail: no scrollbar, so icons sit centred and line up with the footer. */}
					<AnimatedSidebarContent className="gap-3 px-2 pt-2 group-data-[state=collapsed]/sidebar:[scrollbar-width:none] group-data-[state=collapsed]/sidebar:gap-1 group-data-[state=collapsed]/sidebar:[&::-webkit-scrollbar]:hidden">
						<FinanceSidebarNav
							pathname={pathname}
							dashboardBadge={pendingCount}
						/>

						{projectsRoute && (
							<AnimatedSidebarGroup className="pt-0">
								<AnimatedSidebarGroupLabel className="text-xs font-medium tracking-normal normal-case group-data-[state=collapsed]/sidebar:mb-0 group-data-[state=collapsed]/sidebar:h-0">
									Administration
								</AnimatedSidebarGroupLabel>
								<AnimatedSidebarGroupContent>
									<AnimatedSidebarMenu>
										<AnimatedSidebarMenuItem>
											<AnimatedSidebarMenuButton
												icon={<FolderKanban className="size-4" />}
												isActive={pathname === projectsRoute.to}
												onSelect={() => navigate({ to: projectsRoute.to })}
											>
												{projectsRoute.label}
											</AnimatedSidebarMenuButton>
										</AnimatedSidebarMenuItem>
									</AnimatedSidebarMenu>
								</AnimatedSidebarGroupContent>
							</AnimatedSidebarGroup>
						)}
					</AnimatedSidebarContent>

					<AnimatedSidebarFooter className="gap-1 border-none px-3 pt-3 pb-2.5">
						<AnimatedSidebarMenu>
							{FOOTER_ITEMS.map((item) => {
								const Icon = item.icon;
								return (
									<AnimatedSidebarMenuItem key={item.id}>
										<AnimatedSidebarMenuButton
											icon={<Icon className="size-4" />}
											isActive={
												item.id === "user-settings"
													? inSettings
													: pathname === item.to
											}
											onSelect={() => navigate({ to: item.to })}
										>
											{item.label}
										</AnimatedSidebarMenuButton>
									</AnimatedSidebarMenuItem>
								);
							})}
						</AnimatedSidebarMenu>

						{rbacQuery.isLoading ? (
							<div className="flex min-h-11 items-center gap-2.5 p-1">
								<Skeleton className="size-8 shrink-0 rounded-full" />
								<div className="min-w-0 flex-1 space-y-1.5 group-data-[state=collapsed]/sidebar:hidden">
									<Skeleton className="h-3.5 w-24 rounded" />
									<Skeleton className="h-3 w-32 rounded" />
								</div>
							</div>
						) : !rbac ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="w-full justify-start rounded-full"
								onClick={() => {
									void signOut();
								}}
							>
								<LogOut className="size-4" aria-hidden="true" />
								<span className="group-data-[state=collapsed]/sidebar:hidden">
									Sign out
								</span>
							</Button>
						) : (
							<DropdownMenu>
								<DropdownMenuTrigger>
									<button
										type="button"
										aria-label="Account menu"
										className="hover:bg-muted/70 focus-visible:ring-ring flex min-h-11 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-full p-1 text-left transition-[transform,background-color] duration-140 ease-out outline-none group-data-[state=collapsed]/sidebar:justify-center focus-visible:ring-2 motion-safe:active:scale-[0.98]"
									>
										<span className="bg-lime font-heading text-ink grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold">
											{getInitials(rbac.user.name) || "U"}
										</span>
										<span className="min-w-0 flex-1 group-data-[state=collapsed]/sidebar:hidden">
											<span className="font-heading text-foreground block truncate text-sm font-bold">
												{rbac.user.name}
											</span>
											<span className="text-muted-foreground block truncate text-xs">
												{rbac.user.email}
											</span>
										</span>
										<ChevronsUpDown
											aria-hidden="true"
											className="text-muted-foreground size-3.5 shrink-0 group-data-[state=collapsed]/sidebar:hidden"
										/>
									</button>
								</DropdownMenuTrigger>
								<DropdownMenuContent
									side="top"
									align="start"
									className="bg-card w-56"
								>
									<DropdownMenuLabel className="grid gap-0.5">
										<span className="text-foreground font-semibold">
											{rbac.user.name}
										</span>
										<span className="truncate">{rbac.user.email}</span>
									</DropdownMenuLabel>
									<DropdownMenuSeparator />
									<DropdownMenuItem onSelect={() => navigate({ to: "/" })}>
										<Home aria-hidden="true" />
										Home
									</DropdownMenuItem>
									<DropdownMenuItem
										onSelect={() => navigate({ to: "/app/user/dashboard" })}
									>
										<LayoutDashboard aria-hidden="true" />
										Dashboard
									</DropdownMenuItem>
									<DropdownMenuItem
										onSelect={() => navigate({ to: "/app/settings/security" })}
									>
										<KeyRound aria-hidden="true" />
										Security
									</DropdownMenuItem>
									<DropdownMenuItem
										onSelect={() => navigate({ to: "/app/settings/profile" })}
									>
										<Settings aria-hidden="true" />
										Settings
									</DropdownMenuItem>
									<DropdownMenuSeparator />
									<DropdownMenuItem
										tone="destructive"
										onSelect={() => {
											void signOut();
										}}
									>
										<LogOut aria-hidden="true" />
										Sign out
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</AnimatedSidebarFooter>

					<AnimatedSidebarRail />
				</AnimatedSidebar>

				<AnimatedSidebarInset className="border-border bg-card rounded-card shadow-soft m-2 min-h-[calc(100svh-1rem)] min-w-0 flex-1 overflow-x-clip border sm:m-3 md:peer-data-[variant=inset]:m-3 md:peer-data-[variant=inset]:ml-1.5 md:peer-data-[variant=inset]:min-h-[calc(100svh-1.5rem)]">
					<header className="border-border/75 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6">
						<div className="flex min-w-0 items-center gap-2.5">
							<AnimatedSidebarTrigger className="text-muted-foreground hover:bg-muted hover:text-foreground flex size-8 shrink-0 md:hidden">
								<PanelLeft aria-hidden="true" className="size-4" />
							</AnimatedSidebarTrigger>
							<Breadcrumb className="font-heading text-xs font-bold">
								<BreadcrumbList>
									{inSettings ? (
										<BreadcrumbItem key="settings">
											<BreadcrumbLink
												render={(props) => (
													<Link to="/app/settings/profile" {...props} />
												)}
											>
												Settings
											</BreadcrumbLink>
										</BreadcrumbItem>
									) : (
										<BreadcrumbItem key="workspace">
											<BreadcrumbPage>Workspace</BreadcrumbPage>
										</BreadcrumbItem>
									)}
									{(() => {
										const label = inSettings
											? activeSettingsItem?.label
											: pathname === projectsRoute?.to
												? projectsRoute.label
												: activeFinanceItem?.label;
										return label ? (
											<BreadcrumbItem key={`crumb-${label}`}>
												<BreadcrumbSeparator />
												<BreadcrumbPage>{label}</BreadcrumbPage>
											</BreadcrumbItem>
										) : null;
									})()}
								</BreadcrumbList>
							</Breadcrumb>

							{activeOrg &&
								(activeOrg.isSupportSession ||
									activeOrg.memberStatus === "suspended" ||
									activeOrg.status !== "active") && (
									<StatusBadge
										tone={
											activeOrg.isSupportSession
												? "support"
												: activeOrg.memberStatus === "suspended"
													? "suspended"
													: "archived"
										}
										label={
											activeOrg.isSupportSession
												? "Support"
												: activeOrg.memberStatus === "suspended"
													? "Suspended"
													: activeOrg.status
										}
									/>
								)}
						</div>

						<div className="flex shrink-0 items-center gap-2.5">
							{activeSupport && (
								<div className="bg-gold/25 border-gold/50 hidden items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex">
									<Headphones className="size-3.5" aria-hidden="true" />
									<span className="max-w-44 truncate">
										{activeSupport.orgName}
									</span>
									<Button
										type="button"
										size="xs"
										variant="outline"
										className="h-6 px-2 text-xs"
										disabled={endSupportMutation.isPending}
										onClick={() =>
											endSupportMutation.mutate({
												supportSessionId: activeSupport.id,
											})
										}
									>
										End
									</Button>
								</div>
							)}
							<ThemeToggle />
						</div>
					</header>

					<div
						className={cn(
							"mx-auto w-full max-w-[1120px] min-w-0 flex-1 px-4 py-6 sm:px-7 sm:py-7",
							// Settings carries its own menu column, so it gets the extra width.
							inSettings && "mx-0 max-w-[1360px]",
						)}
					>
						<Outlet />
					</div>
				</AnimatedSidebarInset>

				<ConfirmDialog
					open={createOrgOpen}
					title="New organization"
					description="Create an isolated tenant workspace."
					confirmLabel="Create"
					busy={createOrgMutation.isPending}
					onClose={() => setCreateOrgOpen(false)}
					onConfirm={() => {
						if (!orgName.trim() || !orgSlug.trim()) return;
						createOrgMutation.mutate({
							name: orgName.trim(),
							slug: orgSlug.trim(),
						});
					}}
				>
					<div className="grid gap-3">
						<Input
							id="modal-org-name"
							label="Name"
							placeholder="Acme Finance"
							value={orgName}
							onChange={(val) => {
								setOrgName(val);
								setOrgSlug(slugify(val));
							}}
							classNames={{ field: "h-10 bg-card", input: "text-sm" }}
						/>
						<Input
							id="modal-org-slug"
							label="Slug"
							placeholder="acme-finance"
							value={orgSlug}
							onChange={setOrgSlug}
							classNames={{
								field: "h-10 bg-card",
								input: "font-mono text-sm",
							}}
						/>
					</div>
				</ConfirmDialog>
			</AnimatedSidebarProvider>
		</TooltipProvider>
	);
}
