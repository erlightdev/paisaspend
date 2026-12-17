export const SLUG_CHANGE_COOLDOWN_DAYS = 14;
export const SLUG_CHANGE_COOLDOWN_MS =
	SLUG_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export const ORG_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MIN_ORG_SLUG_LENGTH = 2;
export const MAX_ORG_SLUG_LENGTH = 48;

/**
 * Slugs that would collide with app routes, infrastructure hostnames or
 * read as official. Workspaces can never claim these.
 */
export const RESERVED_ORG_SLUGS: ReadonlySet<string> = new Set([
	"about",
	"account",
	"accounts",
	"admin",
	"administrator",
	"api",
	"app",
	"apps",
	"assets",
	"auth",
	"billing",
	"blog",
	"dashboard",
	"dev",
	"docs",
	"help",
	"home",
	"legal",
	"login",
	"logout",
	"mail",
	"new",
	"null",
	"onboarding",
	"paisaspend",
	"platform",
	"pricing",
	"privacy",
	"register",
	"root",
	"security",
	"settings",
	"signin",
	"signout",
	"signup",
	"staging",
	"static",
	"status",
	"support",
	"system",
	"terms",
	"test",
	"undefined",
	"user",
	"users",
	"www",
]);

export function isReservedOrgSlug(slug: string): boolean {
	return RESERVED_ORG_SLUGS.has(slug.trim().toLowerCase());
}

export interface SlugCooldownInfo {
	canChangeSlug: boolean;
	lastChangedAt: Date;
	nextAllowedAt: Date;
	remainingMs: number;
	remainingDays: number;
}

/**
 * Computes whether an organization's URL slug can currently be modified
 * under the 14-day cooldown window starting from creation or last slug update.
 */
export function getSlugChangeAvailability(params: {
	createdAt: Date | string;
	slugUpdatedAt?: Date | string | null;
	now?: Date;
}): SlugCooldownInfo {
	const now = params.now ?? new Date();
	const lastChangedAt = new Date(params.slugUpdatedAt ?? params.createdAt);
	const nextAllowedAt = new Date(
		lastChangedAt.getTime() + SLUG_CHANGE_COOLDOWN_MS,
	);
	const remainingMs = Math.max(0, nextAllowedAt.getTime() - now.getTime());
	const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));

	return {
		canChangeSlug: remainingMs === 0,
		lastChangedAt,
		nextAllowedAt,
		remainingMs,
		remainingDays,
	};
}

/**
 * Generates the default workspace name from a user's first name.
 */
export function buildDefaultOrgName(
	firstName: string,
	_lastName?: string,
): string {
	const cleanFirst = firstName.trim();
	return cleanFirst ? `${cleanFirst} Workspace` : "Personal Workspace";
}

/**
 * Normalizes arbitrary text into a URL-safe lowercase hyphenated organization slug.
 */
export function slugifyOrgName(input: string): string {
	const cleaned = input
		.toLowerCase()
		.trim()
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, MAX_ORG_SLUG_LENGTH)
		.replace(/-+$/g, "");

	return cleaned.length >= MIN_ORG_SLUG_LENGTH ? cleaned : "workspace";
}

/**
 * Splits a display name into pre-fillable first and last name fields.
 */
export function splitFullName(name: string): {
	firstName: string;
	lastName: string;
} {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) {
		return { firstName: "", lastName: "" };
	}
	if (parts.length === 1) {
		return { firstName: parts[0] ?? "", lastName: "" };
	}
	return {
		firstName: parts[0] ?? "",
		lastName: parts.slice(1).join(" "),
	};
}
