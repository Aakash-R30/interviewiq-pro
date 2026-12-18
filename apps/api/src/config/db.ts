import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let memoryServer: { stop: () => Promise<boolean>; getUri: () => string } | null = null;

export async function connectDatabase(overrideUri?: string): Promise<string> {
  if (mongoose.connection.readyState === 1) {
    return env.MONGODB_URI;
  }

  let uri = overrideUri ?? env.MONGODB_URI;

  if (!overrideUri && env.USE_IN_MEMORY_DB) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    logger.info('Connected to in-memory MongoDB instance');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });

  logger.info({ dbReadyState: mongoose.connection.readyState }, 'MongoDB connected');
  return uri;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}
