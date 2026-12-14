import type { Context as ApiContext } from "@paisaspend/api/context";
import type { Context as HonoContext } from "hono";

import { ENV } from "./env.server";
import { auth, db } from "./services";

export type CreateContextOptions = {
	context: HonoContext;
};

export async function createContext({
	context,
}: CreateContextOptions): Promise<ApiContext> {
	const headers = context.req.raw.headers;
	const session = await auth.api.getSession({
		headers,
	});
	const forwardedFor = headers.get("x-forwarded-for");
	const ipAddress =
		forwardedFor?.split(",")[0]?.trim() || headers.get("x-real-ip") || null;

	return {
		db,
		session,
		requestMeta: {
			ipAddress,
			userAgent: headers.get("user-agent"),
			platformOwnerEmail: ENV.PLATFORM_OWNER_EMAIL ?? null,
		},
	};
}

export type Context = Awaited<ReturnType<typeof createContext>>;
