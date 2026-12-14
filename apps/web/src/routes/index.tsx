import { createFileRoute } from "@tanstack/react-router";

import { Bento } from "@/components/home/bento";
import { GameHud } from "@/components/home/game-hud";
import { Hero } from "@/components/home/hero";
import { QuestPath } from "@/components/home/quest-path";
import { SiteFooter } from "@/components/home/site-footer";
import { Waitlist } from "@/components/home/waitlist";

export const Route = createFileRoute("/")({
	component: HomeComponent,
});

function HomeComponent() {
	return (
		<div className="text-lg/[1.55] font-medium">
			<Hero />
			<Bento />
			<QuestPath />
			<GameHud />
			<Waitlist />
			<SiteFooter />
		</div>
	);
}
