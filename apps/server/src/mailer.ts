import type { SendEmail } from "@paisaspend/auth";
import {
	EMAIL_LOGO_ATTACHMENT,
	EMAIL_LOGO_CID,
} from "@paisaspend/auth/email-logo";
import { createTransport } from "nodemailer";

import { ENV } from "./env.server";

// Reserved test domains (RFC 2606, RFC 6761) never receive real mail.
const RESERVED_DOMAIN =
	/@(?:[^@]+\.)?(?:test|example|invalid|localhost)(?:\.[a-z]+)?$/i;

/**
 * Outgoing email. With SMTP configured (required in production) messages go
 * through it; in development without SMTP they are printed to the server log
 * so reset links can still be followed locally.
 */
function createMailer(): SendEmail {
	// Tests never send real email, whatever .env says.
	if (!ENV.SMTP_HOST || ENV.NODE_ENV === "test") {
		if (ENV.NODE_ENV === "production" && !ENV.SMTP_HOST) {
			throw new Error("SMTP_HOST must be set in production to send email.");
		}
		return async ({ to, subject, text }) => {
			console.info(
				`[mailer] Email not sent (no SMTP, or running tests).\nTo: ${to}\nSubject: ${subject}\n\n${text}`,
			);
		};
	}

	const port = ENV.SMTP_PORT ?? 465;
	const transport = createTransport({
		host: ENV.SMTP_HOST,
		port,
		// Port 465 is implicit TLS; 587 upgrades with STARTTLS.
		secure: port === 465,
		requireTLS: port !== 465,
		auth: { user: ENV.SMTP_USER, pass: ENV.SMTP_PASSWORD },
		connectionTimeout: 10_000,
		greetingTimeout: 10_000,
		socketTimeout: 20_000,
	});

	return async ({ to, subject, text, html }) => {
		// Reserved test domains (RFC 2606) never receive mail; tests use them.
		if (RESERVED_DOMAIN.test(to)) {
			console.info(`[mailer] Skipped email to reserved domain: ${subject}`);
			return;
		}
		await transport.sendMail({
			from: ENV.EMAIL_FROM ?? ENV.SMTP_USER,
			to,
			subject,
			text,
			html,
			// Templates show the logo from this inline attachment.
			attachments: html?.includes(`cid:${EMAIL_LOGO_CID}`)
				? [EMAIL_LOGO_ATTACHMENT]
				: [],
		});
	};
}

export const sendEmail = createMailer();
