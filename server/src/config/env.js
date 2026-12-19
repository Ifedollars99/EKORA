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

const smsProvider = (process.env.SMS_PROVIDER || (isProduction ? '' : 'mock')).toLowerCase();
const mockOtpEnabled = !isProduction && (truthy(process.env.DEV_MOCK_OTP) || smsProvider === 'mock');

const aiEnabled = truthy(process.env.AI_ENABLED, true);
const aiApiKey = process.env.AI_API_KEY || '';

if (isProduction) {
  const missing = [];
  if (!process.env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) missing.push('JWT_SECRET (min 32 chars)');
  if (!process.env.OTP_PEPPER || process.env.OTP_PEPPER.length < 16) missing.push('OTP_PEPPER (min 16 chars)');
  if (!['termii', 'africastalking'].includes(smsProvider)) missing.push('SMS_PROVIDER (termii or africastalking)');
  if (missing.length) {
    throw new Error(`Missing or unsafe production configuration: ${missing.join(', ')}`);
  }
  if (truthy(process.env.DEV_MOCK_OTP)) {
    throw new Error('DEV_MOCK_OTP cannot be enabled in production.');
  }
}

const clientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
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
  smsProvider,
  mockOtpEnabled,
  termii: {
    apiKey: process.env.TERMII_API_KEY || '',
    senderId: process.env.TERMII_SENDER_ID || 'Ekora',
    sharedSenderIds: (process.env.TERMII_SHARED_SENDER_IDS || 'N-Alert,Termii')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    channel: process.env.TERMII_CHANNEL || 'dnd',
    baseUrl: process.env.TERMII_BASE_URL || 'https://api.ng.termii.com',
  },
  africastalking: {
    apiKey: process.env.AT_API_KEY || '',
    username: process.env.AT_USERNAME || '',
    senderId: process.env.AT_SENDER_ID || '',
  },
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(serverRoot, process.env.UPLOAD_DIR)
    : path.join(serverRoot, 'uploads'),
  autoApproveUploads: truthy(process.env.AUTO_APPROVE_UPLOADS, !isProduction),
  seedOnStart: truthy(process.env.SEED_ON_START, false),
  adminPhones: (process.env.ADMIN_PHONES || '+2348020000001').split(',').map((v) => v.trim()).filter(Boolean),
  demoPhone: process.env.DEMO_PHONE || '+2348020000002',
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
