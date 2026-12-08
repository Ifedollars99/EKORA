import http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import config from './config/env.js';
import { ensureUploadDirs } from './services/imageService.js';
import { startCommunityStreakScheduler } from './services/communityStreakService.js';
import { startStreakScheduler } from './services/streakService.js';
import { startStoryCleanup } from './services/storyService.js';
import { createSocketServer } from './sockets/index.js';

let httpServer;
let io;
let shuttingDown = false;

async function start() {
  await ensureUploadDirs();
  await connectDB();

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
    console.log(`\n  MMK Matchmaking API`);
    console.log(`  Environment : ${config.env}`);
    console.log(`  API         : http://localhost:${config.port}/api`);
    console.log(`  Client      : ${config.clientOrigins.join(', ')}`);
    console.log(`  SMS         : ${config.mockOtpEnabled ? 'development mock (codes shown in app)' : config.smsProvider}`);
    if (config.mockOtpEnabled) {
      console.log(`  Dev sign-in : any valid Nigerian number works. Demo member ${config.demoPhone}, admin ${config.adminPhones[0]}.`);
    }
    console.log('');
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] ${signal} received. Shutting down MMK API...`);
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
