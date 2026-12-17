import { EMAIL_LOGO_CID } from "./email-logo";
/**
 * Transactional email content.
 *
 * Every message has a plain-text part (read by some clients and spam filters)
 * and an HTML part built from tables with inline styles plus responsive media
 * queries, which is what Gmail, Outlook and Apple Mail render reliably. The
 * logo is embedded via CID attachment (`email-logo.ts`).
 */

export type EmailContent = {
	subject: string;
	text: string;
	html: string;
};

/** Values every template needs. `appUrl` is the public web origin. */
export type EmailContext = {
	appUrl: string;
};

const COLOR = {
	ink: "#2a1420",
	muted: "#6b5a63",
	border: "#ece6dc",
	page: "#f5f3ef",
	panel: "#faf8f5",
	gold: "#ffc233",
	limeDeep: "#2b7a00",
	limeMist: "#eafbd8",
	limeLight: "#b8f28a",
};

const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

const IGNORE_NOTE =
	"If you did not make this request, you can safely ignore this email.";

function expiryPill(label: string): string {
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:16px auto 0"><tr>
<td style="background:${COLOR.limeMist};border:1px solid ${COLOR.limeLight};border-radius:999px;padding:5px 12px;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:${COLOR.limeDeep}">${escapeHtml(label)}</td>
</tr></table>`;
}

function codePanel(code: string, expiry: string): string {
	// Keep the raw digits unbroken (no literal spaces) so one tap/double-click
	// selects the whole code cleanly and mobile OS OTP detection works.
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
<td class="otp-code" style="background:#ffffff;border:1px solid ${COLOR.border};border-radius:10px;padding:12px 16px 12px 23px;font-family:'SFMono-Regular',Menlo,Monaco,Consolas,'Liberation Mono','Courier New',monospace;font-size:30px;line-height:38px;font-weight:800;letter-spacing:7px;font-variant-numeric:tabular-nums;white-space:nowrap;color:${COLOR.ink};user-select:all;-webkit-user-select:all">${escapeHtml(code)}</td>
</tr></table>
${expiryPill(expiry)}`;
}

