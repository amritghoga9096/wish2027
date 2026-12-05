import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import {
  PAYMENT_CONFIG,
  refreshPaymentConfig,
  buildCreateOrderPayload,
  verifyWebhookSignature,
  verifyBasePayCreateOrderResponse,
  isLiveGatewayReady,
  amountToMinorUnits,
  isRazorpayReady,
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from './paymentConfig.js';

import { APP_CONFIG, refreshAppConfig } from './config.js';
import {
  getSettingsForAdmin,
  setRuntimeValues,
  registerSettingsChangeListener,
} from './runtimeSettings.js';
import { connectDatabase, isDatabaseConnected } from './db.js';

import {
  clearApplicationDatabase,
  getTelegramUserById,
  createGuestOrderAccessToken,
  getOrderForOwner,
  saveOrder,
  getOrder,
  submitOrderUtr,
  getPendingPaymentOrders,
  approveOrderPayment,
  rejectOrderPayment,
  markOrderPaid,
  markRazorpayOrderPaid,
  getOrderByRazorpayOrderId,
  attachGatewayOrderNo,
  unlockTelegramUserVip,
  getRecentOrders,
  getPlatformStats,
  recordMetricEvent,
  savePrizeClaim,
  getRecentPrizeClaims,
} from './store.js';

import { getAffiliateDeals } from './dealsConfig.js';
import { getCmsData, saveCmsData, pickWeightedSpinReward } from './cmsStore.js';
import { startTelegramBot, restartTelegramBot, getBotInstance } from './bot/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = APP_CONFIG.port;

// BasePay minimum amount documented in the supplied gateway information.
// Keep BasePay unavailable for the current ₹19 VIP pack.
const BASEPAY_MINIMUM_AMOUNT = 100;
const TELEGRAM_INIT_DATA_MAX_AGE_SECONDS = 24 * 60 * 60;
const ALLOWED_PLAN = 'vip_gold_2027';

// ----------------------------------------------------------------------------
// CORS: sirf apni site (aur local dev) se browser requests allow.
// Server-to-server webhooks (Razorpay/BasePay) bina Origin aate hain — allowed.
// ----------------------------------------------------------------------------
const allowedOrigins = new Set(
  [
    APP_CONFIG.publicSiteUrl,
    PAYMENT_CONFIG.publicSiteUrl,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4000',
    'http://127.0.0.1:4000',
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }

      // Panel → Settings se PUBLIC_SITE_URL badalne par nayi origin bhi allow
      // (allowedOrigins startup par bana tha — live value yahan check karte hain).
      if (
        origin === APP_CONFIG.publicSiteUrl ||
        origin === PAYMENT_CONFIG.publicSiteUrl
      ) {
        return callback(null, true);
      }

      return callback(null, false);
    },
  })
);

// rawBody capture is needed for Razorpay webhook signature verification.
// Bina raw body ke webhook signature verify nahi ho sakta.
app.use(
  express.json({
    limit: '12mb',
    verify: (req, _res, buf) => {
      if (buf && buf.length > 0) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

// ----------------------------------------------------------------------------
// Simple in-memory rate limiting (koi nayi dependency nahi).
// NOTE: Agar server proxy/CDN ke peeche hai to deployment par
// `app.set('trust proxy', 1)` enable karein taaki asal client IP mile.
// ----------------------------------------------------------------------------
function createRateLimiter({ windowMs, max, label }) {
  const hits = new Map();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (now - entry.resetAt > windowMs) {
        hits.delete(key);
      }
    }
  }, 10 * 60 * 1000);

  cleanup.unref?.();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${label}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;

    let entry = hits.get(key);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      res.set(
        'Retry-After',
        String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000)))
      );

      return res.status(429).json({
        success: false,
        error: 'Too many requests. Please try again in a few minutes.',
      });
    }

    return next();
  };
}

const paymentCreateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  label: 'payment-create',
});

const paymentVerifyLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  label: 'payment-verify',
});

const submitUtrLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  label: 'submit-utr',
});

const spinLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 90,
  label: 'spin',
});

const metricsLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  label: 'metrics',
});

const adminLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  label: 'admin',
});

function sanitizeCmsForPublic(cms) {
  return {
    ...cms,
    spinRewards: (cms.spinRewards || []).map(({ winChance: _hidden, ...publicFields }) => publicFields),
  };
}

function safeEqualString(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));

  if (left.length === 0 || left.length !== right.length) {
    return false;
  }

  return crypto.timingSafeEqual(left, right);
}

function requireAdmin(req, res, next) {
  // Sirf header se key accept hoti hai.
  // Pehle query string (?key=) bhi accept hoti thi — wo logs/history me
  // leak hoti hai, isliye hata diya.
  const provided = req.get('x-admin-key') || '';

  if (
    !APP_CONFIG.adminSecretKey ||
    !safeEqualString(provided, APP_CONFIG.adminSecretKey)
  ) {
    return res.status(401).json({
      success: false,
      error: 'Invalid ADMIN_SECRET_KEY',
    });
  }

  return next();
}

function safeEqualHex(a, b) {
  if (
    typeof a !== 'string' ||
    typeof b !== 'string' ||
    !/^[a-f0-9]+$/i.test(a) ||
    !/^[a-f0-9]+$/i.test(b)
  ) {
    return false;
  }

  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');

  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/**
 * Admin ko order bhejte waqt secrets strip kar do.
 * (Schema me select:false hai, ye belt-and-suspenders hai.)
 */
function stripOrderSecrets(order) {
  if (!order || typeof order !== 'object') return order;

  const { guestAccessTokenHash: _hidden, ...safeOrder } = order;
  return safeOrder;
}

function stripOrderList(orders) {
  return (orders || []).map(stripOrderSecrets);
}

/**
 * Verify Telegram Mini App initData using the official WebApp HMAC process.
 * Never trust telegramId supplied directly in a request body.
 */
function verifyTelegramInitData(initData) {
  try {
    if (
      !APP_CONFIG.telegram.botToken ||
      typeof initData !== 'string' ||
      !initData.trim()
    ) {
      return null;
    }

    const params = new URLSearchParams(initData);
    const receivedHash = params.get('hash');
    const authDate = Number(params.get('auth_date'));

    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
      return null;
    }

    if (!Number.isFinite(authDate)) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);

    if (
      authDate > now + 60 ||
      now - authDate > TELEGRAM_INIT_DATA_MAX_AGE_SECONDS
    ) {
      return null;
    }

    // Official tarika: keys ko simple alphabetical order me sort karo.
    // localeCompare mixed-case keys (jaise canSendAfter) par alag order
    // de sakta hai, isliye simple string compare use karte hain.
    const dataCheckString = [...params.entries()]
      .filter(([key]) => key !== 'hash')
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(APP_CONFIG.telegram.botToken)
      .digest();

    const calculatedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (!safeEqualHex(calculatedHash, receivedHash)) {
      return null;
    }

    const userRaw = params.get('user');

    if (!userRaw) {
      return null;
    }

    const user = JSON.parse(userRaw);

    if (!user?.id) {
      return null;
    }

    return {
      telegramId: String(user.id),
      user,
    };
  } catch {
    return null;
  }
}

