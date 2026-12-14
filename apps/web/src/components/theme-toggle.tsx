import { buttonVariants } from "@paisaspend/ui/components/button";
import { ThemeToggle as BeuiThemeToggle } from "@paisaspend/ui/components/motion/theme-toggle";

/**
 * Light/dark toggle (beUI). The site starts on the system theme; a click
 * switches to the opposite of what is showing, with a circle reveal from
 * the top-right. Reduced motion switches instantly.
 */
export default function ThemeToggle() {
	return (
		<BeuiThemeToggle
			variant="circle"
			start="top-right"
			className={buttonVariants({ variant: "outline", size: "icon" })}
			iconClassName="size-4.5"
		/>
	);
}
