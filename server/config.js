import dotenv from 'dotenv';

dotenv.config();

/**
 * ============================================================================
 * MASTER SERVER CONFIG — Reads ALL credentials from .env in ONE place
 * ============================================================================
 */
export const APP_CONFIG = {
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
