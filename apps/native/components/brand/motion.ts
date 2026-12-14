import { Easing, FadeIn, FadeInDown } from "react-native-reanimated";

/*
 * Motion tokens, matching the web design system.
 *  easeOut   : entering elements and responses to touch (default)
 *  easeInOut : elements already on screen moving somewhere new
 * Keep UI motion under 300ms; press feedback is 140ms.
 * Reanimated layout animations honour the OS "reduce motion" setting.
 */
export const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
/** Plain function form, for APIs (Keyframe) that need a bare easing fn. */
export const easeOutFn = Easing.bezierFn(0.23, 1, 0.32, 1);
export const easeInOut = Easing.bezier(0.77, 0, 0.175, 1);

export const duration = {
	press: 140,
	ui: 200,
	enter: 320,
} as const;

/** Small offset fade for content entering. Never animate from scale 0. */
export const enterUp = (delay = 0) =>
	FadeInDown.duration(duration.enter)
		.easing(easeOut)
		.delay(delay)
		.withInitialValues({
			transform: [{ translateY: 8 }],
		});

export const fadeIn = (delay = 0) =>
	FadeIn.duration(duration.ui).easing(easeOut).delay(delay);
