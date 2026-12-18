import { Button } from "@paisaspend/ui/components/button";
import { Input } from "@paisaspend/ui/components/motion/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@paisaspend/ui/components/motion/select";
import { Skeleton } from "@paisaspend/ui/components/skeleton";
import { cn } from "@paisaspend/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { EmailRow } from "@/components/settings/email-row";
import {
	BENTO,
	FIELD_LABEL,
	SettingsPage,
	SettingsPageHeader,
	TACTILE_INPUT,
	tactile,
} from "@/components/settings/settings-ui";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

type Gender = "male" | "female" | "other";

const PHOTO_SIZE = 256;

/** Crops to a centred square and shrinks it, so the upload stays small. */
async function resizePhoto(file: File): Promise<string> {
	const bitmap = await createImageBitmap(file);
	const side = Math.min(bitmap.width, bitmap.height);
	const canvas = document.createElement("canvas");
	canvas.width = PHOTO_SIZE;
	canvas.height = PHOTO_SIZE;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Your browser can't process images.");
	ctx.drawImage(
		bitmap,
		(bitmap.width - side) / 2,
		(bitmap.height - side) / 2,
		side,
		side,
		0,
		0,
		PHOTO_SIZE,
		PHOTO_SIZE,
	);
	bitmap.close();
	const webp = canvas.toDataURL("image/webp", 0.85);
	// Safari can't encode WebP and falls back to PNG; JPEG is far smaller.
	return webp.startsWith("data:image/webp")
		? webp
		: canvas.toDataURL("image/jpeg", 0.85);
}

function initialsOf(first: string, last: string, fallback: string) {
	const letters = `${first.trim()[0] ?? ""}${last.trim()[0] ?? ""}`;
	return (letters || fallback.trim()[0] || "?").toUpperCase();
}

