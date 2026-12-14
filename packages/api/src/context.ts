import type { Session } from "@paisaspend/auth";
import type { Database } from "@paisaspend/db";

export type RequestMeta = {
	ipAddress?: string | null;
	userAgent?: string | null;
	platformOwnerEmail?: string | null;
};

export type Context = {
	session: Session | null;
	db: Database;
	requestMeta?: RequestMeta;
};
