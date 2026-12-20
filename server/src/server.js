import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import config from './config/env.js';
import Like from './models/Like.js';
import Notification from './models/Notification.js';
import User from './models/User.js';
import EmailVerification from './models/EmailVerification.js';
import { ensureUploadDirs } from './services/imageService.js';
import { startCommunityStreakScheduler } from './services/communityStreakService.js';
import { startStreakScheduler } from './services/streakService.js';
import { startStoryCleanup } from './services/storyService.js';
import { createSocketServer } from './sockets/index.js';

let httpServer;
let io;
let shuttingDown = false;

async function migrateLegacySuperLikes() {
  const likeResult = await Like.updateMany({ type: 'superlike' }, { $set: { type: 'like' } });

  const legacyNotifications = await Notification.find({
    $or: [{ type: 'superlike' }, { title: /super like/i }],
  });
  for (const notification of legacyNotifications) {
    notification.type = 'like';
    if (/super like/i.test(notification.title || '')) {
      notification.title = notification.title
        .replace(/ sent you a Super Like/i, ' liked your profile')
        .replace(/Super Like/gi, 'like');
    }
    if (/standout connection is waiting/i.test(notification.body || '')) {
      notification.body = 'Open your likes to see who is interested in getting to know you.';
    }
    await notification.save();
  }

  // Use the native collection so Mongoose strict mode does not strip these
  // legacy paths now that they are no longer part of the schema.
  const userResult = await User.collection.updateMany(
    {},
    { $unset: { 'membership.superLikesRemaining': '', 'membership.lastAllowanceAt': '' } }
  );

  if (likeResult.modifiedCount || legacyNotifications.length || userResult.modifiedCount) {
    console.log(
      `[migration] Normalized ${likeResult.modifiedCount} legacy like(s), ${legacyNotifications.length} notification(s), ${userResult.modifiedCount} membership record(s).`
    );
  }
}

async function migrateLegacyDevDatabase() {
  const legacyUsers = await User.countDocuments({ email: { $exists: false } });
  const indexes = await User.collection.indexes().catch(() => []);
  const legacyPhoneIndex = indexes.some((index) => Boolean(index.key?.phone));
  const legacyOtpCollections = await mongoose.connection.db
    .listCollections({ name: 'otpverifications' })
    .toArray()
    .catch(() => []);
  if (!legacyUsers && !legacyPhoneIndex && !legacyOtpCollections.length) return;

  if (!config.isProduction && !config.mongoUri) {
    console.warn(
      `[migration] Found legacy phone-based auth data (${legacyUsers} user(s), ${legacyPhoneIndex ? 'phone index, ' : ''}${legacyOtpCollections.length ? 'OTP collection' : ''}). Rebuilding the embedded development database for email verification.`
    );
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes().catch(() => {})));
    return;
  }

  console.warn(
    `[migration] Found legacy phone-based auth data (${legacyUsers} user(s)), but the database was not reset. Migrate those records to email before using email sign-in.`
  );
}

export async function start() {
  await ensureUploadDirs();
  await connectDB();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init().catch(() => {})));
  await migrateLegacyDevDatabase();
  await migrateLegacySuperLikes();

  if (config.seedOnStart) {
    if (config.isProduction) {
      console.warn('[seed] SEED_ON_START is ignored in production.');
    } else {
      const { runSeed } = await import('./seed/seed.js');
      await runSeed({ silent: false });
    }
  }

  httpServer = http.createServer(app);
  io = createSocketServer(httpServer);
  startStoryCleanup();
  startStreakScheduler();
  startCommunityStreakScheduler();

  await new Promise((resolve) => {
    httpServer.listen(config.port, () => {
      console.log(`\n  EKORA API`);
      console.log(`  Environment : ${config.env}`);
      console.log(`  API         : http://localhost:${config.port}/api`);
      console.log(`  Client      : ${config.clientOrigins.join(', ')}`);
      console.log(
        `  Codes       : ${
          config.inlineOtpMode
            ? 'on-screen verification (no email sent)'
            : config.mockOtpEnabled
              ? 'development mock (codes shown in app)'
              : config.emailProvider
        }`
      );
      if (config.mockOtpEnabled) {
        console.log(`  Sign-in     : any valid email works. Demo member ${config.demoEmail}, admin ${config.adminEmails[0]}.`);
      }
      console.log('');
      resolve();
    });
  });
}

export async function shutdown(signal, { exit = true } = {}) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] ${signal} received. Shutting down EKORA API...`);
  try {
    io?.close();
    const closed = new Promise((resolve) => (httpServer ? httpServer.close(resolve) : resolve()));
    httpServer?.closeIdleConnections?.();
    await closed;
    await mongoose.disconnect().catch(() => {});
    await disconnectDB();
  } finally {
    if (exit) process.exit(0);
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (error) => {
    console.error('[server] Unhandled promise rejection:', error);
  });
  process.on('uncaughtException', (error) => {
    console.error('[server] Uncaught exception:', error);
    shutdown('uncaughtException');
  });

  start().catch((error) => {
    console.error('[server] Failed to start:', error);
    process.exit(1);
  });
}