export function ProfilePage() {
	const queryClient = useQueryClient();
	const profileQuery = useQuery(orpc.account.profile.queryOptions());
	const fileRef = useRef<HTMLInputElement>(null);

	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	// undefined: unchanged; null: removed; string: new photo.
	const [photo, setPhoto] = useState<string | null | undefined>(undefined);
	const [username, setUsername] = useState("");
	const [gender, setGender] = useState<Gender | "">("");

	const profile = profileQuery.data;
	// Older accounts only have `name`; split it for the two fields.
	const [nameFirst = "", ...nameRest] = (profile?.name ?? "").split(" ");
	const baseFirst = profile?.firstName ?? nameFirst;
	const baseLast = profile?.lastName ?? nameRest.join(" ");
	const baseUsername = profile?.username ?? "";
	const baseGender: Gender | "" = profile?.gender ?? "";
	useEffect(() => {
		setFirstName(baseFirst);
		setLastName(baseLast);
		setUsername(baseUsername);
		setGender(baseGender);
		setPhoto(undefined);
	}, [baseFirst, baseLast, baseUsername, baseGender]);

	const shownPhoto = photo === undefined ? profile?.image : photo;
	const dirty =
		Boolean(profile) &&
		(photo !== undefined ||
			firstName.trim() !== baseFirst ||
			lastName.trim() !== baseLast ||
			username.trim().toLowerCase() !== baseUsername ||
			gender !== baseGender);

	const saveProfile = useMutation(
		orpc.account.updateProfile.mutationOptions({
			onSuccess: () => {
				toast.success("Profile saved");
				queryClient.invalidateQueries({
					queryKey: orpc.account.profile.queryKey(),
				});
				queryClient.invalidateQueries({
					queryKey: orpc.rbac.context.queryKey(),
				});
				// Refresh the session so the sidebar shows the new name and photo.
				authClient.$store.notify("$sessionSignal");
			},
			onError: (err) => toast.error(err.message),
		}),
	);

	const onPickPhoto = async (file: File | undefined) => {
		if (!file) return;
		if (!file.type.startsWith("image/")) {
			toast.error("Choose an image file.");
			return;
		}
		try {
			setPhoto(await resizePhoto(file));
		} catch {
			toast.error("Couldn't read that image. Try another one.");
		}
	};

	const submit = () =>
		saveProfile.mutate({
			firstName: firstName.trim(),
			lastName: lastName.trim(),
			username: username.trim().toLowerCase(),
			gender: gender || null,
			...(photo !== undefined ? { image: photo } : {}),
		});

	const reset = () => {
		setFirstName(baseFirst);
		setLastName(baseLast);
		setUsername(baseUsername);
		setGender(baseGender);
		setPhoto(undefined);
	};
	const displayName =
		[firstName, lastName].filter((v) => v.trim()).join(" ") || "Your name";

	return (
		<SettingsPage>
			<SettingsPageHeader
				title="Profile"
				description="How you appear in the sidebar, on invites and to teammates."
			/>

			{profileQuery.isLoading ? (
				<div className="grid gap-3" aria-busy="true">
					<Skeleton className="h-72 rounded-2xl" />
				</div>
			) : (
				<form
					className="grid gap-3"
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<section className={cn(BENTO, "grid gap-5 p-5")}>
						{/* Identity */}
						<div className="flex items-center gap-3.5">
							<div className="relative shrink-0">
								<button
									type="button"
									onClick={() => fileRef.current?.click()}
									aria-label="Change photo"
									className="bg-ink dark:bg-lime dark:text-ink focus-visible:ring-ring font-heading focus-visible:ring-offset-card grid size-12 cursor-pointer place-items-center overflow-hidden rounded-2xl text-base font-extrabold text-white outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
								>
									{shownPhoto ? (
										<img
											src={shownPhoto}
											alt=""
											width={48}
											height={48}
											className="size-full object-cover"
										/>
									) : (
										initialsOf(firstName, lastName, profile?.email ?? "")
									)}
								</button>
								<span
									aria-hidden="true"
									className="bg-lime text-ink ring-card pointer-events-none absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-md ring-2"
								>
									<Camera className="size-3" />
								</span>
							</div>
							<div className="min-w-0 flex-1">
								<p className="font-heading truncate text-base font-bold">
									{displayName}
								</p>
								<p className="text-muted-foreground truncate text-xs">
									{username.trim() ? `@${username.trim()} · ` : ""}
									<button
										type="button"
										onClick={() => fileRef.current?.click()}
										className="hover:text-foreground focus-visible:ring-ring cursor-pointer rounded font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
									>
										{shownPhoto ? "Change photo" : "Add photo"}
									</button>
									{shownPhoto ? (
										<>
											{" · "}
											<button
												type="button"
												onClick={() => setPhoto(null)}
												className="focus-visible:ring-ring dark:text-pink cursor-pointer rounded font-medium text-[#d62849] underline-offset-4 outline-none hover:underline focus-visible:ring-2"
											>
												Remove
											</button>
										</>
									) : null}
								</p>
							</div>
							<input
								ref={fileRef}
								type="file"
								accept="image/png,image/jpeg,image/webp"
								className="sr-only"
								tabIndex={-1}
								onChange={(e) => {
									onPickPhoto(e.target.files?.[0]);
									e.target.value = "";
								}}
							/>
						</div>

						{/* Details */}
						<div className="grid gap-4 sm:grid-cols-2">
							<Input
								id="profile-first-name"
								label="First name"
								required
								value={firstName}
								onChange={setFirstName}
								autoComplete="given-name"
								classNames={TACTILE_INPUT}
							/>
							<Input
								id="profile-last-name"
								label="Last name"
								value={lastName}
								onChange={setLastName}
								autoComplete="family-name"
								classNames={TACTILE_INPUT}
							/>
							<Input
								id="profile-username"
								label="Username"
								value={username}
								onChange={(v) => setUsername(v.replace(/[^a-zA-Z0-9_]/g, ""))}
								placeholder="your_name"
								autoComplete="username"
								leftIcon={<AtSign />}
								classNames={TACTILE_INPUT}
							/>
							<div className="flex flex-col gap-1.5">
								<span id="profile-gender-label" className={FIELD_LABEL}>
									Sex
								</span>
								<Select
									value={gender || "unset"}
									onValueChange={(v) =>
										setGender(v === "unset" ? "" : (v as Gender))
									}
								>
									<SelectTrigger
										aria-labelledby="profile-gender-label"
										className="bg-muted h-10 rounded-lg border-2 border-transparent text-sm font-medium"
									>
										<SelectValue placeholder="Prefer not to say" />
									</SelectTrigger>
									<SelectContent className="bg-card z-30">
										<SelectItem value="unset">Prefer not to say</SelectItem>
										<SelectItem value="female">Female</SelectItem>
										<SelectItem value="male">Male</SelectItem>
										<SelectItem value="other">Other</SelectItem>
									</SelectContent>
								</Select>
							</div>
						</div>

						<div className="border-border/60 flex items-center justify-end gap-2 border-t pt-4">
							{dirty ? (
								<Button
									type="button"
									variant="ghost"
									size="xs"
									onClick={reset}
									className="h-9 rounded-xl px-3.5 text-xs font-semibold"
								>
									Reset
								</Button>
							) : null}
							<Button
								type="submit"
								size="xs"
								className={cn(tactile("plum"), "h-9 px-4 text-xs")}
								disabled={!dirty || !firstName.trim() || saveProfile.isPending}
							>
								{saveProfile.isPending ? "Saving…" : "Save changes"}
							</Button>
						</div>
					</section>

					<EmailRow email={profile?.email ?? ""} />
				</form>
			)}
		</SettingsPage>
	);
}
