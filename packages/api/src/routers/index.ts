import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { accountRouter } from "./account";
import { inviteLinksRouter } from "./invite-links";
import { membersRouter } from "./members";
import { onboardingRouter } from "./onboarding";
import { organizationRouter } from "./organization";
import { platformRouter } from "./platform";
import { projectsRouter } from "./projects";
import { rbacRouter } from "./rbac";
import { rolesRouter } from "./roles";

export const appRouter = {
	healthCheck: publicProcedure.handler(() => {
		return "OK";
	}),
	privateData: protectedProcedure.handler(({ context }) => {
		return {
			message: "This is private",
			user: context.session?.user,
		};
	}),
	account: accountRouter,
	rbac: rbacRouter,
	onboarding: onboardingRouter,
	platform: platformRouter,
	organization: organizationRouter,
	members: membersRouter,
	inviteLinks: inviteLinksRouter,
	roles: rolesRouter,
	projects: projectsRouter,
};

export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
