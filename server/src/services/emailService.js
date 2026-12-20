import nodemailer from 'nodemailer';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Free email delivery abstraction. Production can use Brevo's HTTPS API (port
 * 443, which works on Render's free tier) or SMTP (for example a Gmail app
 * password, or a relay on paid infrastructure). Development defaults to a mock
 * transport that logs the code instead of sending mail and costs nothing.
 * EIM never returns an OTP "sent" response when delivery is not configured.
 */

export function emailStatus() {
  if (config.inlineOtpMode) {
    return { configured: true, provider: 'inline', mode: 'on-screen' };
  }
  if (config.mockOtpEnabled) {
    return { configured: true, provider: 'mock', mode: 'development-mock' };
  }
  if (config.emailProvider === 'brevo' && config.brevo.apiKey && config.emailFrom) {
    return { configured: true, provider: 'brevo', mode: 'live' };
  }
  if (config.emailProvider === 'smtp' && config.smtp.host && config.smtp.user && config.smtp.pass) {
    return { configured: true, provider: 'smtp', mode: 'live' };
  }
  return { configured: false, provider: config.emailProvider || 'none', mode: 'unconfigured' };
}

let transporter = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });
  }
  return transporter;
}

function parseSender(from, fallbackName = 'EKORA International Matchmaking') {
  const raw = String(from || '').trim();
  const match = raw.match(/^(.*?)\s*<([^<>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '').trim() || fallbackName;
    return { name, email: match[2].trim() };
  }
  return { name: fallbackName, email: raw };
}

function compactError(error) {
  const details = {};
  for (const key of [
    'name',
    'code',
    'errno',
    'syscall',
    'status',
    'statusCode',
    'responseCode',
    'command',
    'response',
    'address',
    'port',
    'message',
  ]) {
    const value = error?.[key];
    if (value === undefined || value === null || value === '') continue;
    details[key] = typeof value === 'string' ? value.slice(0, 600) : value;
  }
  return details;
}

function buildOtpHtml({ code, purpose }) {
  const intro =
    purpose === 'login'
      ? 'Use this code to sign in to your EIM account.'
      : 'Use this code to verify your email address and start building your EIM profile.';

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f7f3ea;font-family:Arial,Helvetica,sans-serif;color:#1c1a17;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:18px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#a67c1a;">EKORA International Matchmaking</p>
          <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;">Your verification code</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5c574f;">${intro}</p>
          <p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:0.28em;color:#1c1a17;">${code}</p>
          <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#5c574f;">This code expires in ${config.otpExpiryMinutes} minutes.</p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#8a8377;">If you did not request this email, you can safely ignore it. Never share this code with anyone.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendViaSmtp({ email, subject, text, html }) {
  await getTransporter().sendMail({
    from: config.emailFrom,
    to: email,
    subject,
    text,
    html,
  });
}

async function sendViaBrevo({ email, subject, text, html }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.brevo.timeoutMs);
  let response;
  let rawBody = '';

  try {
    response = await fetch(config.brevo.apiUrl, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.brevo.apiKey,
      },
      body: JSON.stringify({
        sender: parseSender(config.emailFrom),
        to: [{ email }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: controller.signal,
    });
    rawBody = await response.text();
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error(`Brevo API timed out after ${config.brevo.timeoutMs}ms`);
      timeoutError.code = 'ETIMEDOUT';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let providerError = null;
    try {
      providerError = JSON.parse(rawBody);
    } catch {
      providerError = null;
    }
    const failure = new Error(providerError?.message || `Brevo API returned HTTP ${response.status}`);
    failure.code = providerError?.code || `HTTP_${response.status}`;
    failure.status = response.status;
    failure.response = rawBody.slice(0, 600);
    throw failure;
  }
}

export async function sendOtpEmail({ email, code, purpose }) {
  const status = emailStatus();
  if (!status.configured) {
    throw new AppError(
      'Email verification is temporarily unavailable because email delivery has not been configured. Please contact support.',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  if (status.provider === 'inline' || status.provider === 'mock') {
    console.log(
      `\n[otp:${status.provider}] ${purpose} OTP for ${email}: ${code} (expires in ${config.otpExpiryMinutes} minutes)\n`
    );
    return { provider: status.provider, delivered: true };
  }

  const subject =
    purpose === 'login'
      ? `${code} is your EIM sign-in code`
      : `${code} is your EIM verification code`;
  const intro =
    purpose === 'login'
      ? 'Use this code to sign in to your EIM account.'
      : 'Use this code to verify your email address and start building your EIM profile.';
  const text = [
    intro,
    '',
    code,
    '',
    `This code expires in ${config.otpExpiryMinutes} minutes.`,
    'If you did not request this email, you can safely ignore it. Never share this code with anyone.',
  ].join('\n');
  const html = buildOtpHtml({ code, purpose });

  try {
    if (status.provider === 'brevo') {
      await sendViaBrevo({ email, subject, text, html });
      return { provider: 'brevo', delivered: true };
    }
    if (status.provider === 'smtp') {
      await sendViaSmtp({ email, subject, text, html });
      return { provider: 'smtp', delivered: true };
    }
  } catch (error) {
    if (status.provider === 'brevo') {
      console.error(
        '[email:brevo] delivery failed',
        JSON.stringify({
          endpoint: config.brevo.apiUrl,
          error: compactError(error),
        })
      );
    } else {
      console.error(
        '[email:smtp] delivery failed',
        JSON.stringify({
          host: config.smtp.host,
          port: config.smtp.port,
          secure: config.smtp.secure,
          error: compactError(error),
        })
      );
    }
    throw new AppError(
      'We could not send your verification email. Please try again shortly.',
      502,
      'EMAIL_DELIVERY_FAILED'
    );
  }

  throw new AppError('Email delivery is not configured.', 503, 'EMAIL_NOT_CONFIGURED');
}
