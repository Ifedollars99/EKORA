import nodemailer from 'nodemailer';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Free email delivery abstraction. Production uses SMTP (for example a Gmail
 * app password or a free Brevo account). Development defaults to a mock
 * transport that logs the code instead of sending mail and costs nothing.
 * EKORA never returns an OTP "sent" response when delivery is not configured.
 */

export function emailStatus() {
  if (config.mockOtpEnabled) {
    return { configured: true, provider: 'mock', mode: 'development-mock' };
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

function buildOtpHtml({ code, purpose }) {
  const intro =
    purpose === 'login'
      ? 'Use this code to sign in to your EKORA account.'
      : 'Use this code to verify your email address and start building your EKORA profile.';

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f7f3ea;font-family:Arial,Helvetica,sans-serif;color:#1c1a17;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:18px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#a67c1a;">EKORA</p>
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

export async function sendOtpEmail({ email, code, purpose }) {
  const status = emailStatus();
  if (!status.configured) {
    throw new AppError(
      'Email verification is temporarily unavailable because email delivery has not been configured. Please contact support.',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  if (status.provider === 'mock') {
    console.log(
      `\n[email:mock] ${purpose} OTP for ${email}: ${code} (expires in ${config.otpExpiryMinutes} minutes)\n`
    );
    return { provider: 'mock', delivered: true };
  }

  if (status.provider === 'smtp') {
    const subject =
      purpose === 'login'
        ? `${code} is your EKORA sign-in code`
        : `${code} is your EKORA verification code`;
    const intro =
      purpose === 'login'
        ? 'Use this code to sign in to your EKORA account.'
        : 'Use this code to verify your email address and start building your EKORA profile.';
    const text = [
      intro,
      '',
      code,
      '',
      `This code expires in ${config.otpExpiryMinutes} minutes.`,
      'If you did not request this email, you can safely ignore it. Never share this code with anyone.',
    ].join('\n');

    try {
      await getTransporter().sendMail({
        from: config.smtp.from,
        to: email,
        subject,
        text,
        html: buildOtpHtml({ code, purpose }),
      });
    } catch (error) {
      console.error('[email:smtp] delivery failed', error?.code || error?.message || 'unknown error');
      throw new AppError(
        'We could not send your verification email. Please try again shortly.',
        502,
        'EMAIL_DELIVERY_FAILED'
      );
    }
    return { provider: 'smtp', delivered: true };
  }

  throw new AppError('Email delivery is not configured.', 503, 'EMAIL_NOT_CONFIGURED');
}
