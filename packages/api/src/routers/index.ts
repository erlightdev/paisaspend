import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { membersRouter } from "./members";
import { onboardingRouter } from "./onboarding";
import { organizationRouter } from "./organization";
import { platformRouter } from "./platform";
import { projectsRouter } from "./projects";
import { accountRouter } from "./account";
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
	roles: rolesRouter,
	projects: projectsRouter,
};

export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
