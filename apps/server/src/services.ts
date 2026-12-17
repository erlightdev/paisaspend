import {
	describeDeletionBlocker,
	getAccountDeletionBlockers,
} from "@paisaspend/api/rbac/account-deletion";
import { createAuth } from "@paisaspend/auth";
import { createDb } from "@paisaspend/db";

import { ENV } from "./env.server";
import { sendEmail } from "./mailer";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db, {
	sendEmail,
	getAccountDeletionBlocker: async (userId) =>
		describeDeletionBlocker(await getAccountDeletionBlockers(db, userId)),
});
