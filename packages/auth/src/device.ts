/** A short, human label for a session's user agent, e.g. "Chrome on macOS". */
export function describeDevice(userAgent: string | null | undefined): string {
	if (!userAgent) return "Unknown device";
	const ua = userAgent;

	if (/Expo|okhttp|CFNetwork|Dart/i.test(ua)) return "PaisaSpend app";

	const browser = /Edg(?:e|iOS|A)?\//.test(ua)
		? "Edge"
		: /OPR\//.test(ua)
			? "Opera"
			: /Firefox\/|FxiOS\//.test(ua)
				? "Firefox"
				: /Chrome\/|CriOS\//.test(ua)
					? "Chrome"
					: /Safari\//.test(ua)
						? "Safari"
						: "Browser";

	const os = /iPhone|iPad|iPod/.test(ua)
		? "iOS"
		: /Android/.test(ua)
			? "Android"
			: /Mac OS X|Macintosh/.test(ua)
				? "macOS"
				: /Windows/.test(ua)
					? "Windows"
					: /Linux/.test(ua)
						? "Linux"
						: null;

	return os ? `${browser} on ${os}` : browser;
}
