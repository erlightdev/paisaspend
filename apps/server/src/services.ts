import { createAuth } from "@paisaspend/auth";
import { createDb } from "@paisaspend/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
