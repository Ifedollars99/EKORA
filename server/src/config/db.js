import dns from 'node:dns';
import fs from 'node:fs';
import mongoose from 'mongoose';
import config from './env.js';

dns.setDefaultResultOrder('ipv4first');

let memoryServer = null;

export async function connectDB() {
  let uri = config.mongoUri;

  if (!uri) {
    if (config.isProduction) {
      throw new Error('MONGODB_URI is required in production.');
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    fs.mkdirSync(config.memoryDbPath, { recursive: true });
    console.log('[db] No MONGODB_URI set — starting embedded development MongoDB.');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbPath: config.memoryDbPath,
        storageEngine: 'wiredTiger',
        launchTimeout: 120000,
      },
    });
    uri = memoryServer.getUri('mmk_matchmaking');
    console.log('[db] Embedded MongoDB ready. Development data is stored under server/data/db.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 15000,
  });
  console.log(`[db] Connected to MongoDB (${mongoose.connection.name}).`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export async function clearDB() {
  await mongoose.connection.db.dropDatabase();
}
