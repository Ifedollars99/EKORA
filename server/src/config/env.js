import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const isProduction = process.env.NODE_ENV === 'production';
const truthy = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
};

const normalizeOrigin = (value) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
};

// Temporary launch mode: generate the OTP and return it to the app so it can be
// shown on screen. No email is sent and no SMTP/Brevo configuration is needed.
// Set OTP_INLINE_ONLY=false later to re-enable real email delivery.
const inlineOtpMode = truthy(process.env.OTP_INLINE_ONLY, true);
const emailProvider = inlineOtpMode
  ? 'inline'
  : (process.env.EMAIL_PROVIDER || (isProduction ? '' : 'mock')).trim().toLowerCase();
const mockOtpEnabled =
  inlineOtpMode || (!isProduction && (truthy(process.env.DEV_MOCK_OTP) || emailProvider === 'mock'));
const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpSecure = truthy(process.env.SMTP_SECURE, smtpPort === 465);
const emailFrom = (process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
const brevoApiUrl = (process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email')
  .trim()
  .replace(/\/+$/, '');
const brevoTimeoutMs = Math.min(30000, Math.max(3000, Number(process.env.BREVO_TIMEOUT_MS) || 12000));

const aiEnabled = truthy(process.env.AI_ENABLED, true);
const aiApiKey = process.env.AI_API_KEY || '';

if (isProduction) {
  const missing = [];
  if (!process.env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) missing.push('JWT_SECRET (min 32 chars)');
  if (!process.env.OTP_PEPPER || process.env.OTP_PEPPER.length < 16) missing.push('OTP_PEPPER (min 16 chars)');
  if (!process.env.CLIENT_URL) missing.push('CLIENT_URL');
  if (!inlineOtpMode) {
    if (!['smtp', 'brevo'].includes(emailProvider)) missing.push('EMAIL_PROVIDER (smtp or brevo)');
    if (!emailFrom) missing.push('EMAIL_FROM');
    if (emailProvider === 'smtp') {
      if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');
      if (!process.env.SMTP_USER) missing.push('SMTP_USER');
      if (!process.env.SMTP_PASS) missing.push('SMTP_PASS');
    } else if (emailProvider === 'brevo') {
      if (!brevoApiKey) missing.push('BREVO_API_KEY');
    }
  }
  if (missing.length) {
    throw new Error(`Missing or unsafe production configuration: ${missing.join(', ')}`);
  }
  if (!inlineOtpMode && truthy(process.env.DEV_MOCK_OTP)) {
    throw new Error('DEV_MOCK_OTP cannot be enabled in production while email delivery is active.');
  }
}

const clientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY || '';
const paystackPublicKey = process.env.PAYSTACK_PUBLIC_KEY || '';
const paystackEnabled =
  truthy(process.env.PAYSTACK_ENABLED, Boolean(paystackSecretKey)) &&
  Boolean(paystackSecretKey) &&
  !truthy(process.env.PAYSTACK_DISABLED);
// Simulating a completed payment is only ever possible outside production,
// and only when the operator explicitly opts in. It is never a production path.
const paystackSandbox = !isProduction && truthy(process.env.PAYSTACK_SANDBOX, false);

// Vite is often opened through either loopback host. Browsers send an Origin
// header on same-origin POSTs, so both spellings must be allowed in development
// or the proxied OTP request is rejected as cross-origin.
if (!isProduction) {
  for (const devOrigin of [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]) {
    if (!clientOrigins.includes(devOrigin)) clientOrigins.push(devOrigin);
  }
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 5000,
  clientOrigins,
  mongoUri: process.env.MONGODB_URI || '',
  memoryDbPath: path.join(serverRoot, 'data', 'db'),
  jwtSecret: process.env.JWT_SECRET || 'ekora-development-secret-change-before-deploying',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  registrationTokenExpiresIn: '30m',
  otpPepper: process.env.OTP_PEPPER || process.env.JWT_SECRET || 'ekora-otp-development-pepper',
  otpExpiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES) || 10,
  otpResendSeconds: Number(process.env.OTP_RESEND_SECONDS) || 60,
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
  otpMaxPerHour: Number(process.env.OTP_MAX_PER_HOUR) || 5,
  emailProvider,
  inlineOtpMode,
  mockOtpEnabled,
  emailFrom,
  brevo: {
    apiKey: brevoApiKey,
    apiUrl: brevoApiUrl,
    timeoutMs: brevoTimeoutMs,
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: smtpPort,
    secure: smtpSecure,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: emailFrom,
  },
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(serverRoot, process.env.UPLOAD_DIR)
    : path.join(serverRoot, 'uploads'),
  autoApproveUploads: truthy(process.env.AUTO_APPROVE_UPLOADS, !isProduction),
  seedOnStart: truthy(process.env.SEED_ON_START, false),
  adminEmails: (process.env.ADMIN_EMAILS || 'admin@ekora.app')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
  demoEmail: (process.env.DEMO_EMAIL || 'demo@ekora.app').trim().toLowerCase(),
  socketPath: '/socket.io',
  coins: {
    currencyName: process.env.COIN_CURRENCY_NAME || 'EKORA Coins',
    currencySymbol: process.env.COIN_CURRENCY_SYMBOL || '◈',
    shortName: process.env.COIN_SHORT_NAME || 'coins',
  },
  paystack: {
    enabled: paystackEnabled,
    configured: Boolean(paystackSecretKey),
    sandbox: paystackSandbox,
    secretKey: paystackSecretKey,
    publicKey: paystackPublicKey,
    baseUrl: (process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/+$/, ''),
    callbackUrl:
      process.env.PAYSTACK_CALLBACK_URL || `${clientOrigins[0] || 'http://localhost:5173'}/wallet`,
    emailDomain: process.env.PAYSTACK_EMAIL_DOMAIN || 'payments.ekora.com',
  },
  ai: {
    enabled: aiEnabled,
    // The hosted provider is optional. Without a key the server falls back to
    // the built-in local companion so the feature always works out of the box.
    remoteEnabled: aiEnabled && Boolean(aiApiKey),
    name: process.env.AI_NAME || 'Spark',
    apiKey: aiApiKey,
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    maxHistory: Math.min(40, Math.max(6, Number(process.env.AI_MAX_HISTORY) || 20)),
    timeoutMs: Math.min(60000, Math.max(3000, Number(process.env.AI_TIMEOUT_MS) || 15000)),
  },
};

export default config;
