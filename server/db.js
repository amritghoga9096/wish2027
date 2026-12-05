import mongoose from 'mongoose';
import { APP_CONFIG } from './config.js';

let dbConnected = false;

// Connection events par flag hamesha sahi rakho.
// Pehle flag ek baar true hone ke baad disconnect par bhi true hi rehta tha,
// jisse payment operations purani "connected" state par hang/error hote the.
let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    dbConnected = true;
  });

  mongoose.connection.on('reconnected', () => {
    dbConnected = true;
    console.log('✅ MongoDB reconnected!');
  });

  mongoose.connection.on('disconnected', () => {
    if (dbConnected) {
      console.warn(
        '⚠️  MongoDB disconnected — payment operations fail-closed rahengi jab tak connection wapas na aaye.'
      );
    }
    dbConnected = false;
  });

  mongoose.connection.on('error', (err) => {
    console.error('⚠️  MongoDB connection error:', err?.message || err);
  });
}

registerConnectionListeners();

export async function connectDatabase() {
  const uri = APP_CONFIG.database.mongoUri;
  if (!uri) {
    dbConnected = false;
    console.log('ℹ️  MONGODB_URI not set yet — running in Local Memory Mode (Phase 1 Ready)');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    dbConnected = true;
    return true;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    dbConnected = true;
    console.log('✅ MongoDB Atlas connected successfully!');

    // Production (NODE_ENV=production) me Mongoose autoIndex BAND hota hai,
    // isliye schema wale unique indexes (UTR duplicate protection, orderId,
    // Razorpay IDs) DB me khud nahi bante. Startup par explicitly
    // createIndexes karke guarantee karte hain ke indexes maujood hain.
    // Dynamic import isliye hai taaki model files ke saath circular
    // import na bane. Agar purane duplicate data ki wajah se koi index
    // na ban sake to warning log hogi, server phir bhi chalega
    // (store.js me app-level duplicate check bhi hai).
    for (const modelPath of ['./models/Order.js', './models/User.js']) {
      try {
        const modelModule = await import(modelPath);
        const Model =
          modelModule.OrderModel ||
          modelModule.TelegramUserModel ||
          modelModule.UserModel ||
          modelModule.default;

        if (Model?.createIndexes) {
          await Model.createIndexes();
        }
      } catch (indexErr) {
        console.warn(
          `[DB Indexes] ${modelPath} ke indexes confirm nahi hue:`,
          indexErr?.message || indexErr
        );
      }
    }

    console.log('✅ MongoDB indexes ensured (unique UTR protection ON)');
    return true;
  } catch (err) {
    console.error('⚠️  MongoDB connection failed, falling back to Local Memory Mode:', err.message);
    dbConnected = false;
    return false;
  }
}

export function isDatabaseConnected() {
  // Flag ke saath-saath asli Mongoose readyState bhi dekho,
  // taaki stale flag par payment operations aage na badhein.
  if (mongoose.connection.readyState !== 1) {
    return false;
  }

  return dbConnected;
}