function buttonPanel(url: string, label: string, expiry: string): string {
	const safeUrl = escapeHtml(url);
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
<td style="background:${COLOR.gold};border-radius:10px"><a class="email-btn" href="${safeUrl}" target="_blank" style="display:inline-block;padding:13px 28px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:${COLOR.ink};text-decoration:none">${escapeHtml(label)}</a></td>
</tr></table>
${expiryPill(expiry)}`;
}

function layout(
	ctx: EmailContext,
	{
		preheader,
		heading,
		intro,
		panel,
		note,
		fallbackUrl,
	}: {
		/** Preview line shown next to the subject in the inbox. */
		preheader: string;
		heading: string;
		intro: string;
		panel: string;
		note: string;
		/** Shown under the note so the link still works if the button doesn't. */
		fallbackUrl?: string;
	},
): string {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const year = new Date().getFullYear();
	const fallback = fallbackUrl
		? `<p style="margin:12px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:${COLOR.muted};word-break:break-all">Button not working? Paste this link into your browser:<br><a href="${escapeHtml(fallbackUrl)}" style="color:${COLOR.limeDeep}">${escapeHtml(fallbackUrl)}</a></p>`
		: "";
	const preheaderSpacer = "&zwnj;&nbsp;".repeat(24);

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(heading)}</title>
<style>
html,body{margin:0!important;padding:0!important;width:100%!important}
*{-ms-text-size-adjust:100%;-webkit-text-size-adjust:100%}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;font-size:inherit!important;font-family:inherit!important;font-weight:inherit!important;line-height:inherit!important}
@media only screen and (max-width:480px){
.email-outer{padding:16px 12px!important}
.email-pad{padding-left:20px!important;padding-right:20px!important}
.email-panel{padding:22px 14px!important}
.email-h1{font-size:19px!important;line-height:26px!important}
.otp-code{font-size:26px!important;line-height:34px!important;letter-spacing:6px!important;padding:10px 14px 10px 20px!important}
.email-btn{padding:12px 22px!important;font-size:14px!important}
}
</style>
</head>
<body style="margin:0;padding:0;background:${COLOR.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;mso-hide:all">${escapeHtml(preheader)}${preheaderSpacer}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLOR.page}">
<tr><td class="email-outer" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="464" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:464px;background:#ffffff;border:1px solid ${COLOR.border};border-radius:16px;border-collapse:separate">
<tr><td class="email-pad" style="padding:28px 32px 0">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="cid:${EMAIL_LOGO_CID}" width="32" height="32" alt="PaisaSpend" style="display:block;border:0;border-radius:8px"></td>
<td style="vertical-align:middle;padding-left:10px;font-family:${FONT};font-size:20px;font-weight:800;letter-spacing:-0.02em;color:${COLOR.ink}">paisaspend</td>
</tr></table>
<div style="height:1px;background:${COLOR.border};margin-top:24px;line-height:1px;font-size:0">&nbsp;</div>
</td></tr>
<tr><td class="email-pad" style="padding:28px 32px 0">
<h1 class="email-h1" style="margin:0;font-family:${FONT};font-size:21px;line-height:28px;font-weight:700;color:${COLOR.ink}">${escapeHtml(heading)}</h1>
<p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:21px;color:${COLOR.muted}">${escapeHtml(intro)}</p>
</td></tr>
<tr><td class="email-pad" style="padding:20px 32px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLOR.panel};border:1px solid ${COLOR.border};border-radius:12px;border-collapse:separate">
<tr><td class="email-panel" align="center" style="padding:26px 20px">${panel}</td></tr>
</table>
</td></tr>
<tr><td class="email-pad" style="padding:20px 32px 28px">
<p style="margin:0;font-family:${FONT};font-size:12px;line-height:19px;color:${COLOR.muted}">${escapeHtml(note)}</p>
${fallback}
</td></tr>
<tr><td class="email-pad" style="background:${COLOR.panel};border-top:1px solid ${COLOR.border};border-radius:0 0 16px 16px;padding:18px 32px" align="center">
<p style="margin:0;font-family:${FONT};font-size:11px;line-height:17px;color:${COLOR.muted}">You’re receiving this because of activity on your <a href="${escapeHtml(appUrl)}" style="color:${COLOR.muted}">PaisaSpend</a> account.<br>© ${year} PaisaSpend. All rights reserved.</p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

export function passwordResetEmail(
	ctx: EmailContext,
	url: string,
): EmailContent {
	const intro = "Use the button below to choose a new password.";
	const note = `This link works once. ${IGNORE_NOTE} Your password won’t change.`;
	return {
		subject: "Reset your PaisaSpend password",
		text: `Reset your PaisaSpend password\n\n${intro}\n\n${url}\n\nValid for 1 hour. ${note}`,
		html: layout(ctx, {
			preheader: "Choose a new password. The link is valid for 1 hour.",
			heading: "Reset your password",
			intro,
			panel: buttonPanel(url, "Reset password", "Valid for 1 hour"),
			note,
			fallbackUrl: url,
		}),
	};
}

export function magicLinkEmail(ctx: EmailContext, url: string): EmailContent {
	const intro = "Use the button below to log in. No password needed.";
	const note = `This link works once, on any device. ${IGNORE_NOTE}`;
	return {
		subject: "Your PaisaSpend login link",
		text: `Log in to PaisaSpend\n\n${intro}\n\n${url}\n\nValid for 10 minutes. ${note}`,
		html: layout(ctx, {
			preheader: "Your one-click login link, valid for 10 minutes.",
			heading: "Log in to PaisaSpend",
			intro,
			panel: buttonPanel(url, "Log in", "Valid for 10 minutes"),
			note,
			fallbackUrl: url,
		}),
	};
}

export function signInCodeEmail(ctx: EmailContext, code: string): EmailContent {
	const intro = "Use this six-digit code to log in to PaisaSpend.";
	const note = `Never share this code. ${IGNORE_NOTE}`;
	return {
		// The code in the subject lets people read it from the notification.
		subject: `${code} is your PaisaSpend login code`,
		text: `Log in to PaisaSpend\n\n${intro}\n\n${code}\n\nValid for 10 minutes. ${note}`,
		html: layout(ctx, {
			preheader: `Your login code is ${code}. Valid for 10 minutes.`,
			heading: "Log in to PaisaSpend",
			intro,
			panel: codePanel(code, "Valid for 10 minutes"),
			note,
		}),
	};
}

export function verifyEmailCodeEmail(
	ctx: EmailContext,
	code: string,
): EmailContent {
	const intro = "Use this six-digit code to confirm your email address.";
	const note = `Never share this code. ${IGNORE_NOTE}`;
	return {
		subject: `${code} is your PaisaSpend verification code`,
		text: `Confirm your email\n\n${intro}\n\n${code}\n\nValid for 10 minutes. ${note}`,
		html: layout(ctx, {
			preheader: `Your verification code is ${code}. Valid for 10 minutes.`,
			heading: "Confirm your email",
			intro,
			panel: codePanel(code, "Valid for 10 minutes"),
			note,
		}),
	};
}

/**
 * Sent when someone signs up with an email that already has an account. The
 * sign-up form shows the same "check your email" screen either way, so this
 * is how the real owner learns what happened without the form revealing it.
 */
export function existingAccountEmail(ctx: EmailContext): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const loginUrl = `${appUrl}/login`;
	const intro =
		"Someone tried to create a PaisaSpend account with this email, but you already have one. Log in instead, or reset your password if you forgot it.";
	const note = `${IGNORE_NOTE} Nothing has changed on your account.`;
	return {
		subject: "You already have a PaisaSpend account",
		text: `You already have an account\n\n${intro}\n\nLog in: ${loginUrl}\nReset password: ${appUrl}/forgot-password\n\n${note}`,
		html: layout(ctx, {
			preheader: "Log in or reset your password instead.",
			heading: "You already have an account",
			intro,
			panel: `${buttonPanel(loginUrl, "Log in", "No new account was created")}
<p style="margin:14px 0 0;font-family:${FONT};font-size:13px;color:${COLOR.muted}">Forgot your password? <a href="${escapeHtml(appUrl)}/forgot-password" style="color:${COLOR.limeDeep}">Reset it</a></p>`,
			note,
		}),
	};
}

/**
 * Sent instead of a login code, login link or reset link when the email has
 * no account, so a real person isn't left waiting for an email that never
 * comes. The web page looks the same either way.
 */
export function noAccountEmail(
	ctx: EmailContext,
	attempt: "login" | "password-reset",
): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const signUpUrl = `${appUrl}/sign-up`;
	const intro =
		attempt === "login"
			? "Someone tried to log in to PaisaSpend with this email, but there’s no account for it. Want to create one?"
			: "Someone asked to reset a PaisaSpend password for this email, but there’s no account for it. Want to create one?";
	const note = `${IGNORE_NOTE} No account was created.`;
	return {
		subject: "No PaisaSpend account for this email",
		text: `No account for this email\n\n${intro}\n\nSign up: ${signUpUrl}\n\nUsed a different email? Try logging in with that one.\n\n${note}`,
		html: layout(ctx, {
			preheader: "Sign up, or try the email you signed up with.",
			heading: "No account for this email",
			intro,
			panel: `${buttonPanel(signUpUrl, "Create an account", "Takes a minute")}
<p style="margin:14px 0 0;font-family:${FONT};font-size:13px;color:${COLOR.muted}">Signed up with a different email? <a href="${escapeHtml(appUrl)}/login" style="color:${COLOR.limeDeep}">Log in with that one</a></p>`,
			note,
		}),
	};
}

export function passwordChangedEmail(ctx: EmailContext): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const resetUrl = `${appUrl}/forgot-password`;
	const intro =
		"The password for your PaisaSpend account was just changed. If this was you, there’s nothing else to do.";
	const note =
		"If you didn’t change it, reset your password now. Resetting signs out every device.";
	return {
		subject: "Your PaisaSpend password was changed",
		text: `Your password was changed\n\n${intro}\n\nNot you? Reset it: ${resetUrl}\n\n${note}`,
		html: layout(ctx, {
			preheader: "If this wasn’t you, reset your password now.",
			heading: "Your password was changed",
			intro,
			panel: buttonPanel(resetUrl, "Not you? Reset password", "Security alert"),
			note,
		}),
	};
}

/** Sent to the previous address once the email has been changed. */
export function emailChangedEmail(
	ctx: EmailContext,
	newEmail: string,
): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const resetUrl = `${appUrl}/forgot-password`;
	const intro = `The email on your PaisaSpend account was just changed to ${newEmail}. If this was you, there’s nothing else to do.`;
	const note =
		"If you didn’t change it, someone else may have access. Reset your password now, then contact support. Resetting signs out every device.";
	return {
		subject: "Your PaisaSpend email was changed",
		text: `Your email was changed\n\n${intro}\n\nNot you? Reset your password: ${resetUrl}\n\n${note}`,
		html: layout(ctx, {
			preheader: "If this wasn’t you, reset your password now.",
			heading: "Your email was changed",
			intro,
			panel: buttonPanel(resetUrl, "Not you? Reset password", "Security alert"),
			note,
		}),
	};
}

export function deleteAccountEmail(
	ctx: EmailContext,
	url: string,
): EmailContent {
	const intro =
		"Confirm that you want to permanently delete your PaisaSpend account and all of its data. This can’t be undone.";
	const note = `This link works once. ${IGNORE_NOTE} Your account stays as it is.`;
	return {
		subject: "Confirm deleting your PaisaSpend account",
		text: `Delete your account\n\n${intro}\n\n${url}\n\nValid for 1 hour. ${note}`,
		html: layout(ctx, {
			preheader: "Confirm permanent deletion. The link is valid for 1 hour.",
			heading: "Delete your account",
			intro,
			panel: buttonPanel(url, "Delete my account", "Valid for 1 hour"),
			note,
			fallbackUrl: url,
		}),
	};
}

export function newLoginEmail(
	ctx: EmailContext,
	details: { device: string; ipAddress: string | null; when: Date },
): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const securityUrl = `${appUrl}/app/account`;
	const when = details.when.toUTCString();
	const where = details.ipAddress ? ` from IP ${details.ipAddress}` : "";
	const intro = `Your PaisaSpend account was just logged in to on ${details.device}${where}.`;
	const note =
		"If this was you, there’s nothing to do. If not, sign that device out and change your password right away.";
	return {
		subject: "New login to your PaisaSpend account",
		text: `New login\n\n${intro}\nTime: ${when}\n\nReview your devices: ${securityUrl}\n\n${note}`,
		html: layout(ctx, {
			preheader: `New login on ${details.device}.`,
			heading: "New login to your account",
			intro,
			panel: `<p style="margin:0 0 16px;font-family:${FONT};font-size:14px;line-height:22px;color:${COLOR.ink}"><strong>${escapeHtml(details.device)}</strong><br><span style="color:${COLOR.muted}">${escapeHtml(when)}${details.ipAddress ? ` · ${escapeHtml(details.ipAddress)}` : ""}</span></p>
${buttonPanel(securityUrl, "Review your devices", "Security alert")}`,
			note,
		}),
	};
}

export function twoFactorChangedEmail(
	ctx: EmailContext,
	enabled: boolean,
): EmailContent {
	const appUrl = ctx.appUrl.replace(/\/$/, "");
	const securityUrl = `${appUrl}/app/account`;
	const heading = enabled
		? "Two-factor authentication is on"
		: "Two-factor authentication is off";
	const intro = enabled
		? "Logging in with your password now also needs a code from your authenticator app. Keep your backup codes somewhere safe."
		: "Logging in no longer needs a code from your authenticator app.";
	const note = enabled
		? IGNORE_NOTE
		: "If you didn’t turn it off, change your password and turn it back on now.";
	return {
		subject: enabled
			? "Two-factor authentication turned on"
			: "Two-factor authentication turned off",
		text: `${heading}\n\n${intro}\n\n${securityUrl}\n\n${note}`,
		html: layout(ctx, {
			preheader: intro,
			heading,
			intro,
			panel: buttonPanel(
				securityUrl,
				"Review security settings",
				"Security alert",
			),
			note,
		}),
	};
}