function getVerifiedTelegramOwner(req) {
  const initData =
    req.get('x-telegram-init-data') ||
    req.body?.telegramInitData ||
    '';

  return verifyTelegramInitData(initData);
}

function getGuestToken(req) {
  return (
    req.get('x-guest-order-token') ||
    req.body?.guestAccessToken ||
    ''
  );
}

async function getVerifiedOrderOwner(req, orderId) {
  const telegramOwner = getVerifiedTelegramOwner(req);

  return getOrderForOwner({
    orderId,
    telegramId: telegramOwner?.telegramId || '',
    guestAccessToken: getGuestToken(req),
  });
}

function sendVipNotification(telegramId, orderId, title = 'VIP Gold 2027 Pack Activated!') {
  const bot = getBotInstance();

  if (!bot || !telegramId) {
    return;
  }

  bot.api
    .sendMessage(
      Number(telegramId),
      `👑 *${title}*\nOrder ID: \`${orderId}\``,
      { parse_mode: 'Markdown' }
    )
    .catch((err) => {
      console.warn('[VIP Telegram Notification]', err?.message || err);
    });
}

function isManualUpiEnabled() {
  return Boolean(PAYMENT_CONFIG.manualUpi?.enabled);
}

function isRazorpayLinkEnabled() {
  return Boolean(PAYMENT_CONFIG.razorpayLink?.enabled);
}

function isBasePayAvailable(amount) {
  return (
    isLiveGatewayReady() &&
    PAYMENT_CONFIG.gatewayName === 'basepay' &&
    Number(amount) >= BASEPAY_MINIMUM_AMOUNT
  );
}

// ----------------------------------------------------------------------------
// ADMIN SETTINGS LIVE-APPLY LISTENER
// Panel → Settings se koi value save hote hi:
// 1) APP_CONFIG + PAYMENT_CONFIG turant refresh (bina restart naye toggles/
//    credentials effective)
// 2) Telegram token/username badla ho to bot auto-restart (background me —
//    save response ko block nahi karta; galat token par bot band rahega aur
//    sahi token dobara save karne se live ho jayega)
// ----------------------------------------------------------------------------
registerSettingsChangeListener(({ changedKeys }) => {
  refreshAppConfig();
  refreshPaymentConfig();

  if (
    changedKeys.includes('TELEGRAM_BOT_TOKEN') ||
    changedKeys.includes('TELEGRAM_BOT_USERNAME')
  ) {
    restartTelegramBot().catch((err) =>
      console.error('[Bot Restart] Failed:', err?.message || err)
    );
  }
});

/**
 * Har payment method ki live readiness — Settings tab me "Ready / Missing"
 * status dikhane aur save ke baad warnings dene ke liye.
 * Ready ka matlab: method ON hai AUR uske zaroori credentials bhi set hain.
 */
function getPaymentMethodReadiness() {
  const vipPrice = Number(getCmsData().vip?.price ?? PAYMENT_CONFIG.vipPack.price);

  const manualUpiMissing = [];
  if (!PAYMENT_CONFIG.manualUpi.enabled) manualUpiMissing.push('Method enable nahi hai');
  if (!PAYMENT_CONFIG.manualUpi.upiId) manualUpiMissing.push('UPI ID missing hai');

  const razorpayMissing = [];
  if (!PAYMENT_CONFIG.razorpay.enabled) razorpayMissing.push('Method enable nahi hai');
  if (!PAYMENT_CONFIG.razorpay.keyId) razorpayMissing.push('Key ID missing hai');
  if (!PAYMENT_CONFIG.razorpay.keySecret) razorpayMissing.push('Key Secret missing hai');

  const razorpayLinkMissing = [];
  if (!PAYMENT_CONFIG.razorpayLink.enabled) razorpayLinkMissing.push('Method enable nahi hai');
  if (!PAYMENT_CONFIG.razorpayLink.paymentLink) razorpayLinkMissing.push('Payment Link missing hai');

  const basepayMissing = [];
  if (!PAYMENT_CONFIG.basepay.enabled) basepayMissing.push('Method enable nahi hai');
  if (PAYMENT_CONFIG.gatewayName !== 'basepay') basepayMissing.push('PAYMENT_GATEWAY_NAME basepay nahi hai (restart-required)');
  if (PAYMENT_CONFIG.mode !== 'live') basepayMissing.push('PAYMENT_MODE live nahi hai');
  if (!PAYMENT_CONFIG.merchantId) basepayMissing.push('Merchant ID missing hai');
  if (!PAYMENT_CONFIG.merchantSecret) basepayMissing.push('Merchant Secret missing hai');
  if (Number(vipPrice) < BASEPAY_MINIMUM_AMOUNT) {
    basepayMissing.push(`VIP price ₹${vipPrice} hai — BasePay ko ₹${BASEPAY_MINIMUM_AMOUNT}+ chahiye`);
  }

  if (PAYMENT_CONFIG.basepay.enabled && !isBasePayAvailable(vipPrice) && basepayMissing.length === 0) {
    basepayMissing.push('Gateway configuration check karein (endpoint, channel code, currency aur credentials).');
  }

  return {
    manual_upi: {
      enabled: Boolean(PAYMENT_CONFIG.manualUpi.enabled),
      ready: PAYMENT_CONFIG.manualUpi.enabled && Boolean(PAYMENT_CONFIG.manualUpi.upiId),
      missing: manualUpiMissing,
    },
    razorpay: {
      enabled: Boolean(PAYMENT_CONFIG.razorpay.enabled),
      ready: isRazorpayReady(),
      missing: razorpayMissing,
    },
    razorpay_link: {
      enabled: Boolean(PAYMENT_CONFIG.razorpayLink.enabled),
      ready: PAYMENT_CONFIG.razorpayLink.enabled && Boolean(PAYMENT_CONFIG.razorpayLink.paymentLink),
      missing: razorpayLinkMissing,
    },
    basepay: {
      enabled: Boolean(PAYMENT_CONFIG.basepay.enabled),
      ready: isBasePayAvailable(vipPrice),
      missing: basepayMissing,
    },
  };
}

function getPaymentWarnings(readiness) {
  const warnings = [];
  const methods = Object.values(readiness);

  for (const [id, m] of Object.entries(readiness)) {
    if (m.enabled && !m.ready) {
      warnings.push(
        `${id} enable hai lekin ready nahi — missing: ${m.missing.join(', ')}.`
      );
    }
  }

  if (!methods.some((m) => m.ready)) {
    warnings.push(
      '⚠️ Koi payment method ready nahi hai — users checkout par pay nahi kar payenge. Kam se kam ek method (jaise Manual UPI) enable + credentials set karein.'
    );
  }

  return warnings;
}

