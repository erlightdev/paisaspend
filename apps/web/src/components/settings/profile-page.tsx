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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { EmailRow } from "@/components/settings/email-row";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

type Gender = "male" | "female" | "other";

const PHOTO_SIZE = 256;

const FIELD_CLASSES = {
	label: "text-xs font-medium text-muted-foreground",
	field: "h-9 bg-background",
	input: "text-sm",
};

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

	return (
		<div className="grid max-w-2xl gap-6">
			<header className="grid gap-1">
				<h2 className="text-2xl font-extrabold tracking-tight">Profile</h2>
				<p className="text-muted-foreground text-sm text-pretty">
					How you appear in the sidebar, on invites and to teammates.
				</p>
			</header>

			{profileQuery.isLoading ? (
				<Skeleton className="h-64 rounded-2xl" />
			) : (
				<form
					className="border-border bg-card overflow-hidden rounded-2xl border"
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<div className="flex items-center gap-4 p-4 sm:p-5">
						<button
							type="button"
							onClick={() => fileRef.current?.click()}
							aria-label="Change photo"
							className="group/photo focus-visible:ring-ring relative size-14 shrink-0 cursor-pointer overflow-hidden rounded-full transition-transform duration-150 ease-out outline-none focus-visible:ring-2 active:scale-[0.97]"
						>
							{shownPhoto ? (
								<img
									src={shownPhoto}
									alt=""
									width={56}
									height={56}
									className="size-full object-cover"
								/>
							) : (
								<span className="bg-muted text-foreground grid size-full place-items-center text-base font-semibold">
									{initialsOf(firstName, lastName, profile?.email ?? "")}
								</span>
							)}
							<span className="bg-ink/50 absolute inset-0 grid place-items-center text-white opacity-0 transition-opacity duration-150 ease-out group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
								<Camera className="size-4" aria-hidden="true" />
							</span>
						</button>
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold">
								{[firstName, lastName].filter((v) => v.trim()).join(" ") ||
									"Your name"}
							</p>
							<p className="text-muted-foreground truncate text-xs">
								{profile?.email}
							</p>
						</div>
						<div className="flex shrink-0 items-center gap-1">
							{shownPhoto ? (
								<Button
									type="button"
									variant="ghost"
									size="xs"
									className="text-muted-foreground hover:text-destructive rounded-full"
									onClick={() => setPhoto(null)}
								>
									Remove
								</Button>
							) : null}
							<Button
								type="button"
								variant="outline"
								size="xs"
								className="rounded-full"
								onClick={() => fileRef.current?.click()}
							>
								<Camera className="size-3.5" aria-hidden="true" />
								{shownPhoto ? "Change" : "Upload"}
							</Button>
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

					<div className="border-border grid gap-3 border-t p-4 sm:grid-cols-2 sm:p-5">
						<Input
							id="profile-first-name"
							label="First name"
							required
							value={firstName}
							onChange={setFirstName}
							autoComplete="given-name"
							classNames={FIELD_CLASSES}
						/>
						<Input
							id="profile-last-name"
							label="Last name"
							value={lastName}
							onChange={setLastName}
							autoComplete="family-name"
							classNames={FIELD_CLASSES}
						/>
						<Input
							id="profile-username"
							label="Username"
							value={username}
							onChange={(v) => setUsername(v.replace(/[^a-zA-Z0-9_]/g, ""))}
							placeholder="your_name"
							autoComplete="username"
							leftIcon={<AtSign />}
							classNames={FIELD_CLASSES}
						/>
						<div className="grid gap-1.5">
							<span
								id="profile-gender-label"
								className="text-muted-foreground px-1 text-xs font-medium"
							>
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
									className="bg-background h-9 text-sm"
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

					<EmailRow email={profile?.email ?? ""} />

					<div className="border-border bg-muted/30 flex items-center justify-between gap-3 border-t px-4 py-2.5 sm:px-5">
						<p className="text-muted-foreground text-xs">
							{dirty ? "Unsaved changes" : "Saved"}
						</p>
						<div className="flex items-center gap-1.5">
							{dirty ? (
								<Button
									type="button"
									variant="ghost"
									size="xs"
									className="rounded-full"
									onClick={() => {
										setFirstName(baseFirst);
										setLastName(baseLast);
										setUsername(baseUsername);
										setGender(baseGender);
										setPhoto(undefined);
									}}
								>
									Discard
								</Button>
							) : null}
							<Button
								type="submit"
								variant="lime"
								size="xs"
								className="rounded-full"
								disabled={!dirty || !firstName.trim() || saveProfile.isPending}
							>
								{saveProfile.isPending ? "Saving…" : "Save"}
							</Button>
						</div>
					</div>
				</form>
			)}
		</div>
	);
}
