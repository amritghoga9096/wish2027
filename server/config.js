import dotenv from 'dotenv';
import { applyPersistedSettingsToEnv } from './runtimeSettings.js';

dotenv.config();

// Admin Panel → Settings se saved values server .env ke UPAR apply karo.
// Ye call yahan isliye hai taaki neeche buildAppConfig() hamesha effective
// values (panel > .env) hi padhe — restart ke baad bhi.
applyPersistedSettingsToEnv();

/**
 * ============================================================================
 * MASTER SERVER CONFIG — Reads ALL credentials from .env in ONE place
 * ============================================================================
 * NOTE: Admin Panel ki Settings (runtimeSettings.js) live save par
 * process.env patch karti hai aur phir refreshAppConfig() call hota hai,
 * jisse APP_CONFIG ki values bina restart update ho jati hain.
 * (PORT / NODE_ENV / MONGODB_URI jaise restart-required keys is refresh me
 * nayi value nahi lenge — woh agle restart par boot-apply se aayengi.)
 * ============================================================================
 */
function buildAppConfig() {
  return {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || 'development',
    publicSiteUrl: process.env.PUBLIC_SITE_URL || 'https://wish2027.in',
    adminSecretKey: process.env.ADMIN_SECRET_KEY || '',

    database: {
      mongoUri: process.env.MONGODB_URI || '',
    },

    monetization: {
      amazonAffiliateTag: process.env.AMAZON_AFFILIATE_TAG || 'wish2027-21',
      adsgramBlockId: process.env.VITE_ADSGRAM_BLOCK_ID || '',
      monetagTmaZone: process.env.VITE_MONETAG_TMA_ZONE || '',
    },

    telegram: {
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      botUsername: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
      channelUsername: process.env.TELEGRAM_CHANNEL_USERNAME || '',
      channelId: process.env.TELEGRAM_CHANNEL_ID || '',
      miniAppUrl: process.env.TELEGRAM_MINI_APP_URL || process.env.PUBLIC_SITE_URL || 'https://wish2027.in',
      referralsForVip: Number(process.env.TELEGRAM_REFERRALS_FOR_VIP || 3),
      adminIds: (process.env.TELEGRAM_ADMIN_IDS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    },
  };
}

export const APP_CONFIG = buildAppConfig();

/**
 * Panel se settings save hone par APP_CONFIG ko nayi effective values se
 * refresh karta hai. Object identity same rehti hai (Object.assign), isliye
 * jahan-jahan APP_CONFIG import hai wahan turant nayi values dikhengi.
 */
export function refreshAppConfig() {
  Object.assign(APP_CONFIG, buildAppConfig());
}