function buildAdminSettingsPayload() {
  const payload = getSettingsForAdmin();
  const readiness = getPaymentMethodReadiness();

  payload.paymentMethods = payload.paymentMethods.map((m) => ({
    ...m,
    ...(readiness[m.id] || {}),
  }));
  payload.warnings = getPaymentWarnings(readiness);

  return payload;
}

/**
 * Per-order dynamic UPI intent banta hai — amount aur hamara order
 * reference auto-filled aata hai, taaki admin ko reconciliation easy ho.
 * UPI `tr` (transaction reference) max 35 chars hota hai; hamara
 * orderId ~26 chars ka hai, limit ke andar hai.
 */
function buildUpiIntentUrl({ upiId, payeeName, amount, orderId }) {
  const params = new URLSearchParams({
    pa: String(upiId),
    pn: String(payeeName || 'Wish2027'),
    am: Number(amount).toFixed(2),
    cu: 'INR',
    tr: String(orderId),
    tn: 'Wish2027 VIP Gold Pack',
  });

  return `upi://pay?${params.toString()}`;
}

/**
 * Health check
 * NOTE: Stats yahan se hata diye hain — revenue/user counts public nahi hone chahiye.
 * Stats sirf admin endpoint (/api/admin/overview) par milte hain.
 */
app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    service: 'Wish2027 Full-Stack API + Telegram Bot Server',
    database: isDatabaseConnected() ? 'mongodb_connected' : 'local_memory_fallback',
    telegramBot: getBotInstance()
      ? 'running'
      : APP_CONFIG.telegram.isConfigured
        ? 'configured'
        : 'not_configured_yet',
    paymentMode: isLiveGatewayReady() ? 'live' : 'manual_or_demo',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Public safe config
 */
function handlePublicConfig(_req, res) {
  const cms = getCmsData();
  const channelUsername = APP_CONFIG.telegram.channelUsername || '';

  const channelUrl = channelUsername
    ? `https://t.me/${channelUsername.replace(/^@/, '')}`
    : '';

  const vipPrice = Number(cms.vip?.price ?? PAYMENT_CONFIG.vipPack.price);

  res.json({
    success: true,
    gatewayName: PAYMENT_CONFIG.gatewayName,
    mode: isLiveGatewayReady() ? 'live' : 'manual_or_demo',
    channelCode: PAYMENT_CONFIG.channelCode,

    paymentMethods: {
      manualUpi: {
        // Enabled sirf tab public dikhao jab UPI ID bhi set ho — warna user
        // checkout par method dekh kar fail hoga (panel readiness warn karti hai).
        enabled: isManualUpiEnabled() && Boolean(PAYMENT_CONFIG.manualUpi.upiId),
        upiId: isManualUpiEnabled() && PAYMENT_CONFIG.manualUpi.upiId ? PAYMENT_CONFIG.manualUpi.upiId : '',
        payeeName: isManualUpiEnabled() && PAYMENT_CONFIG.manualUpi.upiId ? PAYMENT_CONFIG.manualUpi.name : '',
        qrUrl: isManualUpiEnabled() && PAYMENT_CONFIG.manualUpi.upiId ? PAYMENT_CONFIG.manualUpi.qrUrl : '',
      },
      razorpay: {
        // Orders API auto flow. Key ID public hai, secret kabhi nahi jata.
        enabled: isRazorpayReady(),
        keyId: isRazorpayReady() ? PAYMENT_CONFIG.razorpay.keyId : '',
      },
      razorpayLink: {
        enabled: isRazorpayLinkEnabled() && Boolean(PAYMENT_CONFIG.razorpayLink.paymentLink),
        paymentLink: isRazorpayLinkEnabled() && PAYMENT_CONFIG.razorpayLink.paymentLink
          ? PAYMENT_CONFIG.razorpayLink.paymentLink
          : '',
      },
      basepay: {
        enabled: isBasePayAvailable(vipPrice),
        minimumAmount: BASEPAY_MINIMUM_AMOUNT,
      },
    },

    vipPack: {
      price: vipPrice,
      mrp: Number(cms.vip?.mrp ?? 99),
      currency: cms.vip?.currency || PAYMENT_CONFIG.vipPack.currency,
      title: cms.vip?.title || PAYMENT_CONFIG.vipPack.title,
      badgeText: cms.vip?.badgeText || 'New Year 2027 Special',
      sharesForFreeVip: Number(cms.vip?.sharesForFreeVip ?? 3),
      perks: cms.vip?.perks || [],
    },

    siteUrl: PAYMENT_CONFIG.publicSiteUrl,

    telegram: {
      botUsername: APP_CONFIG.telegram.botUsername,
      channelUsername,
      channelUrl,
      referralsForVip: Number(
        cms.vip?.sharesForFreeVip ?? APP_CONFIG.telegram.referralsForVip
      ),
    },

    monetization: {
      adsgramBlockId:
        cms.adNetworks?.adsgramBlockId || APP_CONFIG.monetization.adsgramBlockId,
      monetagTmaZone:
        cms.adNetworks?.monetagTmaZone || APP_CONFIG.monetization.monetagTmaZone,
      smartlinkUrl: cms.adNetworks?.smartlinkUrl || '',
    },

    cms: sanitizeCmsForPublic(cms),
  });
}

app.get('/api/config/public', handlePublicConfig);
app.get('/api/config', handlePublicConfig);

/**
 * Public CMS endpoint
 */
app.get('/api/cms/public', (_req, res) => {
  res.json({
    success: true,
    cms: sanitizeCmsForPublic(getCmsData()),
  });
});

/**
 * Server-side weighted spin engine
 *
 * Telegram identity sirf verified initData se aati hai.
 * Body me bheja gaya plain telegramId ab IGNORE hota hai (spoofing band).
 * Agar spin par VIP reward aaye aur Telegram identity verified ho,
 * to server side par bhi VIP mark ho jata hai (frontend localStorage
 * ke bharose nahi rehta).
 */
app.post('/api/spin/play', spinLimiter, async (req, res) => {
  try {
    const { playerName = 'Guest' } = req.body || {};
    const { index, reward } = pickWeightedSpinReward();

    recordMetricEvent('lucky_spin');

    const telegramOwner = getVerifiedTelegramOwner(req);
    const verifiedTelegramId = telegramOwner?.telegramId || '';

    let claimCode = null;
    let telegramClaimUrl = null;

    if (reward?.isRealPrize) {
      // Pehle 3 bytes (24-bit) the — brute force easy tha. Ab 4 bytes (32-bit).
      claimCode = `CLAIM-2027-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      savePrizeClaim({
        claimCode,
        prizeId: reward.id,
        prizeLabel: reward.label,
        playerName: String(playerName).slice(0, 50),
        telegramId: verifiedTelegramId,
        status: 'WON_PENDING_CLAIM',
        createdAt: new Date().toISOString(),
      });

      const botUser = APP_CONFIG.telegram.botUsername;
      const channelUser = APP_CONFIG.telegram.channelUsername.replace(/^@/, '');

      if (botUser) {
        telegramClaimUrl = `https://t.me/${botUser}?start=claim_${claimCode}`;
      } else if (channelUser) {
        telegramClaimUrl = `https://t.me/${channelUser}`;
      }
    }

    // Spin VIP: server par bhi mark karo jab identity verified ho.
    if (reward?.type === 'vip' && verifiedTelegramId) {
      try {
        await unlockTelegramUserVip(verifiedTelegramId, 'spin');
      } catch (spinVipErr) {
        console.warn(
          '[Spin VIP Unlock]',
          spinVipErr?.message || spinVipErr
        );
      }
    }

    const { winChance: _hidden, ...publicReward } = reward || {};

    return res.json({
      success: true,
      pickedIndex: index,
      reward: publicReward,
      claimCode,
      telegramClaimUrl,
    });
  } catch (err) {
    console.error('[Spin Error]', err?.message || err);

    return res.status(500).json({
      success: false,
      error: 'Spin failed. Please try again.',
    });
  }
});

