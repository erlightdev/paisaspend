import { Button } from "@paisaspend/ui/components/button";
import { Checkbox } from "@paisaspend/ui/components/motion/checkbox";
import { Input } from "@paisaspend/ui/components/motion/input";
import { PasswordStrengthMeter } from "@paisaspend/ui/components/motion/password-strength";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@paisaspend/ui/components/motion/tabs";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation } from "@tanstack/react-query";
import {
	Ban,
	Eye,
	EyeOff,
	KeyRound,
	LogOut,
	Plus,
	Save,
	Shield,
	Trash2,
	UserCheck,
	UserMinus,
	UserPlus,
	X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";
import { StatusBadge } from "./status-badge";

type GenderOption = "male" | "female" | "other";

export type PlatformUserDetail = {
	id: string;
	name: string;
	firstName: string | null;
	lastName: string | null;
	gender: string | null;
	onboardingCompletedAt: Date | string | null;
	email: string;
	emailVerified: boolean;
	banned: boolean;
	banReason: string | null;
	platformRoles: Array<{ id: string; slug: string; name: string }>;
	organizations: Array<{
		organizationId: string;
		organizationName: string;
		organizationSlug: string;
		memberStatus: string;
		role: string;
	}>;
};

export type PlatformOrgSummary = {
	id: string;
	name: string;
	slug: string;
};

export type PlatformRoleOption = {
	id: string;
	slug: string;
	name: string;
};

const GENDER_OPTIONS: Array<{ value: GenderOption; label: string }> = [
	{ value: "male", label: "Male" },
	{ value: "female", label: "Female" },
	{ value: "other", label: "Other" },
];

const ORG_ROLE_OPTIONS = [
	{ id: "sys:org:organization_member", label: "Organization Member" },
	{ id: "sys:org:organization_admin", label: "Organization Admin" },
	{ id: "sys:org:organization_owner", label: "Organization Owner" },
];

export function PlatformUserDialog({
	open,
	mode,
	user,
	organizations,
	assignablePlatformRoles,
	canUpdateUsers,
	canBanUsers,
	canDeleteUsers,
	canManageOrgs,
	isPlatformOwner,
	currentUserId,
	onClose,
	onMutated,
}: {
	open: boolean;
	mode: "create" | "manage";
	user: PlatformUserDetail | null;
	organizations: readonly PlatformOrgSummary[];
	assignablePlatformRoles: readonly PlatformRoleOption[];
	canUpdateUsers: boolean;
	canBanUsers: boolean;
	canDeleteUsers: boolean;
	canManageOrgs: boolean;
	isPlatformOwner: boolean;
	currentUserId: string;
	onClose: () => void;
	onMutated: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const titleId = useId();
	const [subTab, setSubTab] = useState("profile");

	// Shared profile fields
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [gender, setGender] = useState<GenderOption | null>(null);
	const [emailVerified, setEmailVerified] = useState(true);
	const [onboardingCompleted, setOnboardingCompleted] = useState(false);

	// Security & role fields
	const [password, setPassword] = useState("");
	const [revealPassword, setRevealPassword] = useState(false);
	const [revokeSessionsOnReset, setRevokeSessionsOnReset] = useState(true);
	const [roleIds, setRoleIds] = useState<string[]>([]);
	const [banReason, setBanReason] = useState("");

	// Organization membership fields
	const [selectedOrgId, setSelectedOrgId] = useState("");
	const [selectedOrgRoleId, setSelectedOrgRoleId] = useState(
		"sys:org:organization_member",
	);

	// Delete confirmation
	const [confirmEmail, setConfirmEmail] = useState("");

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	useEffect(() => {
		if (!open) return;
		setSubTab("profile");
		setPassword("");
		setRevealPassword(false);
		setRevokeSessionsOnReset(true);
		setConfirmEmail("");
		if (mode === "create") {
			setFirstName("");
			setLastName("");
			setEmail("");
			setGender(null);
			setEmailVerified(true);
			setOnboardingCompleted(false);
			setRoleIds([]);
			setBanReason("");
			setSelectedOrgId("");
			setSelectedOrgRoleId("sys:org:organization_member");
		} else if (user) {
			setFirstName(user.firstName ?? "");
			setLastName(user.lastName ?? "");
			setEmail(user.email);
			setGender(
				user.gender === "male" ||
					user.gender === "female" ||
					user.gender === "other"
					? user.gender
					: null,
			);
			setEmailVerified(user.emailVerified);
			setOnboardingCompleted(Boolean(user.onboardingCompletedAt));
			setRoleIds(user.platformRoles.map((r) => r.id));
			setBanReason(user.banReason ?? "");
			const defaultOrg =
				organizations.find(
					(o) => !user.organizations.some((m) => m.organizationId === o.id),
				) ?? organizations[0];
			setSelectedOrgId(defaultOrg?.id ?? "");
			setSelectedOrgRoleId("sys:org:organization_member");
		}
	}, [mode, open, organizations, user]);

	const createMutation = useMutation(
		orpc.platform.createUser.mutationOptions({
			onSuccess: (created) => {
				toast.success(`Created user ${created?.email ?? ""}`);
				onMutated();
				onClose();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const updateProfileMutation = useMutation(
		orpc.platform.updateUser.mutationOptions({
			onSuccess: () => {
				toast.success("User profile updated");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const assignRolesMutation = useMutation(
		orpc.platform.assignPlatformRoles.mutationOptions({
			onSuccess: () => {
				toast.success("Platform roles updated");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const resetPasswordMutation = useMutation(
		orpc.platform.setUserPassword.mutationOptions({
			onSuccess: () => {
				toast.success("Password updated");
				setPassword("");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const revokeSessionsMutation = useMutation(
		orpc.platform.revokeUserSessions.mutationOptions({
			onSuccess: () => {
				toast.success("All active sessions revoked");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const banMutation = useMutation(
		orpc.platform.setUserBanStatus.mutationOptions({
			onSuccess: () => {
				toast.success("User status updated");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const addToOrgMutation = useMutation(
		orpc.platform.manageOrganizationMember.mutationOptions({
			onSuccess: () => {
				toast.success("Organization membership updated");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const removeFromOrgMutation = useMutation(
		orpc.platform.removeOrganizationMember.mutationOptions({
			onSuccess: () => {
				toast.success("Removed user from organization");
				onMutated();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const deleteUserMutation = useMutation(
		orpc.platform.deleteUser.mutationOptions({
			onSuccess: () => {
				toast.success("User permanently deleted");
				onMutated();
				onClose();
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const busy =
		createMutation.isPending ||
		updateProfileMutation.isPending ||
		assignRolesMutation.isPending ||
		resetPasswordMutation.isPending ||
		revokeSessionsMutation.isPending ||
		banMutation.isPending ||
		addToOrgMutation.isPending ||
		removeFromOrgMutation.isPending ||
		deleteUserMutation.isPending;

	const isSelf = user?.id === currentUserId;
	const targetIsOwner =
		user?.platformRoles.some((r) => r.slug === "platform_owner") ?? false;
	const canEditTarget = !targetIsOwner || isPlatformOwner;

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
			className="border-border bg-card text-card-foreground rounded-card shadow-float m-auto w-[min(640px,calc(100vw-2rem))] overflow-visible border p-6"
		>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2
						id={titleId}
						className="font-heading flex items-center gap-2 text-lg font-extrabold text-balance"
					>
						<UserPlus className="text-primary size-4.5 shrink-0" />
						{mode === "create"
							? "Create user account"
							: (user?.name ?? "Manage user")}
					</h2>
					<p className="text-muted-foreground mt-1 text-xs">
						{mode === "create"
							? "Provision a user account with credentials, optional platform roles, and initial workspace membership."
							: user
								? `${user.email} · ${user.organizations.length} organization memberships`
								: ""}
					</p>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={busy}
					onClick={onClose}
					aria-label="Close dialog"
					className="cursor-pointer"
				>
					<X className="size-4" />
				</Button>
			</div>

			{mode === "create" ? (
				<form
					className="mt-5 grid gap-3.5"
					onSubmit={(e) => {
						e.preventDefault();
						createMutation.mutate({
							firstName: firstName.trim(),
							lastName: lastName.trim(),
							email: email.trim(),
							password,
							gender,
							emailVerified,
							markOnboardingComplete: onboardingCompleted,
							platformRoleIds: roleIds,
							initialOrganizationId: selectedOrgId || null,
							initialOrganizationRoleId: selectedOrgRoleId,
						});
					}}
				>
					<div className="grid gap-3 sm:grid-cols-2">
						<Input
							id="plat-user-create-first"
							label="First name (optional)"
							value={firstName}
							onChange={setFirstName}
							placeholder="Alex"
							classNames={{ field: "h-10 bg-background", input: "text-sm" }}
						/>
						<Input
							id="plat-user-create-last"
							label="Last name (optional)"
							value={lastName}
							onChange={setLastName}
							placeholder="Doe"
							classNames={{ field: "h-10 bg-background", input: "text-sm" }}
						/>
					</div>

					<Input
						id="plat-user-create-email"
						label="Email address"
						type="email"
						value={email}
						onChange={setEmail}
						placeholder="member@company.com"
						required
						classNames={{ field: "h-10 bg-background", input: "text-sm" }}
					/>

					<div className="grid gap-1">
						<Input
							id="plat-user-create-pw"
							label="Initial password"
							type={revealPassword ? "text" : "password"}
							value={password}
							onChange={setPassword}
							placeholder="At least 8 characters"
							required
							rightIcon={
								<button
									type="button"
									onClick={() => setRevealPassword((v) => !v)}
									aria-label={
										revealPassword ? "Hide password" : "Show password"
									}
									className="text-muted-foreground hover:text-foreground cursor-pointer"
								>
									{revealPassword ? (
										<EyeOff className="size-4" />
									) : (
										<Eye className="size-4" />
									)}
								</button>
							}
							classNames={{ field: "h-10 bg-background", input: "text-sm" }}
						/>
						<PasswordStrengthMeter password={password} className="pt-1" />
					</div>

					<div className="space-y-1.5">
						<span className="text-foreground text-xs font-semibold">
							Gender (optional)
						</span>
						<div className="grid grid-cols-3 gap-2">
							{GENDER_OPTIONS.map((opt) => (
								<button
									key={opt.value}
									type="button"
									aria-pressed={gender === opt.value}
									onClick={() =>
										setGender((cur) => (cur === opt.value ? null : opt.value))
									}
									className={cn(
										"h-9 cursor-pointer rounded-lg border text-xs font-medium transition-colors",
										gender === opt.value
											? "border-primary bg-primary/15 text-foreground"
											: "border-border bg-background text-muted-foreground hover:text-foreground",
									)}
								>
									{opt.label}
								</button>
							))}
						</div>
					</div>

					{organizations.length > 0 && (
						<div className="grid gap-3 sm:grid-cols-2">
							<div className="flex flex-col gap-1.5">
								<span className="text-foreground text-xs font-semibold">
									Initial organization (optional)
								</span>
								<Select
									value={selectedOrgId || "__none__"}
									onValueChange={(v) =>
										setSelectedOrgId(v === "__none__" ? "" : v)
									}
								>
									<SelectTrigger className="bg-background h-10 text-xs">
										<SelectValue placeholder="None (user onboards later)" />
									</SelectTrigger>
									<SelectContent className="bg-card z-30">
										<SelectItem value="__none__">
											None (user onboards later)
										</SelectItem>
										{organizations.map((org) => (
											<SelectItem key={org.id} value={org.id}>
												{org.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							{selectedOrgId && (
								<div className="flex flex-col gap-1.5">
									<span className="text-foreground text-xs font-semibold">
										Role in organization
									</span>
									<Select
										value={selectedOrgRoleId}
										onValueChange={setSelectedOrgRoleId}
									>
										<SelectTrigger className="bg-background h-10 text-xs">
											<SelectValue />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											{ORG_ROLE_OPTIONS.map((r) => (
												<SelectItem key={r.id} value={r.id}>
													{r.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							)}
						</div>
					)}

					<div className="flex flex-wrap gap-3">
						<Checkbox
							id="plat-user-create-verified"
							label="Mark email verified"
							checked={emailVerified}
							onCheckedChange={(v) => setEmailVerified(Boolean(v))}
							className="text-xs font-medium"
						/>
						<Checkbox
							id="plat-user-create-onboarded"
							label="Skip onboarding wizard"
							checked={onboardingCompleted || Boolean(selectedOrgId)}
							disabled={Boolean(selectedOrgId)}
							onCheckedChange={(v) => setOnboardingCompleted(Boolean(v))}
							className="text-xs font-medium"
						/>
					</div>

					{assignablePlatformRoles.length > 0 && (
						<div className="space-y-1.5">
							<span className="text-foreground text-xs font-semibold">
								Platform staff roles (optional)
							</span>
							<div className="flex flex-wrap gap-2">
								{assignablePlatformRoles.map((r) => (
									<Checkbox
										key={r.id}
										id={`plat-create-role-${r.id}`}
										label={r.name}
										checked={roleIds.includes(r.id)}
										onCheckedChange={(checked) =>
											setRoleIds((prev) =>
												checked
													? [...prev, r.id]
													: prev.filter((id) => id !== r.id),
											)
										}
										className="border-border bg-background rounded-xl border px-2.5 py-1.5 text-xs font-medium"
									/>
								))}
							</div>
						</div>
					)}

					<div className="flex justify-end gap-2 pt-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onClose}
							disabled={busy}
							className="cursor-pointer rounded-full"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							size="sm"
							disabled={busy || !email.trim() || password.length < 8}
							className="cursor-pointer rounded-full"
						>
							<Plus className="size-3.5" />
							Create user
						</Button>
					</div>
				</form>
			) : user ? (
				<div className="mt-4">
					<Tabs value={subTab} onValueChange={setSubTab} variant="underline">
						<TabsList aria-label="User management sections">
							<TabsTrigger value="profile">Profile</TabsTrigger>
							<TabsTrigger value="security">Access &amp; Security</TabsTrigger>
							<TabsTrigger value="orgs">
								Orgs ({user.organizations.length})
							</TabsTrigger>
							{canDeleteUsers && !isSelf && (
								<TabsTrigger value="danger">Danger</TabsTrigger>
							)}
						</TabsList>

						<TabsContent value="profile" className="pt-4">
							<form
								className="grid gap-3.5"
								onSubmit={(e) => {
									e.preventDefault();
									updateProfileMutation.mutate({
										userId: user.id,
										firstName: firstName.trim() || null,
										lastName: lastName.trim() || null,
										email: email.trim(),
										gender,
										emailVerified,
										onboardingCompleted,
									});
								}}
							>
								<div className="grid gap-3 sm:grid-cols-2">
									<Input
										id="plat-user-edit-first"
										label="First name"
										disabled={!canUpdateUsers || !canEditTarget}
										value={firstName}
										onChange={setFirstName}
										classNames={{
											field: "h-10 bg-background",
											input: "text-sm",
										}}
									/>
									<Input
										id="plat-user-edit-last"
										label="Last name"
										disabled={!canUpdateUsers || !canEditTarget}
										value={lastName}
										onChange={setLastName}
										classNames={{
											field: "h-10 bg-background",
											input: "text-sm",
										}}
									/>
								</div>

								<Input
									id="plat-user-edit-email"
									label="Email address"
									type="email"
									disabled={!canUpdateUsers || !canEditTarget}
									value={email}
									onChange={setEmail}
									required
									classNames={{ field: "h-10 bg-background", input: "text-sm" }}
								/>

								<div className="space-y-1.5">
									<span className="text-foreground text-xs font-semibold">
										Gender
									</span>
									<div className="grid grid-cols-3 gap-2">
										{GENDER_OPTIONS.map((opt) => (
											<button
												key={opt.value}
												type="button"
												disabled={!canUpdateUsers || !canEditTarget}
												aria-pressed={gender === opt.value}
												onClick={() =>
													setGender((cur) =>
														cur === opt.value ? null : opt.value,
													)
												}
												className={cn(
													"h-9 cursor-pointer rounded-lg border text-xs font-medium transition-colors disabled:opacity-50",
													gender === opt.value
														? "border-primary bg-primary/15 text-foreground"
														: "border-border bg-background text-muted-foreground hover:text-foreground",
												)}
											>
												{opt.label}
											</button>
										))}
									</div>
								</div>

								<div className="flex flex-wrap gap-4">
									<Checkbox
										id="plat-user-edit-verified"
										label="Email verified"
										disabled={!canUpdateUsers || !canEditTarget}
										checked={emailVerified}
										onCheckedChange={(v) => setEmailVerified(Boolean(v))}
										className="text-xs font-medium"
									/>
									<Checkbox
										id="plat-user-edit-onboarded"
										label="Onboarding completed"
										disabled={!canUpdateUsers || !canEditTarget}
										checked={onboardingCompleted}
										onCheckedChange={(v) => setOnboardingCompleted(Boolean(v))}
										className="text-xs font-medium"
									/>
								</div>

								{canUpdateUsers && canEditTarget && (
									<div className="flex justify-end pt-1">
										<Button
											type="submit"
											size="sm"
											disabled={busy || !email.trim()}
											className="cursor-pointer rounded-full"
										>
											<Save className="size-3.5" />
											Save profile
										</Button>
									</div>
								)}
							</form>
						</TabsContent>

						<TabsContent value="security" className="space-y-4 pt-4">
							{canUpdateUsers && canEditTarget && (
								<>
									<div className="border-border bg-background/50 space-y-2.5 rounded-xl border p-3.5">
										<div className="flex items-center justify-between">
											<span className="flex items-center gap-1.5 text-xs font-semibold">
												<Shield className="size-3.5" />
												Platform roles
											</span>
											<Button
												type="button"
												size="xs"
												disabled={busy}
												onClick={() =>
													assignRolesMutation.mutate({
														userId: user.id,
														roleIds,
													})
												}
												className="cursor-pointer rounded-full"
											>
												Save roles
											</Button>
										</div>
										<div className="flex flex-wrap gap-2">
											{assignablePlatformRoles.map((r) => (
												<Checkbox
													key={r.id}
													id={`plat-edit-role-${r.id}`}
													label={r.name}
													checked={roleIds.includes(r.id)}
													onCheckedChange={(checked) =>
														setRoleIds((prev) =>
															checked
																? [...prev, r.id]
																: prev.filter((id) => id !== r.id),
														)
													}
													className="border-border bg-card rounded-xl border px-2.5 py-1 text-xs font-medium"
												/>
											))}
										</div>
									</div>

									<form
										className="border-border bg-background/50 space-y-2.5 rounded-xl border p-3.5"
										onSubmit={(e) => {
											e.preventDefault();
											resetPasswordMutation.mutate({
												userId: user.id,
												newPassword: password,
												revokeSessions: revokeSessionsOnReset,
											});
										}}
									>
										<div className="flex items-center gap-1.5 text-xs font-semibold">
											<KeyRound className="size-3.5" />
											Set new password
										</div>
										<div className="flex flex-col gap-2 sm:flex-row sm:items-end">
											<div className="flex-1">
												<Input
													id="plat-user-reset-pw"
													label="New password"
													type={revealPassword ? "text" : "password"}
													value={password}
													onChange={setPassword}
													placeholder="Min 8 characters"
													rightIcon={
														<button
															type="button"
															onClick={() => setRevealPassword((v) => !v)}
															className="text-muted-foreground hover:text-foreground cursor-pointer"
														>
															{revealPassword ? (
																<EyeOff className="size-4" />
															) : (
																<Eye className="size-4" />
															)}
														</button>
													}
													classNames={{
														field: "h-9 bg-card",
														input: "text-sm",
													}}
												/>
											</div>
											<Button
												type="submit"
												size="sm"
												disabled={busy || password.length < 8}
												className="h-9 cursor-pointer rounded-full"
											>
												Update password
											</Button>
										</div>
										{password.length > 0 && (
											<PasswordStrengthMeter password={password} />
										)}
										<Checkbox
											id="plat-user-reset-revoke"
											label="Revoke existing sessions on password reset"
											checked={revokeSessionsOnReset}
											onCheckedChange={(v) =>
												setRevokeSessionsOnReset(Boolean(v))
											}
											className="text-xs"
										/>
									</form>
								</>
							)}

							{!isSelf && canEditTarget && (
								<div className="border-border bg-background/50 space-y-3 rounded-xl border p-3.5">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<span className="text-xs font-semibold">
											Sessions &amp; account standing
										</span>
										{canUpdateUsers && (
											<Button
												type="button"
												variant="outline"
												size="xs"
												disabled={busy}
												onClick={() =>
													revokeSessionsMutation.mutate({ userId: user.id })
												}
												className="cursor-pointer rounded-full"
											>
												<LogOut className="size-3" />
												Revoke all sessions
											</Button>
										)}
									</div>

									{canBanUsers && (
										<div className="flex flex-col gap-2 sm:flex-row sm:items-end">
											<div className="flex-1">
												<Input
													id="plat-user-ban-reason"
													label="Ban reason (optional)"
													value={banReason}
													onChange={setBanReason}
													placeholder="Terms violation / abusive activity"
													classNames={{
														field: "h-9 bg-card",
														input: "text-sm",
													}}
												/>
											</div>
											<Button
												type="button"
												variant={user.banned ? "outline" : "destructive"}
												size="sm"
												disabled={busy}
												onClick={() =>
													banMutation.mutate({
														userId: user.id,
														banned: !user.banned,
														banReason: banReason.trim() || undefined,
													})
												}
												className="h-9 cursor-pointer rounded-full"
											>
												{user.banned ? (
													<>
														<UserCheck className="size-3.5" />
														Unban user
													</>
												) : (
													<>
														<Ban className="size-3.5" />
														Ban user
													</>
												)}
											</Button>
										</div>
									)}
								</div>
							)}
						</TabsContent>

						<TabsContent value="orgs" className="space-y-4 pt-4">
							{canManageOrgs && organizations.length > 0 && (
								<form
									className="border-border bg-background/60 grid gap-2.5 rounded-xl border p-3 sm:grid-cols-[1.3fr_1fr_auto]"
									onSubmit={(e) => {
										e.preventDefault();
										if (!selectedOrgId) return;
										addToOrgMutation.mutate({
											organizationId: selectedOrgId,
											userId: user.id,
											roleIds: [selectedOrgRoleId],
											status: "active",
										});
									}}
								>
									<Select
										value={selectedOrgId}
										onValueChange={setSelectedOrgId}
									>
										<SelectTrigger className="bg-card h-9 text-xs">
											<SelectValue placeholder="Select organization" />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											{organizations.map((org) => (
												<SelectItem key={org.id} value={org.id}>
													{org.name}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Select
										value={selectedOrgRoleId}
										onValueChange={setSelectedOrgRoleId}
									>
										<SelectTrigger className="bg-card h-9 text-xs">
											<SelectValue />
										</SelectTrigger>
										<SelectContent className="bg-card z-30">
											{ORG_ROLE_OPTIONS.map((r) => (
												<SelectItem key={r.id} value={r.id}>
													{r.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Button
										type="submit"
										size="sm"
										disabled={busy || !selectedOrgId}
										className="h-9 cursor-pointer rounded-full"
									>
										<Plus className="size-3.5" />
										Add / Set role
									</Button>
								</form>
							)}

							<div className="divide-border max-h-56 divide-y overflow-y-auto rounded-xl border">
								{user.organizations.length === 0 ? (
									<p className="text-muted-foreground p-4 text-xs">
										User is not a member of any organization yet.
									</p>
								) : (
									user.organizations.map((org) => (
										<div
											key={org.organizationId}
											className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
										>
											<div className="min-w-0">
												<div className="truncate font-medium">
													{org.organizationName}
												</div>
												<div className="text-muted-foreground truncate font-mono text-xs">
													/{org.organizationSlug}
												</div>
											</div>
											<div className="flex items-center gap-1.5">
												<StatusBadge
													tone="system"
													label={org.role.replace(/_/g, " ")}
													showIcon={false}
												/>
												{canManageOrgs && (
													<Button
														type="button"
														variant="ghost"
														size="icon-xs"
														disabled={busy}
														title="Remove from organization"
														onClick={() =>
															removeFromOrgMutation.mutate({
																organizationId: org.organizationId,
																userId: user.id,
															})
														}
														className="text-muted-foreground hover:text-destructive cursor-pointer"
													>
														<UserMinus className="size-3.5" />
													</Button>
												)}
											</div>
										</div>
									))
								)}
							</div>
						</TabsContent>

						{canDeleteUsers && !isSelf && (
							<TabsContent value="danger" className="space-y-3 pt-4">
								<p className="text-muted-foreground text-xs leading-relaxed">
									Permanently deleting{" "}
									<span className="text-foreground font-semibold">
										{user.name}
									</span>{" "}
									removes their credentials, sessions, and memberships. Type{" "}
									<span className="text-foreground font-mono font-semibold">
										{user.email}
									</span>{" "}
									to confirm.
								</p>
								<Input
									id="plat-user-delete-confirm"
									label="Confirm user email"
									value={confirmEmail}
									onChange={setConfirmEmail}
									placeholder={user.email}
									classNames={{
										field: "h-10 bg-background",
										input: "font-mono text-sm",
									}}
								/>
								<div className="flex justify-end">
									<Button
										type="button"
										variant="destructive"
										size="sm"
										disabled={
											busy ||
											confirmEmail.trim().toLowerCase() !==
												user.email.toLowerCase()
										}
										onClick={() =>
											deleteUserMutation.mutate({
												userId: user.id,
												confirmEmail: confirmEmail.trim().toLowerCase(),
											})
										}
										className="cursor-pointer rounded-full"
									>
										<Trash2 className="size-3.5" />
										Delete user permanently
									</Button>
								</div>
							</TabsContent>
						)}
					</Tabs>
				</div>
			) : null}
		</dialog>
	);
}
