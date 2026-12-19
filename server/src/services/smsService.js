import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * SMS provider abstraction. A real provider is only used when explicitly
 * configured. In development, an explicit mock transport can be enabled.
 * EKORA never returns an OTP "sent" response if delivery is not configured.
 */

export function smsStatus() {
  if (config.mockOtpEnabled) {
    return { configured: true, provider: 'mock', mode: 'development-mock' };
  }
  if (config.smsProvider === 'termii' && config.termii.apiKey) {
    return {
      configured: true,
      provider: 'termii',
      mode: 'live',
      channel: config.termii.channel,
    };
  }
  if (config.smsProvider === 'africastalking' && config.africastalking.apiKey && config.africastalking.username) {
    return { configured: true, provider: 'africastalking', mode: 'live' };
  }
  return { configured: false, provider: config.smsProvider || 'none', mode: 'unconfigured' };
}

async function sendViaTermii({ phone, message }) {
  if (!config.termii.apiKey) {
    throw new AppError(
      'SMS delivery is not configured. Add your Termii API key on the server to enable verification codes.',
      503,
      'SMS_NOT_CONFIGURED'
    );
  }

  const senderIds = [...new Set([config.termii.senderId, ...config.termii.sharedSenderIds].filter(Boolean))];
  let lastFailure = null;

  for (const senderId of senderIds) {
    const response = await fetch(`${config.termii.baseUrl}/api/sms/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: config.termii.apiKey,
        to: phone.replace('+', ''),
        from: senderId,
        sms: message,
        type: 'plain',
        channel: config.termii.channel,
      }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);

    if (!response) {
      throw new AppError('We could not reach the SMS provider. Please try again.', 502, 'SMS_DELIVERY_FAILED');
    }

    const body = await response.json().catch(() => ({}));
    if (response.ok) return;

    const providerMessage = String(body?.message || 'Unknown provider response');
    lastFailure = { status: response.status, providerMessage };

    if (response.status === 401 || /invalid api key/i.test(providerMessage)) {
      console.error('[sms:termii] credentials rejected', response.status);
      throw new AppError(
        'The SMS service credentials could not be verified. Please try again later.',
        502,
        'SMS_PROVIDER_AUTH_FAILED'
      );
    }

    // An unapproved sender ID is rejected before any message is queued or
    // billed, so it is safe to try a shared sender enabled by Termii support.
    if (/sender[_\s-]?id[_\s-]?not[_\s-]?approved/i.test(providerMessage)) {
      continue;
    }

    break;
  }

  console.error(
    '[sms:termii] delivery failed',
    lastFailure?.status || 'unknown',
    lastFailure?.providerMessage || 'No sender ID available'
  );
  throw new AppError('We could not send your verification code. Please try again shortly.', 502, 'SMS_DELIVERY_FAILED');
}

async function sendViaAfricasTalking({ phone, message }) {
  if (!config.africastalking.apiKey || !config.africastalking.username) {
    throw new AppError(
      'SMS delivery is not configured. Add your Africa\'s Talking credentials on the server to enable verification codes.',
      503,
      'SMS_NOT_CONFIGURED'
    );
  }

  const params = new URLSearchParams({
    username: config.africastalking.username,
    to: phone,
    message,
    from: config.africastalking.senderId || undefined,
  });

  const response = await fetch('https://api.africastalking.com/version1/messaging', {
    method: 'POST',
    headers: {
      apiKey: config.africastalking.apiKey,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: params.toString(),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);

  if (!response || !response.ok) {
    console.error('[sms:africastalking] delivery failed', response?.status);
    throw new AppError('We could not send your verification code. Please try again shortly.', 502, 'SMS_DELIVERY_FAILED');
  }
}

export async function sendOtpSms({ phone, code, purpose }) {
  const message = `Your EKORA verification code is ${code}. It expires in ${config.otpExpiryMinutes} minutes. Never share this code with anyone.`;
  const status = smsStatus();

  if (!status.configured) {
    throw new AppError(
      'Phone verification is temporarily unavailable because SMS delivery has not been configured. Please contact support.',
      503,
      'SMS_NOT_CONFIGURED'
    );
  }

  if (status.provider === 'mock') {
    console.log(`\n[sms:mock] ${purpose} OTP for ${phone}: ${code} (expires in ${config.otpExpiryMinutes} minutes)\n`);
    return { provider: 'mock', delivered: true };
  }

  if (status.provider === 'termii') {
    await sendViaTermii({ phone, message });
    return { provider: 'termii', delivered: true };
  }

  if (status.provider === 'africastalking') {
    await sendViaAfricasTalking({ phone, message });
    return { provider: 'africastalking', delivered: true };
  }

  throw new AppError('SMS delivery is not configured.', 503, 'SMS_NOT_CONFIGURED');
}