/**
 * Affiliate deals
 */
app.get('/api/deals', (_req, res) => {
  res.json({
    success: true,
    deals: getAffiliateDeals(),
  });
});

/**
 * Monetization events
 */
app.post('/api/metrics/event', metricsLimiter, (req, res) => {
  const { type } = req.body || {};
  const metrics = recordMetricEvent(type);

  res.json({
    success: true,
    metrics,
  });
});

/**
 * Telegram user status
 *
 * SECURITY: Ye endpoint ab authentication maangta hai.
 * Sirf wahi user apna status dekh sakta hai jiska verified
 * Telegram initData URL wale telegramId se match kare.
 * (Pehle bina auth ke koi bhi kisi ka bhi VIP status dekh sakta tha.)
 */
app.get('/api/telegram/user/:tgId', async (req, res) => {
  try {
    const verifiedOwner = getVerifiedTelegramOwner(req);

    if (
      !verifiedOwner ||
      verifiedOwner.telegramId !== String(req.params.tgId)
    ) {
      return res.status(401).json({
        found: false,
        error: 'Unauthorized',
      });
    }

    const user = await getTelegramUserById(req.params.tgId);

    const referralsForVip = Number(
      getCmsData().vip?.sharesForFreeVip ??
        APP_CONFIG.telegram.referralsForVip
    );

    if (!user) {
      return res.json({
        found: false,
        isVip: false,
        referralCount: 0,
        referralsForVip,
      });
    }

    return res.json({
      found: true,
      telegramId: user.telegramId,
      firstName: user.firstName,
      isVip: Boolean(user.isVip),
      vipSource: user.vipSource || '',
      referralCount: user.referralCount || 0,
      referralsForVip,
      luckyCode: user.luckyCode || '',
    });
  } catch (err) {
    console.error('[Telegram User Status Error]', err?.message || err);

    return res.status(500).json({
      found: false,
      error: 'Unable to fetch user status',
    });
  }
});

/**
 * Create Payment Order
 * Supported methods:
 * - manual_upi
 * - razorpay (Orders API auto flow)
 * - razorpay_link (legacy manual flow)
 * - basepay (only when live and amount >= ₹100)
 *
 * Telegram identity is derived only from verified initData.
 * Browser orders use a random guest access token.
 */
