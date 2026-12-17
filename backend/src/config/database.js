import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;

export async function connectDatabase(uri = env.MONGODB_URI) {
  if (!listenersRegistered) {
    mongoose.connection.on('error', (error) => {
      console.error('[MongoDB] Connection error:', error.message);
    });
    mongoose.connection.on('disconnected', () => {
      if (env.NODE_ENV !== 'test') {
        console.warn('[MongoDB] Disconnected from database');
      }
    });
    listenersRegistered = true;
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
