import { ORPCError } from "@orpc/client";
import {
	buildDefaultOrgName,
	slugifyOrgName,
	splitFullName,
} from "@paisaspend/api/rbac/org-policy";
import { Button, buttonVariants } from "@paisaspend/ui/components/button";
import { StatefulButton } from "@paisaspend/ui/components/motion/button/stateful";
import { Input } from "@paisaspend/ui/components/motion/input";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import {
	AlertCircle,
	ArrowLeft,
	ArrowRight,
	CheckCircle2,
	Loader2,
	LogOut,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth/auth-shell";
import { ensureSessionRbacContext } from "@/lib/rbac-guard";
import { useSignOut } from "@/lib/use-sign-out";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/onboarding")({
	beforeLoad: async ({ context }) => {
		const rbac = await ensureSessionRbacContext(
			context.queryClient,
			context.orpc,
			context.session.user.id,
		);
		if (rbac.user.onboardingCompletedAt) {
			throw redirect({ to: "/app/user/dashboard", replace: true });
		}
	},
	component: OnboardingPage,
});

type GenderOption = "male" | "female" | "other";

const GENDER_OPTIONS: { value: GenderOption; label: string }[] = [
	{ value: "male", label: "Male" },
	{ value: "female", label: "Female" },
	{ value: "other", label: "Other" },
];

const ONBOARDING_INPUT_CLASS = {
	label: "text-sm font-medium",
	field: "min-h-11 rounded-lg bg-card border-input",
	input: "text-sm",
};

