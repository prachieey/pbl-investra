/**
 * Email Delivery Service (`backend/src/services/emailService.js`)
 *
 * Purpose:
 *   Builds and sends branded HTML + plain-text registration confirmation and email
 *   verification emails. Supports:
 *   - Standard SMTP via Nodemailer (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`)
 *   - Resend HTTP API (`RESEND_API_KEY`)
 *   - Honest Dev Mode fallback (logs verification link in terminal when unconfigured)
 *   - Test transport injection (`setTestEmailTransport`) for automated E2E tests
 */

import nodemailer from 'nodemailer';

let customTestTransport = null;

/**
 * Allows automated E2E tests to inject a Nodemailer transport (e.g. jsonTransport)
 * without touching external SMTP servers.
 */
export function setTestEmailTransport(transport) {
  customTestTransport = transport;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveAppBaseUrl(req) {
  const configured = (process.env.APP_BASE_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const origin = req?.headers?.origin;
  if (typeof origin === 'string' && origin.startsWith('http')) {
    return origin.replace(/\/+$/, '');
  }
  const referer = req?.headers?.referer;
  if (typeof referer === 'string' && referer.startsWith('http')) {
    try {
      const u = new URL(referer);
      return u.origin;
    } catch {
      // ignore
    }
  }
  return process.env.VERCEL || process.env.NODE_ENV === 'production'
    ? 'https://pbl-investra.vercel.app'
    : 'http://localhost:5173';
}

export function buildRegistrationEmailContent({ name, email, verificationUrl }) {
  const safeName = escapeHtml(name || 'Investor');
  const safeUrl = escapeHtml(verificationUrl);
  const subject = 'Welcome to Investra — Confirm your email address';

  const text = [
    `Hello ${name || 'Investor'},`,
    '',
    'Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.',
    '',
    'Please verify your email address within 24 hours by opening the link below:',
    verificationUrl,
    '',
    'Once verified, your account will be marked as Email Verified across your Investra profile and virtual portfolio terminal.',
    '',
    `Registered email: ${email}`,
    '',
    'Note: Investra is an educational market intelligence and paper-trading platform using simulated virtual capital, not financial advice.',
    '',
    'If you did not create an Investra account, you can safely ignore this email.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#030407;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F2F5FB;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#030407;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#0D121C;border:1px solid rgba(60,123,234,0.35);border-radius:18px;overflow:hidden;">
          <tr>
            <td style="height:3px;background:linear-gradient(90deg,#1558c9,#3C7BEA,#d4ff24);"></td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px 32px;">
              <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#6C9CF5;font-weight:700;margin-bottom:14px;">
                INVESTRA AI · QUANTITATIVE TERMINAL
              </div>
              <h1 style="margin:0 0 14px 0;font-size:26px;line-height:1.25;color:#F2F5FB;font-weight:600;">
                Welcome to Investra, ${safeName}!
              </h1>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#D6DEEE;">
                Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.
              </p>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#A3ADC2;">
                Please confirm your email address using the button below to complete verification for your personal paper-trading portfolio, watchlist, and trade journal.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px 0;">
                <tr>
                  <td style="border-radius:12px;background-color:#d4ff24;">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#030407;text-decoration:none;border-radius:12px;">
                      Verify Email Address &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.5;color:#6B7690;">
                This verification link expires in 24 hours. If the button above does not open, copy and paste this URL into your browser:
              </p>
              <p style="margin:0 0 24px 0;font-size:12px;line-height:1.5;word-break:break-all;">
                <a href="${safeUrl}" style="color:#6C9CF5;text-decoration:underline;">${safeUrl}</a>
              </p>
              <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:16px;font-size:11px;line-height:1.5;color:#6B7690;">
                Investra is an educational market analytics and virtual paper-trading platform. Simulated capital only &middot; Not financial advice.<br/>
                If you did not register for Investra, please disregard this message.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

function getEmailProviderConfig() {
  const from = (process.env.EMAIL_FROM || 'Investra <no-reply@investra.app>').trim();
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const smtpSecure =
    String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465;
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();

  if (customTestTransport) {
    return { provider: 'test', from };
  }
  if (smtpHost && smtpUser && smtpPass) {
    return {
      provider: 'smtp',
      from,
      smtp: {
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      },
    };
  }
  if (resendApiKey) {
    return { provider: 'resend', from, resendApiKey };
  }
  return { provider: 'none', from };
}

/**
 * Sends the Investra registration confirmation & email verification message.
 * Never fakes delivery when SMTP/Resend credentials are unconfigured.
 */
export async function sendRegistrationVerificationEmail({ name, email, verificationUrl }) {
  const config = getEmailProviderConfig();
  const { subject, text, html } = buildRegistrationEmailContent({
    name,
    email,
    verificationUrl,
  });

  if (config.provider === 'none') {
    const isDev = process.env.NODE_ENV !== 'production';
    console.log(
      `[Investra Email — Dev Mode] SMTP/Resend not configured in backend/.env. Verification link for ${email}: ${verificationUrl}`
    );
    return {
      sent: false,
      configured: false,
      mode: 'development_unconfigured',
      message:
        'Development Mode: Email credentials (SMTP_HOST / SMTP_USER / SMTP_PASS or RESEND_API_KEY) are not configured in backend/.env, so no external email was sent.',
      ...(isDev ? { devVerificationUrl: verificationUrl } : {}),
    };
  }

  try {
    if (config.provider === 'test') {
      const transporter = nodemailer.createTransport(customTestTransport);
      const info = await transporter.sendMail({
        from: config.from,
        to: email,
        subject,
        text,
        html,
      });
      return {
        sent: true,
        configured: true,
        mode: 'test',
        messageId: info.messageId,
        rawInfo: info,
        message: `Confirmation and verification email sent to ${email}.`,
      };
    }

    if (config.provider === 'smtp') {
      const transporter = nodemailer.createTransport(config.smtp);
      const info = await transporter.sendMail({
        from: config.from,
        to: email,
        subject,
        text,
        html,
      });
      return {
        sent: true,
        configured: true,
        mode: 'smtp',
        messageId: info.messageId,
        message: `Confirmation and verification email sent to ${email}.`,
      };
    }

    if (config.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.from,
          to: [email],
          subject,
          text,
          html,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Resend API responded with ${res.status}: ${errBody}`);
      }

      const data = await res.json().catch(() => ({}));
      return {
        sent: true,
        configured: true,
        mode: 'resend',
        messageId: data?.id || null,
        message: `Confirmation and verification email sent to ${email}.`,
      };
    }

    return {
      sent: false,
      configured: false,
      mode: 'unknown',
      message: 'No email transport available.',
    };
  } catch (err) {
    console.error('[Investra Email Error]:', err?.message || err);
    return {
      sent: false,
      configured: true,
      mode: 'delivery_failed',
      message:
        'Your account was created, but the verification email could not be delivered right now. Please use Resend Verification Email shortly.',
    };
  }
}