app.post('/api/payment/create-order', paymentCreateLimiter, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      return res.status(503).json({
        success: false,
        error: 'Payment service temporarily unavailable. Please try again later.',
      });
    }

    const {
      customerName = 'Guest User',
      customerPhone = '',
      customerEmail = '',
      plan = 'vip_gold_2027',
      paymentMethod = 'manual_upi',
    } = req.body || {};

    const allowedMethods = ['manual_upi', 'razorpay', 'razorpay_link', 'basepay'];

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid payment method',
      });
    }

    if (String(plan) !== ALLOWED_PLAN) {
      return res.status(400).json({
        success: false,
        error: 'Invalid plan',
      });
    }

    const cleanCustomerName = String(customerName || 'Guest User').slice(0, 60);
    const cleanCustomerPhone = String(customerPhone || '').trim().slice(0, 20);
    const cleanCustomerEmail = String(customerEmail || '').trim().slice(0, 80);

    if (
      cleanCustomerEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCustomerEmail)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid email address',
      });
    }

    if (cleanCustomerPhone) {
      const phoneDigits = cleanCustomerPhone.replace(/\D/g, '');

      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        return res.status(400).json({
          success: false,
          error: 'Invalid mobile number',
        });
      }
    }

    const cms = getCmsData();
    const amount = Number(cms.vip?.price ?? PAYMENT_CONFIG.vipPack.price);
    const currency = cms.vip?.currency || PAYMENT_CONFIG.vipPack.currency;
    const amountMinor = amountToMinorUnits(amount);

    if (!amountMinor) {
      return res.status(400).json({
        success: false,
        error: 'Invalid VIP pack amount',
      });
    }

    // Manual UPI / Razorpay / BasePay teeno India flows hain — INR hi valid hai.
    if (
      ['manual_upi', 'razorpay', 'basepay'].includes(paymentMethod) &&
      String(currency).toUpperCase() !== 'INR'
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid VIP pack currency',
      });
    }

    const telegramOwner = getVerifiedTelegramOwner(req);
    const telegramId = telegramOwner?.telegramId || '';

    let guestTokenData = null;

    if (!telegramId) {
      guestTokenData = createGuestOrderAccessToken();
    }

    const orderId =
      `W27_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const orderRecord = {
      orderId,
      telegramId,
      guestAccessTokenHash: guestTokenData?.tokenHash,
      guestAccessTokenExpiresAt: guestTokenData?.expiresAt,
      plan: ALLOWED_PLAN,
      amount,
      currency,
      customerName: cleanCustomerName,
      customerPhone: cleanCustomerPhone,
      customerEmail: cleanCustomerEmail,
      status: 'PENDING',
      mode: 'manual',
      paymentMethod,
      createdAt: new Date(),
      paidAt: null,
      paymentUrl: null,
      qrCode: null,
      // utr field yahan BILKUL nahi bhejna hai — undefined rahega.
      // Pehle utr: '' jata tha jo schema minlength + unique index se
      // orders ko fail kar sakta tha.
      utrStatus: 'NOT_SUBMITTED',
    };

    if (paymentMethod === 'manual_upi') {
      if (!isManualUpiEnabled() || !PAYMENT_CONFIG.manualUpi.upiId) {
        return res.status(400).json({
          success: false,
          error: 'Manual UPI payment is currently unavailable',
        });
      }

      orderRecord.qrCode = PAYMENT_CONFIG.manualUpi.qrUrl || '';

      await saveOrder(orderRecord);

      const upiIntentUrl = buildUpiIntentUrl({
        upiId: PAYMENT_CONFIG.manualUpi.upiId,
        payeeName: PAYMENT_CONFIG.manualUpi.name || 'Wish2027',
        amount,
        orderId,
      });

      return res.json({
        success: true,
        mode: 'manual',
        paymentMethod,
        orderId,
        amount,
        currency,
        upiId: PAYMENT_CONFIG.manualUpi.upiId,
        payeeName: PAYMENT_CONFIG.manualUpi.name || '',
        qrCode: PAYMENT_CONFIG.manualUpi.qrUrl || '',
        upiIntentUrl,
        guestAccessToken: guestTokenData?.token || undefined,
        message: 'Complete the UPI payment and submit your UTR for verification.',
      });
    }

    if (paymentMethod === 'razorpay') {
      if (!isRazorpayReady()) {
        return res.status(503).json({
          success: false,
          error: 'Razorpay payment is currently unavailable. Please use UPI.',
        });
      }

      let razorpayOrder;

      try {
        razorpayOrder = await createRazorpayOrder({
          orderId,
          amountMinor,
          currency,
          customerName: orderRecord.customerName,
          customerPhone: orderRecord.customerPhone,
          customerEmail: orderRecord.customerEmail,
        });
      } catch (razorpayErr) {
        console.error(
          '[Razorpay Create Order]',
          razorpayErr?.message || razorpayErr
        );

        return res.status(502).json({
          success: false,
          error: 'Razorpay order could not be created. Please try again.',
        });
      }

      if (
        !razorpayOrder?.id ||
        Number(razorpayOrder.amount) !== amountMinor ||
        String(razorpayOrder.currency || '').toUpperCase() !== 'INR'
      ) {
        console.error('[Razorpay Create Order] Amount/currency mismatch');

        return res.status(502).json({
          success: false,
          error: 'Razorpay order could not be verified. Please try again.',
        });
      }

      orderRecord.mode = 'live';
      orderRecord.razorpayOrderId = String(razorpayOrder.id);

      await saveOrder(orderRecord);

      return res.json({
        success: true,
        mode: 'live',
        paymentMethod: 'razorpay',
        orderId,
        amount,
        currency,
        razorpayOrderId: String(razorpayOrder.id),
        keyId: PAYMENT_CONFIG.razorpay.keyId,
        guestAccessToken: guestTokenData?.token || undefined,
      });
    }

    if (paymentMethod === 'razorpay_link') {
      if (
        !isRazorpayLinkEnabled() ||
        !PAYMENT_CONFIG.razorpayLink.paymentLink
      ) {
        return res.status(400).json({
          success: false,
          error: 'Razorpay Payment Link is currently unavailable',
        });
      }

      orderRecord.paymentUrl = PAYMENT_CONFIG.razorpayLink.paymentLink;

      await saveOrder(orderRecord);

      return res.json({
        success: true,
        mode: 'manual',
        paymentMethod,
        orderId,
        amount,
        currency,
        paymentUrl: PAYMENT_CONFIG.razorpayLink.paymentLink,
        guestAccessToken: guestTokenData?.token || undefined,
        message: 'Complete the payment and submit your transaction reference for verification.',
      });
    }

    // BasePay is intentionally blocked for the current ₹19 VIP price.
    if (paymentMethod === 'basepay' && amount < BASEPAY_MINIMUM_AMOUNT) {
      return res.status(400).json({
        success: false,
        error: `BasePay requires a minimum order amount of ₹${BASEPAY_MINIMUM_AMOUNT}. Please select UPI or Razorpay.`,
      });
    }

    if (!isBasePayAvailable(amount)) {
      return res.status(503).json({
        success: false,
        error: 'BasePay live payment is not configured or currently unavailable.',
      });
    }

    const { payload } = buildCreateOrderPayload({
      orderId,
      amount,
      currency,
      customerName: orderRecord.customerName,
      customerPhone: orderRecord.customerPhone,
      customerEmail: orderRecord.customerEmail,
    });

    let gatewayResponse;
    let rawText;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        gatewayResponse = await fetch(PAYMENT_CONFIG.apiBaseUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams(payload).toString(),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      rawText = await gatewayResponse.text();
    } catch (gatewayErr) {
      console.error(
        '[BasePay Create Order] Network/timeout error:',
        gatewayErr?.name === 'AbortError' ? 'timeout' : gatewayErr?.message
      );

      return res.status(502).json({
        success: false,
        error: 'BasePay did not respond in time. Please try again.',
      });
    }

    let parsed;

    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!gatewayResponse.ok || !parsed) {
      console.error('[BasePay Create Order] Invalid response');
      return res.status(502).json({
        success: false,
        error: 'BasePay did not return a valid response',
      });
    }

    const verified = verifyBasePayCreateOrderResponse(parsed, {
      orderId,
      amount,
      merchantId: PAYMENT_CONFIG.merchantId,
    });

    if (!verified) {
      console.error('[BasePay Create Order] Gateway response verification failed');
      return res.status(502).json({
        success: false,
        error: 'BasePay payment response could not be verified',
      });
    }

    const payInfo =
      parsed.payInfo ||
      parsed.data?.payInfo ||
      '';

    if (!payInfo) {
      return res.status(502).json({
        success: false,
        error: 'BasePay did not return payment information',
      });
    }

    orderRecord.mode = 'live';
    orderRecord.paymentUrl = payInfo;
    orderRecord.gatewayOrderNo = parsed.orderNo
      ? String(parsed.orderNo)
      : undefined;

    await saveOrder(orderRecord);

    return res.json({
      success: true,
      mode: 'live',
      paymentMethod: 'basepay',
      orderId,
      amount,
      currency,
      paymentUrl: payInfo,
      guestAccessToken: guestTokenData?.token || undefined,
    });
  } catch (err) {
    console.error('[Create Order Error]', err?.message || err);

    return res.status(500).json({
      success: false,
      error: 'Unable to create payment order. Please try again.',
    });
  }
});

/**
 * Submit UTR / transaction reference.
 * This does not unlock VIP. Admin approval is required.
 */
app.post('/api/payment/submit-utr', submitUtrLimiter, async (req, res) => {
  try {
    const { orderId, utr } = req.body || {};

    if (!orderId || !utr) {
      return res.status(400).json({
        success: false,
        error: 'Order ID and UTR are required',
      });
    }

    const telegramOwner = getVerifiedTelegramOwner(req);

    const updatedOrder = await submitOrderUtr({
      orderId: String(orderId),
      telegramId: telegramOwner?.telegramId || '',
      guestAccessToken: getGuestToken(req),
      utr: String(utr).trim().toUpperCase(),
    });

    if (!updatedOrder) {
      return res.status(400).json({
        success: false,
        error: 'UTR could not be submitted. Check order ownership and payment status.',
      });
    }

    return res.json({
      success: true,
      orderId: updatedOrder.orderId,
      status: updatedOrder.status,
      utrStatus: updatedOrder.utrStatus,
      message: 'Payment reference submitted. VIP will unlock after admin verification.',
    });
  } catch (err) {
    console.error('[UTR Submission Error]', err?.message || err);

    return res.status(400).json({
      success: false,
      error: err.message || 'Unable to submit UTR',
    });
  }
});

/**
 * Demo confirmation is permanently disabled.
 * No client-side demo action may unlock VIP.
 */
app.post('/api/payment/demo-confirm', (_req, res) => {
  return res.status(410).json({
    success: false,
    error: 'Demo payment confirmation is permanently disabled.',
  });
});

/**
 * Razorpay Checkout verify endpoint.
 *
 * Frontend Checkout success ke baad yahan call karta hai.
 * Payment tabhi PAID hoga jab:
 * 1) Order ownership verified ho (guest token ya Telegram initData)
 * 2) HMAC signature (order_id|payment_id) match ho
 * 3) Razorpay API se fetch ki gayi payment ka order_id, amount,
 *    currency aur status sab match kare
 * Redirect ya frontend ke bolne par kabhi PAID nahi hota.
 */
app.post('/api/payment/razorpay/verify', paymentVerifyLimiter, async (req, res) => {
  try {
    if (!isRazorpayReady()) {
      return res.status(503).json({
        success: false,
        error: 'Razorpay payment is currently unavailable.',
      });
    }

    const {
      orderId,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    } = req.body || {};

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        success: false,
        error: 'Payment verification details are incomplete.',
      });
    }

    const order = await getVerifiedOrderOwner(req, String(orderId));

    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found or access denied',
      });
    }

    if (
      order.paymentMethod !== 'razorpay' ||
      order.mode !== 'live' ||
      String(order.razorpayOrderId || '') !== String(razorpayOrderId)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Payment does not match this order.',
      });
    }

    const signatureValid = verifyRazorpaySignature({
      razorpayOrderId: String(razorpayOrderId),
      paymentId: String(razorpayPaymentId),
      signature: String(razorpaySignature),
    });

    if (!signatureValid) {
      console.warn('[Razorpay Verify] Invalid signature:', order.orderId);

      return res.status(400).json({
        success: false,
        error: 'Payment signature could not be verified.',
      });
    }

    let payment;

    try {
      payment = await fetchRazorpayPayment(String(razorpayPaymentId));
    } catch (fetchErr) {
      console.error(
        '[Razorpay Verify] Payment fetch failed:',
        fetchErr?.message || fetchErr
      );

      return res.status(502).json({
        success: false,
        error: 'Payment verification is pending. Please try again in a moment.',
      });
    }

    const expectedAmount = amountToMinorUnits(order.amount);

    if (
      expectedAmount === null ||
      String(payment?.order_id || '') !== String(razorpayOrderId) ||
      Number(payment?.amount) !== expectedAmount ||
      String(payment?.currency || '').toUpperCase() !==
        String(order.currency || 'INR').toUpperCase()
    ) {
      console.warn('[Razorpay Verify] Payment mismatch:', order.orderId);

      return res.status(400).json({
        success: false,
        error: 'Payment does not match this order.',
      });
    }

    const paymentStatus = String(payment?.status || '').toLowerCase();

    if (paymentStatus === 'authorized') {
      // Paisa authorize hua hai, capture webhook se hoga. Abhi VIP nahi.
      return res.json({
        success: true,
        orderId: order.orderId,
        status: 'PENDING',
        vipUnlocked: false,
        message: 'Payment authorized hai. Capture hote hi VIP unlock hoga — thodi der me status check karein.',
      });
    }

    if (paymentStatus !== 'captured') {
      return res.status(400).json({
        success: false,
        error: 'Payment is not completed yet.',
      });
    }

    const paidOrder = await markRazorpayOrderPaid(
      order.orderId,
      String(razorpayPaymentId)
    );

    if (!paidOrder) {
      return res.status(404).json({
        success: false,
        error: 'Order not found',
      });
    }

    sendVipNotification(
      paidOrder.telegramId,
      paidOrder.orderId,
      'Payment Received! VIP Gold 2027 Pack Unlocked!'
    );

    return res.json({
      success: true,
      orderId: paidOrder.orderId,
      status: paidOrder.status,
      vipUnlocked: paidOrder.status === 'PAID',
    });
  } catch (err) {
    console.error('[Razorpay Verify Error]', err?.message || err);

    return res.status(500).json({
      success: false,
      error: 'Unable to verify payment right now. Please retry.',
    });
  }
});

/**
 * Strict BasePay webhook.
 * Manual UPI and Razorpay orders can never be marked paid here.
 */
app.post('/api/payment/webhook', async (req, res) => {
  try {
    const payload = req.body || {};

    if (
      PAYMENT_CONFIG.gatewayName !== 'basepay' ||
      !isLiveGatewayReady() ||
      !verifyWebhookSignature(payload)
    ) {
      console.warn('[BasePay Webhook] Invalid configuration or signature');
      return res.status(400).send('INVALID_SIGNATURE');
    }

    if (
      payload.signType &&
      String(payload.signType).toUpperCase() !== 'MD5'
    ) {
      return res.status(400).send('INVALID_SIGNATURE');
    }

    const merchantId = String(payload.mchId || '');
    const orderId = String(payload.mchOrderNo || '');
    const tradeResult = String(payload.tradeResult || '');

    if (
      !merchantId ||
      merchantId !== String(PAYMENT_CONFIG.merchantId) ||
      !orderId ||
      tradeResult !== '1'
    ) {
      return res.status(400).send('INVALID_PAYMENT');
    }

    const order = await getOrder(orderId);

    if (
      !order ||
      order.paymentMethod !== 'basepay' ||
      order.mode !== 'live' ||
      String(order.currency || 'INR').toUpperCase() !== 'INR'
    ) {
      return res.status(404).send('ORDER_NOT_FOUND');
    }

    const expectedAmount = amountToMinorUnits(order.amount);
    const originalAmount = amountToMinorUnits(payload.oriAmount);
    const actualAmount = amountToMinorUnits(payload.amount);

    if (
      expectedAmount === null ||
      originalAmount !== expectedAmount ||
      actualAmount !== expectedAmount
    ) {
      console.warn('[BasePay Webhook] Amount mismatch:', orderId);
      return res.status(400).send('AMOUNT_MISMATCH');
    }

    const paidOrder = await markOrderPaid(orderId);

    if (!paidOrder) {
      return res.status(400).send('ORDER_NOT_UPDATED');
    }

    // Platform order number reconciliation ke liye (best-effort).
    if (payload.orderNo) {
      try {
        await attachGatewayOrderNo(orderId, String(payload.orderNo));
      } catch {
        // Ignore — payment confirm ho chuka hai, ye sirf extra info hai.
      }
    }

    sendVipNotification(
      paidOrder.telegramId,
      orderId,
      'Payment Received! VIP Gold 2027 Pack Unlocked!'
    );

    // BasePay expects the literal string "success".
    return res.status(200).send('success');
  } catch (err) {
    console.error('[BasePay Webhook Error]', err?.message || err);
    return res.status(500).send('ERROR');
  }
});

/**
 * Razorpay webhook.
 *
 * Signature: HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)
 * Header: x-razorpay-signature
 *
 * payment.captured / order.paid par hi order PAID hota hai.
 * Verify endpoint aur webhook dono aa sakte hain — dono idempotent hain.
 */
app.post('/api/payment/razorpay/webhook', async (req, res) => {
  try {
    if (!isRazorpayReady() || !PAYMENT_CONFIG.razorpay.webhookSecret) {
      console.warn('[Razorpay Webhook] Razorpay/webhook secret not configured');
      return res.status(503).json({ success: false, error: 'Webhook not configured' });
    }

    const signature = req.get('x-razorpay-signature') || '';

    if (!verifyRazorpayWebhookSignature(req.rawBody, signature)) {
      console.warn('[Razorpay Webhook] Invalid signature');
      return res.status(400).json({ success: false, error: 'Invalid signature' });
    }

    const payload = req.body || {};
    const event = String(payload.event || '');

    if (event !== 'payment.captured' && event !== 'order.paid') {
      return res.status(200).json({ received: true, ignored: true });
    }

    const paymentEntity = payload.payload?.payment?.entity;

    if (!paymentEntity?.id || !paymentEntity?.order_id) {
      // payment.captured event dobara aayega / verify endpoint handle karega.
      return res.status(200).json({ received: true, ignored: true });
    }

    const order = await getOrderByRazorpayOrderId(
      String(paymentEntity.order_id)
    );

    if (!order) {
      return res.status(404).json({ success: false, error: 'ORDER_NOT_FOUND' });
    }

    if (order.paymentMethod !== 'razorpay' || order.mode !== 'live') {
      return res.status(400).json({ success: false, error: 'INVALID_PAYMENT' });
    }

    const expectedAmount = amountToMinorUnits(order.amount);

    if (
      expectedAmount === null ||
      Number(paymentEntity.amount) !== expectedAmount ||
      String(paymentEntity.currency || '').toUpperCase() !==
        String(order.currency || 'INR').toUpperCase() ||
      String(paymentEntity.status || '').toLowerCase() !== 'captured'
    ) {
      console.warn('[Razorpay Webhook] Payment mismatch:', order.orderId);
      return res.status(400).json({ success: false, error: 'AMOUNT_MISMATCH' });
    }

    const paidOrder = await markRazorpayOrderPaid(
      order.orderId,
      String(paymentEntity.id)
    );

    if (!paidOrder) {
      return res.status(404).json({ success: false, error: 'ORDER_NOT_FOUND' });
    }

    sendVipNotification(
      paidOrder.telegramId,
      paidOrder.orderId,
      'Payment Received! VIP Gold 2027 Pack Unlocked!'
    );

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('[Razorpay Webhook Error]', err?.message || err);
    return res.status(500).json({ success: false, error: 'ERROR' });
  }
});

/**
 * Owner-authenticated order status.
 * No generic gateway query is used because BasePay query API was not documented.
 */
app.get('/api/payment/status/:orderId', async (req, res) => {
  try {
    const order = await getVerifiedOrderOwner(req, req.params.orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found or access denied',
      });
    }

    return res.json({
      success: true,
      orderId: order.orderId,
      status: order.status,
      paymentMethod: order.paymentMethod,
      mode: order.mode,
      amount: order.amount,
      currency: order.currency,
      paidAt: order.paidAt,
      utr: order.utr || '',
      utrStatus: order.utrStatus || 'NOT_SUBMITTED',
      rejectionReason:
        order.status === 'REJECTED' ? order.rejectionReason || null : null,
      razorpayOrderId: order.razorpayOrderId || null,
      vipUnlocked: order.status === 'PAID',
    });
  } catch (err) {
    console.error('[Payment Status Error]', err?.message || err);

    return res.status(500).json({
      success: false,
      error: 'Unable to fetch payment status',
    });
  }
});

// ============================================================================
// ADMIN ROUTES
// ============================================================================

app.use('/api/admin', adminLimiter);

app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const [stats, recentOrdersRaw, pendingOrdersRaw] = await Promise.all([
      getPlatformStats(),
      getRecentOrders(20).catch(() => []),
      getPendingPaymentOrders(100).catch(() => []),
    ]);

    const recentClaims = getRecentPrizeClaims(20);

    res.json({
      success: true,

      system: {
        database: isDatabaseConnected()
          ? 'MongoDB Atlas Connected'
          : 'Local Memory Mode',
        telegramBot: getBotInstance()
          ? 'Running Live'
          : 'Pending Bot Token',
        paymentMode: isLiveGatewayReady() ? 'LIVE' : 'MANUAL / DEMO',
        gatewayName: PAYMENT_CONFIG.gatewayName,
        signType: `${PAYMENT_CONFIG.signType} (${PAYMENT_CONFIG.signCase})`,
        requestFormat: PAYMENT_CONFIG.requestFormat.toUpperCase(),
        apiBaseUrl: PAYMENT_CONFIG.apiBaseUrl,
        notifyUrl: PAYMENT_CONFIG.notifyUrl,
        basepayMinimumAmount: BASEPAY_MINIMUM_AMOUNT,
        razorpay: isRazorpayReady() ? 'READY (Orders API)' : 'NOT_CONFIGURED',
        paymentMethodsReady: Object.values(getPaymentMethodReadiness())
          .filter((m) => m.ready).length,
      },

      stats,
      recentOrders: stripOrderList(recentOrdersRaw),
      pendingOrders: stripOrderList(pendingOrdersRaw),
      recentClaims,
    });
  } catch (err) {
    console.error('[Admin Overview Error]', err?.message || err);

    return res.status(500).json({
      success: false,
      error: 'Unable to load admin overview',
    });
  }
});

app.get('/api/admin/cms', requireAdmin, (_req, res) => {
  res.json({
    success: true,
    cms: getCmsData(),
  });
});

app.put('/api/admin/cms', requireAdmin, (req, res) => {
  try {
    const updated = saveCmsData(req.body || {});

    res.json({
      success: true,
      cms: updated,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err.message,
    });
  }
});

/**
 * ============================================================================
 * ADMIN SETTINGS (SaaS-style) — /admin → Settings tab
 * ============================================================================
 * GET  /api/admin/settings → saari .env values (secrets sirf masked),
 *                            payment readiness + warnings ke saath.
 * PUT  /api/admin/settings → { values: { KEY: value | null } }
 *                            null = panel override clear (server .env fallback)
 *                            blank secret = unchanged
 *                            Zyadatar changes LIVE apply, restart-required
 *                            keys store me save hokar restart par lagte hain.
 * POST /api/admin/settings/test-telegram → saved bot token ka live test
 * ============================================================================
 */
// Irreversible: restricted to this application's own collections. The explicit
// phrase is checked on the server as well as in the browser.
app.post('/api/admin/database/clear', requireAdmin, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.body?.confirmation !== 'DELETE ALL APP DATA') {
    return res.status(400).json({ success: false, error: 'Type DELETE ALL APP DATA to confirm.' });
  }
  if (!isDatabaseConnected()) {
    return res.status(503).json({ success: false, error: 'MongoDB is not connected. No data was deleted.' });
  }
  try {
    const deleted = await clearApplicationDatabase(req.body.confirmation);
    return res.json({ success: true, deleted });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json({
      success: true,
      ...buildAdminSettingsPayload(),
    });
  } catch (err) {
    console.error('[Admin Settings GET Error]', err?.message || err);
    return res.status(500).json({
      success: false,
      error: 'Settings load nahi ho payi.',
    });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const summary = await setRuntimeValues(req.body?.values);

    return res.json({
      success: true,
      ...summary,
      ...buildAdminSettingsPayload(),
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message || 'Settings save nahi ho payi.',
    });
  }
});

app.post('/api/admin/settings/test-telegram', requireAdmin, async (_req, res) => {
  const token = APP_CONFIG.telegram.botToken;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: 'TELEGRAM_BOT_TOKEN set nahi hai. Pehle Settings me token save karein.',
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/getMe`,
      { signal: controller.signal }
    );
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.ok) {
      return res.status(400).json({
        success: false,
        error: `Telegram ne token reject kiya (HTTP ${response.status}). Token dobara check karein.`,
      });
    }

    return res.json({
      success: true,
      bot: {
        id: data.result?.id,
        username: data.result?.username,
        firstName: data.result?.first_name,
      },
      message: `✅ Token sahi hai — Bot @${data.result?.username} live test pass!`,
    });
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return res.status(502).json({
      success: false,
      error: isTimeout
        ? 'Telegram se connect time out ho gaya. Dobara try karein.'
        : 'Telegram se connect nahi ho paya. Internet/server check karein.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

/**
 * Admin custom audio upload
 */
app.post('/api/admin/upload-audio', requireAdmin, (req, res) => {
  try {
    const { dataUrl, fileName = 'custom-audio.mp3' } = req.body || {};

    if (
      !dataUrl ||
      typeof dataUrl !== 'string' ||
      !dataUrl.includes('base64,')
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid audio file data',
      });
    }

    const extMatch = fileName.toLowerCase().match(/\.(mp3|wav|ogg|m4a)$/);
    const ext = extMatch ? extMatch[1] : 'mp3';
    const base64Part = dataUrl.split('base64,')[1];
    const buffer = Buffer.from(base64Part, 'base64');

    const publicAssetsDir = path.resolve(__dirname, '../public/assets');

    fs.mkdirSync(publicAssetsDir, { recursive: true });

    const outName = `custom-audio.${ext}`;

    fs.writeFileSync(path.join(publicAssetsDir, outName), buffer);

    const distAssetsDir = path.resolve(__dirname, '../dist/assets');

    if (fs.existsSync(path.resolve(__dirname, '../dist'))) {
      fs.mkdirSync(distAssetsDir, { recursive: true });
      fs.writeFileSync(path.join(distAssetsDir, outName), buffer);
    }

    const publicUrl = `/assets/${outName}?v=${Date.now()}`;

    const updated = saveCmsData({
      audio: {
        enabled: true,
        url: publicUrl,
      },
    });

    return res.json({
      success: true,
      audioUrl: publicUrl,
      cms: updated,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

/**
 * Admin payment signature diagnostic
 */
app.post('/api/admin/payment/test-signature', requireAdmin, (req, res) => {
  try {
    const sampleOrderId = `W27_TEST_${Date.now()}`;

    const { payload, debug } = buildCreateOrderPayload({
      orderId: sampleOrderId,
      amount: PAYMENT_CONFIG.vipPack.price,
      currency: PAYMENT_CONFIG.vipPack.currency,
      customerName: req.body?.customerName || 'Test Customer',
      customerPhone: req.body?.customerPhone || '9999999999',
    });

    return res.json({
      success: true,
      gatewayUrl: PAYMENT_CONFIG.apiBaseUrl,
      requestFormat: PAYMENT_CONFIG.requestFormat,
      liveReady: isLiveGatewayReady(),
      debug,
      samplePayload: payload,
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }
});

/**
 * Admin approves only submitted Manual UPI / Razorpay UTR orders.
 * Store layer enforces method, pending status and submitted UTR.
 */
app.post('/api/admin/orders/:orderId/approve', requireAdmin, async (req, res) => {
  try {
    const reviewedBy = String(
      req.body?.reviewedBy || 'admin'
    ).slice(0, 100);

    const paidOrder = await approveOrderPayment(
      req.params.orderId,
      reviewedBy
    );

    if (!paidOrder) {
      return res.status(400).json({
        success: false,
        error: 'Order cannot be approved. Verify its payment method and submitted UTR.',
      });
    }

    sendVipNotification(
      paidOrder.telegramId,
      paidOrder.orderId,
      'VIP Gold 2027 Pack Approved!'
    );

    return res.json({
      success: true,
      order: stripOrderSecrets(paidOrder),
    });
  } catch (err) {
    console.error('[Admin Approve Order Error]', err?.message || err);

    return res.status(400).json({
      success: false,
      error: err.message || 'Unable to approve payment',
    });
  }
});

/**
 * Admin rejects submitted UTR.
 * Rejected orders never unlock VIP.
 */
app.post('/api/admin/orders/:orderId/reject', requireAdmin, async (req, res) => {
  try {
    const reviewedBy = String(
      req.body?.reviewedBy || 'admin'
    ).slice(0, 100);

    const rejectionReason = String(
      req.body?.reason || ''
    ).trim();

    if (rejectionReason.length < 3 || rejectionReason.length > 500) {
      return res.status(400).json({
        success: false,
        error: 'Rejection reason must be between 3 and 500 characters',
      });
    }

    const rejectedOrder = await rejectOrderPayment(
      req.params.orderId,
      reviewedBy,
      rejectionReason
    );

    if (!rejectedOrder) {
      return res.status(400).json({
        success: false,
        error: 'Order cannot be rejected. Verify its payment method and submitted UTR.',
      });
    }

    return res.json({
      success: true,
      order: stripOrderSecrets(rejectedOrder),
    });
  } catch (err) {
    console.error('[Admin Reject Order Error]', err?.message || err);

    return res.status(400).json({
      success: false,
      error: err.message || 'Unable to reject payment',
    });
  }
});

// Serve built frontend in production
const distDir = path.resolve(__dirname, '../dist');

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));

  app.get('*', (req, res) => {
    // Unknown API routes ko SPA HTML nahi, proper 404 JSON milega.
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({
        success: false,
        error: 'API endpoint not found',
      });
    }

    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

connectDatabase().then(async () => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Wish2027 Full-Stack Server running on http://0.0.0.0:${PORT}`);
    console.log(`🗄️  Database: ${isDatabaseConnected() ? 'MongoDB Atlas' : 'Local Memory Mode'}`);
    console.log(`💳 Payment Mode: ${isLiveGatewayReady() ? 'LIVE (' + PAYMENT_CONFIG.gatewayName + ')' : 'MANUAL / DEMO'}`);
    console.log(`💰 BasePay minimum enforced: ₹${BASEPAY_MINIMUM_AMOUNT}`);
    console.log(`💳 Razorpay Orders API: ${isRazorpayReady() ? 'READY' : 'not configured'}`);
  });

  await startTelegramBot();
});
