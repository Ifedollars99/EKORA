import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import config from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import { generalLimiter } from './middleware/rateLimits.js';
import accountRoutes from './routes/accountRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import authRoutes from './routes/authRoutes.js';
import blockRoutes from './routes/blockRoutes.js';
import communityRoutes from './routes/communityRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import discoveryRoutes from './routes/discoveryRoutes.js';
import likeRoutes from './routes/likeRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import storyRoutes from './routes/storyRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import giftRoutes from './routes/giftRoutes.js';
import { paymentStatusPayload } from './services/paystackService.js';
import { emailStatus } from './services/emailService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.isProduction ? 1 : false);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
  })
);

const corsOptions = {
  origin(origin, callback) {
    // Vite is exposed on the local network during development, so members may
    // open the app through localhost, 127.0.0.1, a LAN IP or a machine name.
    // Production keeps the explicit CLIENT_URL allowlist.
    if (!origin || !config.isProduction || config.clientOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error('Origin not allowed by EKORA CORS policy.');
    error.statusCode = 403;
    error.code = 'ORIGIN_NOT_ALLOWED';
    return callback(error);
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
  maxAge: 86400,
};
app.use(cors(corsOptions));

// Paystack signs the raw webhook body. Keep the exact bytes for HMAC
// verification while still parsing JSON for every other route.
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buffer) => {
      if (buffer?.length) req.rawBody = Buffer.from(buffer);
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(mongoSanitize({ replaceWith: '_' }));

if (!config.isProduction) {
  app.use(morgan(':method :url :status :response-time ms'));
}

app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
// Community chat images are private member content. They are never served by
// the public upload handler; authenticated delivery goes through the community
// message image route instead.
app.use('/uploads/private', (_req, res) => {
  res.status(404).json({ success: false, message: 'Not found.', code: 'NOT_FOUND' });
});
app.use(
  '/uploads',
  express.static(config.uploadDir, {
    maxAge: config.isProduction ? '30d' : 0,
    immutable: config.isProduction,
    dotfiles: 'deny',
    index: false,
  })
);

app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', (_req, res) => {
  const dbState = ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'EKORA API',
      environment: config.env,
      db: dbState,
      email: emailStatus(),
      payments: paymentStatusPayload(),
      time: new Date().toISOString(),
    },
  });
});

app.get('/api', (_req, res) => {
  res.json({
    success: true,
    message: 'EKORA API',
    version: '1.0.0',
  });
});

app.use('/api', generalLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/likes', likeRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/gifts', giftRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/blocks', blockRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', notFound);

if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { maxAge: config.isProduction ? '1h' : 0 }));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.use(notFound);
}

app.use(errorHandler);

export default app;
