import mongoose from 'mongoose';
import { APP_CONFIG } from './config.js';

let dbConnected = false;

export async function connectDatabase() {
  const uri = APP_CONFIG.database.mongoUri;
  if (!uri) {
    console.log('ℹ️  MONGODB_URI not set yet — running in Local Memory Mode (Phase 1 Ready)');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    dbConnected = true;
    console.log('✅ MongoDB Atlas connected successfully!');
    return true;
  } catch (err) {
    console.error('⚠️  MongoDB connection failed, falling back to Local Memory Mode:', err.message);
    dbConnected = false;
    return false;
  }
}

export function isDatabaseConnected() {
  return dbConnected;
}