function OnboardingPage() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const signOut = useSignOut("/login");
	const rbacQuery = useQuery(orpc.rbac.context.queryOptions());
	const rbac = rbacQuery.data;

	const [step, setStep] = useState<1 | 2>(1);
	const [initializedFromUser, setInitializedFromUser] = useState(false);

	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [gender, setGender] = useState<GenderOption | null>(null);
	const [step1Error, setStep1Error] = useState<string | null>(null);

	const [orgName, setOrgName] = useState("");
	const [orgSlug, setOrgSlug] = useState("");
	const [orgNameTouched, setOrgNameTouched] = useState(false);
	const [orgSlugTouched, setOrgSlugTouched] = useState(false);
	const [debouncedSlug, setDebouncedSlug] = useState("");

	useEffect(() => {
		if (!rbac) return;
		if (rbac.user.onboardingCompletedAt) {
			navigate({ to: "/app/user/dashboard", replace: true });
			return;
		}
		if (!initializedFromUser) {
			const split = splitFullName(rbac.user.name ?? "");
			const initialFirst = rbac.user.firstName ?? split.firstName;
			const initialLast = rbac.user.lastName ?? split.lastName;
			setFirstName(initialFirst);
			setLastName(initialLast);
			setGender(
				rbac.user.gender === "male" ||
					rbac.user.gender === "female" ||
					rbac.user.gender === "other"
					? rbac.user.gender
					: null,
			);
			const autoName = buildDefaultOrgName(initialFirst, initialLast);
			setOrgName(autoName);
			setOrgSlug(slugifyOrgName(autoName));
			setInitializedFromUser(true);
		}
	}, [initializedFromUser, navigate, rbac]);

	// Keep auto-generated org name & slug in sync while untouched
	useEffect(() => {
		if (!orgNameTouched) {
			const autoName = buildDefaultOrgName(firstName, lastName);
			setOrgName(autoName);
			if (!orgSlugTouched) {
				setOrgSlug(slugifyOrgName(autoName));
			}
		}
	}, [firstName, lastName, orgNameTouched, orgSlugTouched]);

	// Debounce slug for availability checks
	useEffect(() => {
		const normalized = orgSlug.trim().toLowerCase();
		const timer = setTimeout(() => {
			setDebouncedSlug(normalized);
		}, 250);
		return () => clearTimeout(timer);
	}, [orgSlug]);

	const completeMutation = useMutation(
		orpc.onboarding.complete.mutationOptions({
			onSuccess: async () => {
				// The new workspace now owns this slug, so a fresh availability
				// check would report it as taken. Drop it instead of refetching.
				queryClient.removeQueries({
					queryKey: orpc.organization.checkAvailability.key(),
				});
				await queryClient.invalidateQueries();
				toast.success("Workspace created!");
				navigate({ to: "/app/user/dashboard", replace: true });
			},
			onError: (err) => {
				if (err instanceof ORPCError && err.code === "CONFLICT") {
					// Someone claimed the slug between the check and submit:
					// re-check so the inline message and suggestion update.
					void availabilityQuery.refetch();
				}
				toast.error(err.message || "Could not finish onboarding.");
			},
		}),
	);
	const isSubmitting = completeMutation.isPending || completeMutation.isSuccess;

	const availabilityQuery = useQuery({
		...orpc.organization.checkAvailability.queryOptions({
			input: { slug: debouncedSlug },
		}),
		enabled: step === 2 && debouncedSlug.length > 0 && !isSubmitting,
		staleTime: 0,
		retry: 1,
	});

	const autoGeneratedName = buildDefaultOrgName(firstName, lastName);
	const isSlugSettled =
		debouncedSlug.length > 0 && debouncedSlug === orgSlug.trim().toLowerCase();
	const availability = isSlugSettled ? availabilityQuery.data : undefined;
	const isCheckingAvailability =
		!isSubmitting &&
		step === 2 &&
		orgSlug.trim().length > 0 &&
		(!isSlugSettled || availabilityQuery.isFetching);
	const availabilityFailed =
		isSlugSettled && !availability && availabilityQuery.isError;

	const handleContinueStep1 = (e: React.FormEvent) => {
		e.preventDefault();
		if (!firstName.trim()) {
			setStep1Error("Enter your first name.");
			return;
		}
		if (!lastName.trim()) {
			setStep1Error("Enter your last name.");
			return;
		}
		setStep1Error(null);
		if (!orgNameTouched) {
			const generated = buildDefaultOrgName(firstName, lastName);
			setOrgName(generated);
			if (!orgSlugTouched) {
				setOrgSlug(slugifyOrgName(generated));
			}
		}
		setStep(2);
	};

	const handleComplete = (e: React.FormEvent) => {
		e.preventDefault();
		if (isSubmitting || isCheckingAvailability) return;
		if (!orgName.trim() || orgName.trim().length < 2) {
			toast.error("Workspace name must be at least 2 characters.");
			return;
		}
		if (!availability?.available) {
			toast.error("Choose an available URL slug.");
			return;
		}
		completeMutation.mutate({
			firstName: firstName.trim(),
			lastName: lastName.trim(),
			gender,
			organizationName: orgName.trim(),
			organizationSlug: orgSlug.trim().toLowerCase(),
		});
	};

	return (
		<AuthShell
			title={step === 1 ? "Tell us about you" : "Name your workspace"}
			subtitle={
				step === 1
					? "Personalizes your profile and workspace."
					: "Set your workspace name and URL."
			}
			showSocialAuth={false}
			headerActions={
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="cursor-pointer gap-1.5"
					onClick={async () => {
						await signOut();
					}}
				>
					<LogOut className="size-3.5" />
					Sign out
				</Button>
			}
		>
			<div className="mb-5 space-y-2.5">
				<div className="flex items-center justify-between text-xs font-medium">
					<span className="text-muted-foreground tabular-nums">
						Step {step} of 2
					</span>
					<span className="text-foreground">
						{step === 1 ? "Profile" : "Workspace"}
					</span>
				</div>
				<div className="bg-muted grid h-1.5 grid-cols-2 gap-1.5 overflow-hidden rounded-full p-0.5">
					<div className="bg-primary rounded-full transition-all" />
					<div
						className={cn(
							"rounded-full transition-colors",
							step === 2 ? "bg-primary" : "bg-transparent",
						)}
					/>
				</div>
			</div>

			{step === 1 ? (
				<form onSubmit={handleContinueStep1} className="grid gap-4">
					<div className="grid gap-3 sm:grid-cols-2">
						<Input
							label="First name"
							value={firstName}
							onChange={(value) => {
								setFirstName(value);
								setStep1Error(null);
							}}
							placeholder="Alex"
							autoComplete="given-name"
							classNames={ONBOARDING_INPUT_CLASS}
							required
						/>
						<Input
							label="Last name"
							value={lastName}
							onChange={(value) => {
								setLastName(value);
								setStep1Error(null);
							}}
							placeholder="Doe"
							autoComplete="family-name"
							classNames={ONBOARDING_INPUT_CLASS}
							required
						/>
					</div>

					<div className="space-y-2">
						<div className="flex items-center justify-between">
							<span className="text-foreground text-sm font-medium">
								Gender
							</span>
							<span className="text-muted-foreground text-xs">Optional</span>
						</div>
						<div className="grid grid-cols-3 gap-2">
							{GENDER_OPTIONS.map((option) => {
								const selected = gender === option.value;
								return (
									<button
										key={option.value}
										type="button"
										aria-pressed={selected}
										onClick={() =>
											setGender((current) =>
												current === option.value ? null : option.value,
											)
										}
										className={cn(
											"flex h-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium transition-colors outline-none focus-visible:ring-2",
											selected
												? "border-primary bg-primary/15 text-foreground"
												: "border-input bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground",
										)}
									>
										{option.label}
									</button>
								);
							})}
						</div>
					</div>

					{step1Error ? (
						<p className="text-destructive flex items-center gap-1.5 text-sm">
							<AlertCircle className="size-4 shrink-0" />
							{step1Error}
						</p>
					) : null}

					<Button
						type="submit"
						className={buttonVariants({
							variant: "gold",
							className: "mt-1.5 w-full cursor-pointer short:min-h-11",
						})}
					>
						Continue
						<ArrowRight className="size-4" />
					</Button>
				</form>
			) : (
				<form onSubmit={handleComplete} className="grid gap-4">
					<Input
						label="Workspace name"
						value={orgName}
						onChange={(value) => {
							setOrgNameTouched(true);
							setOrgName(value);
							if (!orgSlugTouched) {
								setOrgSlug(slugifyOrgName(value));
							}
						}}
						placeholder={autoGeneratedName}
						classNames={ONBOARDING_INPUT_CLASS}
						disabled={isSubmitting}
						required
					/>

					<div className="space-y-2">
						<Input
							label="URL slug"
							value={orgSlug}
							onChange={(value) => {
								setOrgSlugTouched(true);
								setOrgSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
							}}
							placeholder="alex-workspace"
							classNames={{
								...ONBOARDING_INPUT_CLASS,
								input: "font-mono text-sm",
							}}
							disabled={isSubmitting}
							required
						/>

						<div className="min-h-6 text-xs">
							{isSubmitting ? null : isCheckingAvailability ? (
								<p className="text-muted-foreground flex items-center gap-1.5">
									<Loader2 className="size-3.5 animate-spin" />
									Checking…
								</p>
							) : availability?.available ? (
								<p className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
									<CheckCircle2 className="size-3.5 shrink-0" />
									<span>
										<span className="font-mono font-medium">
											/{availability.normalizedSlug}
										</span>{" "}
										is available
									</span>
								</p>
							) : availability ? (
								<div className="bg-destructive/10 text-destructive flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
									<span className="flex items-center gap-1.5">
										<AlertCircle className="size-3.5 shrink-0" />
										{availability.reason === "invalid"
											? "Use 2+ lowercase letters, numbers, or hyphens."
											: availability.reason === "reserved"
												? `/${availability.normalizedSlug} is reserved.`
												: `/${availability.normalizedSlug} is taken.`}
									</span>
									{availability.suggestedSlug ? (
										<button
											type="button"
											onClick={() => {
												setOrgSlugTouched(true);
												setOrgSlug(availability.suggestedSlug);
											}}
											className="text-foreground cursor-pointer font-mono text-xs font-medium underline underline-offset-2"
										>
											Use /{availability.suggestedSlug}
										</button>
									) : null}
								</div>
							) : availabilityFailed ? (
								<div className="bg-destructive/10 text-destructive flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
									<span className="flex items-center gap-1.5">
										<AlertCircle className="size-3.5 shrink-0" />
										Couldn't check this URL.
									</span>
									<button
										type="button"
										onClick={() => void availabilityQuery.refetch()}
										className="text-foreground cursor-pointer text-xs font-medium underline underline-offset-2"
									>
										Retry
									</button>
								</div>
							) : null}
						</div>
					</div>

					<p className="border-border bg-card text-muted-foreground rounded-lg border px-3 py-2.5 text-xs leading-relaxed">
						You can't leave · Rename anytime · Edit slug every 14 days
					</p>

					<div className="flex items-center gap-2.5 pt-1">
						<Button
							type="button"
							variant="outline"
							onClick={() => setStep(1)}
							disabled={isSubmitting}
							className="short:min-h-11 cursor-pointer gap-1.5"
						>
							<ArrowLeft className="size-4" />
							Back
						</Button>
						<StatefulButton
							type="submit"
							state={
								completeMutation.isPending
									? "loading"
									: completeMutation.isSuccess
										? "success"
										: "idle"
							}
							disabled={
								!isSubmitting &&
								(isCheckingAvailability ||
									!availability?.available ||
									!orgName.trim())
							}
							loadingText="Creating…"
							successText="Workspace ready"
							className={buttonVariants({
								variant: "gold",
								className: "flex-1 cursor-pointer short:min-h-11",
							})}
							icon={<ArrowRight className="size-4" />}
						>
							Create workspace
						</StatefulButton>
					</div>
				</form>
			)}
		</AuthShell>
	);
}
