import crypto from 'node:crypto';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const REQUEST_TIMEOUT_MS = 20000;

function ensureConfigured() {
  if (!config.paystack.enabled) {
    throw new AppError(
      'Coin purchases are not available yet. Add Paystack keys on the server to enable secure checkout.',
      503,
      'PAYMENTS_NOT_CONFIGURED'
    );
  }
}

async function paystackRequest(path, options = {}) {
  ensureConfigured();
  let response;
  try {
    response = await fetch(`${config.paystack.baseUrl}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${config.paystack.secretKey}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new AppError(
      'We could not reach Paystack. Please try again in a moment.',
      502,
      'PAYSTACK_UNAVAILABLE',
      { reason: error.message }
    );
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }
  if (!response.ok || payload.status !== true) {
    throw new AppError(
      payload.message || 'Paystack could not process that request.',
      502,
      'PAYSTACK_ERROR'
    );
  }
  return payload.data;
}

export function paymentEmailForUser(user) {
  const suffix = String(user?._id || 'member').slice(-12).toLowerCase();
  return `member-${suffix}@${config.paystack.emailDomain}`;
}

export async function initializePaystackTransaction({ user, amountNgn, reference, metadata = {} }) {
  return paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: paymentEmailForUser(user),
      amount: Math.round(Number(amountNgn) * 100),
      currency: 'NGN',
      reference,
      callback_url: config.paystack.callbackUrl,
      metadata: {
        ...metadata,
        userId: String(user._id),
        purchaseReference: reference,
      },
      channels: ['card', 'bank', 'ussd', 'bank_transfer', 'mobile_money'],
    }),
  });
}

export async function verifyPaystackTransaction(reference) {
  if (!reference) {
    throw new AppError('A payment reference is required.', 422, 'PAYMENT_REFERENCE_REQUIRED');
  }
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export function isValidPaystackSignature(rawBody, signature) {
  if (!config.paystack.secretKey || !rawBody || !signature) return false;
  const expected = crypto
    .createHmac('sha512', config.paystack.secretKey)
    .update(rawBody)
    .digest('hex');
  const received = String(signature);
  if (received.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function paymentStatusPayload() {
  return {
    provider: 'paystack',
    enabled: config.paystack.enabled,
    configured: config.paystack.configured,
    sandbox: config.paystack.sandbox,
    mode: config.paystack.enabled ? 'live-or-test-keys' : config.paystack.sandbox ? 'sandbox' : 'disabled',
  };
}
