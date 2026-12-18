import http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import config from './config/env.js';
import Like from './models/Like.js';
import Notification from './models/Notification.js';
import User from './models/User.js';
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

async function start() {
  await ensureUploadDirs();
  await connectDB();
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

  httpServer.listen(config.port, () => {
    console.log(`\n  EKORA API`);
    console.log(`  Environment : ${config.env}`);
    console.log(`  API         : http://localhost:${config.port}/api`);
    console.log(`  Client      : ${config.clientOrigins.join(', ')}`);
    console.log(`  SMS         : ${config.mockOtpEnabled ? 'development mock (codes shown in app)' : config.smsProvider}`);
    if (config.mockOtpEnabled) {
      console.log(`  Dev sign-in : any valid international number works. Demo member ${config.demoPhone}, admin ${config.adminPhones[0]}.`);
    }
    console.log('');
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] ${signal} received. Shutting down EKORA API...`);
  try {
    io?.close();
    await new Promise((resolve) => (httpServer ? httpServer.close(resolve) : resolve()));
    await mongoose.disconnect().catch(() => {});
    await disconnectDB();
  } finally {
    process.exit(0);
  }
}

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
