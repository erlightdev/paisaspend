import type { Session } from "@paisaspend/auth";
import type { Database } from "@paisaspend/db";

export type Context = {
  session: Session | null;
  db: Database;
};
