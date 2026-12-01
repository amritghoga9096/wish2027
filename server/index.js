import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  PAYMENT_CONFIG,
  buildCreateOrderPayload,
  verifyWebhookSignature,
  isLiveGatewayReady,
  queryGatewayOrderStatus,
} from './paymentConfig.js';
import { APP_CONFIG } from './config.js';
import { connectDatabase, isDatabaseConnected } from './db.js';
import {
  getTelegramUserById,
  saveOrder,
  getOrder,
  markOrderPaid,
  getRecentOrders,
  getPlatformStats,
  recordMetricEvent,
  savePrizeClaim,
  getRecentPrizeClaims,
} from './store.js';
import { getAffiliateDeals } from './dealsConfig.js';
import { getCmsData, saveCmsData, pickWeightedSpinReward } from './cmsStore.js';
import { startTelegramBot, getBotInstance } from './bot/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = APP_CONFIG.port;

app.use(cors());
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

/**
 * Strips private owner fields (like winChance probabilities) before sending CMS to public users
 */
function sanitizeCmsForPublic(cms) {
  return {
    ...cms,
    spinRewards: (cms.spinRewards || []).map(({ winChance: _hidden, ...publicFields }) => publicFields),
  };
}

function requireAdmin(req, res, next) {
  const provided = req.headers['x-admin-key'] || req.query.key || '';
  if (!APP_CONFIG.adminSecretKey || provided !== APP_CONFIG.adminSecretKey) {
    return res.status(401).json({ success: false, error: 'Invalid ADMIN_SECRET_KEY' });
  }
  return next();
}

/**
 * Health check — Shows Phase 1–4 readiness
 */
app.get('/api/health', async (_req, res) => {
  const stats = await getPlatformStats();
  res.json({
    ok: true,
    service: 'Wish2027 Full-Stack API + Telegram Bot Server',
    database: isDatabaseConnected() ? 'mongodb_connected' : 'local_memory_fallback',
    telegramBot: getBotInstance()
      ? 'running'
      : APP_CONFIG.telegram.isConfigured
        ? 'configured'
        : 'not_configured_yet',
    paymentMode: isLiveGatewayReady() ? 'live' : 'demo',
    stats,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Public safe config (NEVER exposes merchant secrets or bot token!)
 */
function handlePublicConfig(_req, res) {
  const cms = getCmsData();
  const channelUsername = APP_CONFIG.telegram.channelUsername || '';
  const channelUrl = channelUsername
    ? `https://t.me/${channelUsername.replace(/^@/, '')}`
    : '';

  res.json({
    success: true,
    gatewayName: PAYMENT_CONFIG.gatewayName,
    mode: isLiveGatewayReady() ? 'live' : 'demo',
    channelCode: PAYMENT_CONFIG.channelCode,
    vipPack: {
      price: Number(cms.vip?.price ?? PAYMENT_CONFIG.vipPack.price),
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
      referralsForVip: Number(cms.vip?.sharesForFreeVip ?? APP_CONFIG.telegram.referralsForVip),
    },
    monetization: {
      adsgramBlockId: cms.adNetworks?.adsgramBlockId || APP_CONFIG.monetization.adsgramBlockId,
      monetagTmaZone: cms.adNetworks?.monetagTmaZone || APP_CONFIG.monetization.monetagTmaZone,
      smartlinkUrl: cms.adNetworks?.smartlinkUrl || '',
    },
    cms: sanitizeCmsForPublic(cms),
  });
}

app.get('/api/config/public', handlePublicConfig);
app.get('/api/config', handlePublicConfig);

/**
 * Public CMS endpoint (Never exposes winChance or secrets!)
 */
app.get('/api/cms/public', (_req, res) => {
  res.json({ success: true, cms: sanitizeCmsForPublic(getCmsData()) });
});

/**
 * Server-Side Weighted Spin Engine (Tamper-Proof! 0% chance prizes NEVER win!)
 */
app.post('/api/spin/play', (req, res) => {
  try {
    const { playerName = 'Guest', telegramId = '' } = req.body || {};
    const { index, reward } = pickWeightedSpinReward();
    recordMetricEvent('lucky_spin');

    let claimCode = null;
    let telegramClaimUrl = null;

    if (reward?.isRealPrize) {
      claimCode = `CLAIM-2027-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      savePrizeClaim({
        claimCode,
        prizeId: reward.id,
        prizeLabel: reward.label,
        playerName: String(playerName).slice(0, 50),
        telegramId: String(telegramId || ''),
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

    const { winChance: _hidden, ...publicReward } = reward || {};

    return res.json({
      success: true,
      pickedIndex: index,
      reward: publicReward,
      claimCode,
      telegramClaimUrl,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Centralized Affiliate Deals (uses AMAZON_AFFILIATE_TAG from .env!)
 */
app.get('/api/deals', (_req, res) => {
  res.json({ success: true, deals: getAffiliateDeals() });
});

/**
 * Track Monetization Events (Rewarded Ad completions & Affiliate Deal clicks)
 */
app.post('/api/metrics/event', (req, res) => {
  const { type } = req.body || {};
  const metrics = recordMetricEvent(type);
  res.json({ success: true, metrics });
});

/**
 * Sync Telegram User VIP & Referral Status to 3D Mini App
 */
app.get('/api/telegram/user/:tgId', async (req, res) => {
  try {
    const user = await getTelegramUserById(req.params.tgId);
    if (!user) {
      return res.json({
        found: false,
        isVip: false,
        referralCount: 0,
        referralsForVip: APP_CONFIG.telegram.referralsForVip,
      });
    }
    return res.json({
      found: true,
      telegramId: user.telegramId,
      firstName: user.firstName,
      isVip: Boolean(user.isVip),
      vipSource: user.vipSource || '',
      referralCount: user.referralCount || 0,
      referralsForVip: APP_CONFIG.telegram.referralsForVip,
      luckyCode: user.luckyCode || '',
    });
  } catch (err) {
    return res.status(500).json({ found: false, error: err.message });
  }
});

/**
 * Create Payment Order (Web + Telegram Mini App Unified)
 */
app.post('/api/payment/create-order', async (req, res) => {
  try {
    const {
      customerName = 'Guest User',
      customerPhone = '',
      customerEmail = '',
      telegramId = '',
      plan = 'vip_gold_2027',
    } = req.body || {};

    const cms = getCmsData();
    const orderId = `W27_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const amount = Number(cms.vip?.price ?? PAYMENT_CONFIG.vipPack.price);
    const currency = cms.vip?.currency || PAYMENT_CONFIG.vipPack.currency;

    const orderRecord = {
      orderId,
      telegramId: String(telegramId || ''),
      plan,
      amount,
      currency,
      customerName: String(customerName).slice(0, 60),
      customerPhone: String(customerPhone).slice(0, 20),
      customerEmail: String(customerEmail).slice(0, 80),
      status: 'PENDING',
      mode: isLiveGatewayReady() ? 'live' : 'demo',
      createdAt: new Date().toISOString(),
      paidAt: null,
      paymentUrl: null,
      qrCode: null,
    };

    if (!isLiveGatewayReady()) {
      await saveOrder(orderRecord);
      return res.json({
        success: true,
        mode: 'demo',
        orderId,
        amount,
        currency,
        message: 'Demo order created. Add live credentials in .env & set PAYMENT_MODE=live for real payments.',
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

    const headers =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? { 'Content-Type': 'application/x-www-form-urlencoded' }
        : { 'Content-Type': 'application/json' };

    const body =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? new URLSearchParams(payload).toString()
        : JSON.stringify(payload);

    const gatewayResp = await fetch(PAYMENT_CONFIG.apiBaseUrl, {
      method: 'POST',
      headers,
      body,
    });

    const rawText = await gatewayResp.text();
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { raw: rawText };
    }

    const dataNode = parsed?.data || parsed?.result || parsed || {};
    const paymentUrl =
      dataNode.payUrl ||
      dataNode.pay_url ||
      dataNode.paymentUrl ||
      dataNode.payment_url ||
      dataNode.checkout_url ||
      dataNode.url ||
      null;
    const qrCode = dataNode.qrCode || dataNode.qr_code || dataNode.qrcode || null;

    if (!gatewayResp.ok || (!paymentUrl && !qrCode)) {
      return res.status(502).json({
        success: false,
        mode: 'live',
        orderId,
        error: 'Payment gateway did not return a payment URL. Check .env credentials and FIELD_MAP.',
        gatewayResponse: parsed,
      });
    }

    orderRecord.paymentUrl = paymentUrl;
    orderRecord.qrCode = qrCode;
    await saveOrder(orderRecord);

    return res.json({
      success: true,
      mode: 'live',
      orderId,
      amount,
      currency,
      paymentUrl,
      qrCode,
    });
  } catch (err) {
    console.error('[Create Order Error]', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Unable to create payment order',
    });
  }
});

/**
 * Demo Confirm Route (Only active when PAYMENT_MODE=demo)
 */
app.post('/api/payment/demo-confirm', async (req, res) => {
  if (isLiveGatewayReady()) {
    return res.status(403).json({ success: false, error: 'Demo confirmation disabled in live mode' });
  }
  const { orderId } = req.body || {};
  const paidOrder = await markOrderPaid(orderId);
  if (!paidOrder) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }

  const bot = getBotInstance();
  if (bot && paidOrder.telegramId) {
    bot.api
      .sendMessage(
        Number(paidOrder.telegramId),
        `👑 *VIP Gold 2027 Pack Activated!*\nOrder: \`${orderId}\`\nEnjoy Watermark-Free HD Posters, Photo Frame & Ad-Free experience!`,
        { parse_mode: 'Markdown' }
      )
      .catch(() => {});
  }

  return res.json({
    success: true,
    orderId,
    status: 'PAID',
    vipToken: `VIP2027_${orderId}`,
  });
});

/**
 * Payment Gateway Webhook / Notify Callback
 */
app.post('/api/payment/webhook', async (req, res) => {
  try {
    const payload = req.body || {};
    if (isLiveGatewayReady() && !verifyWebhookSignature(payload)) {
      console.warn('[Webhook] Invalid signature received');
      return res.status(400).send('INVALID_SIGNATURE');
    }

    const fm = PAYMENT_CONFIG.FIELD_MAP;
    const orderId =
      payload[fm.orderId] ||
      payload.mch_order_no ||
      payload.out_trade_no ||
      payload.orderId ||
      payload.order_no;

    const rawStatus = String(
      payload.trade_status || payload.status || payload.pay_status || ''
    ).toUpperCase();

    const isSuccess = ['SUCCESS', 'PAID', '1', '2', 'COMPLETED', 'TRADE_SUCCESS'].includes(rawStatus);

    if (orderId && isSuccess) {
      const paidOrder = await markOrderPaid(orderId);
      const bot = getBotInstance();
      if (bot && paidOrder?.telegramId) {
        bot.api
          .sendMessage(
            Number(paidOrder.telegramId),
            `👑 *Payment Received! VIP Gold 2027 Pack Unlocked!*\nOrder ID: \`${orderId}\``,
            { parse_mode: 'Markdown' }
          )
          .catch(() => {});
      }
    }

    return res.status(200).send('SUCCESS');
  } catch (err) {
    console.error('[Webhook Error]', err);
    return res.status(500).send('ERROR');
  }
});

/**
 * Check Order Status (With automatic Live Gateway Query fallback if webhook is delayed!)
 */
app.get('/api/payment/status/:orderId', async (req, res) => {
  let order = await getOrder(req.params.orderId);
  if (!order) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }

  if (order.status !== 'PAID' && isLiveGatewayReady()) {
    const queried = await queryGatewayOrderStatus(order.orderId);
    if (queried?.isPaid) {
      order = await markOrderPaid(order.orderId);
    }
  }

  return res.json({
    success: true,
    orderId: order.orderId,
    status: order.status,
    amount: order.amount,
    currency: order.currency,
    paidAt: order.paidAt,
    vipUnlocked: order.status === 'PAID',
  });
});

// ============================================================================
// OWNER ADMIN & PAYMENT GATEWAY DIAGNOSTIC ROUTES (Protected by ADMIN_SECRET_KEY)
// ============================================================================
app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  const [stats, recentOrders] = await Promise.all([getPlatformStats(), getRecentOrders(20)]);
  const recentClaims = getRecentPrizeClaims(20);
  res.json({
    success: true,
    system: {
      database: isDatabaseConnected() ? 'MongoDB Atlas Connected' : 'Local Memory Mode',
      telegramBot: getBotInstance() ? 'Running Live' : 'Pending Bot Token',
      paymentMode: isLiveGatewayReady() ? 'LIVE' : 'DEMO SANDBOX',
      gatewayName: PAYMENT_CONFIG.gatewayName,
      signType: `${PAYMENT_CONFIG.signType} (${PAYMENT_CONFIG.signCase})`,
      requestFormat: PAYMENT_CONFIG.requestFormat.toUpperCase(),
      apiBaseUrl: PAYMENT_CONFIG.apiBaseUrl,
      notifyUrl: PAYMENT_CONFIG.notifyUrl,
    },
    stats,
    recentOrders,
    recentClaims,
  });
});

app.get('/api/admin/cms', requireAdmin, (_req, res) => {
  res.json({ success: true, cms: getCmsData() });
});

app.put('/api/admin/cms', requireAdmin, (req, res) => {
  try {
    const updated = saveCmsData(req.body || {});
    res.json({ success: true, cms: updated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * Admin Custom Audio Upload (MP3 / WAV / OGG base64 -> saved immediately to public/assets + dist/assets)
 */
app.post('/api/admin/upload-audio', requireAdmin, (req, res) => {
  try {
    const { dataUrl, fileName = 'custom-audio.mp3' } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.includes('base64,')) {
      return res.status(400).json({ success: false, error: 'Invalid audio file data' });
    }
    const extMatch = fileName.toLowerCase().match(/\.(mp3|wav|ogg|m4a)$/);
    const ext = extMatch ? extMatch[1] : 'mp3';
    const base64Part = dataUrl.split('base64,')[1];
    const buffer = Buffer.from(base64Part, 'base64');

    const publicAssetsDir = path.resolve(__dirname, '../public/assets');
    fs.mkdirSync(publicAssetsDir, { recursive: true });
    const outName = `custom-audio.${ext}`;
    fs.writeFileSync(path.join(publicAssetsDir, outName), buffer);

    // Also copy to dist/assets if production build exists so it plays immediately without rebuild!
    const distAssetsDir = path.resolve(__dirname, '../dist/assets');
    if (fs.existsSync(path.resolve(__dirname, '../dist'))) {
      fs.mkdirSync(distAssetsDir, { recursive: true });
      fs.writeFileSync(path.join(distAssetsDir, outName), buffer);
    }

    const publicUrl = `/assets/${outName}?v=${Date.now()}`;
    const updated = saveCmsData({ audio: { enabled: true, url: publicUrl } });
    return res.json({ success: true, audioUrl: publicUrl, cms: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/admin/payment/test-signature', requireAdmin, (req, res) => {
  const sampleOrderId = `W27_TEST_${Date.now()}`;
  const { payload, debug } = buildCreateOrderPayload({
    orderId: sampleOrderId,
    amount: PAYMENT_CONFIG.vipPack.price,
    currency: PAYMENT_CONFIG.vipPack.currency,
    customerName: req.body?.customerName || 'Test Customer',
    customerPhone: req.body?.customerPhone || '9999999999',
  });

  res.json({
    success: true,
    gatewayUrl: PAYMENT_CONFIG.apiBaseUrl,
    requestFormat: PAYMENT_CONFIG.requestFormat,
    liveReady: isLiveGatewayReady(),
    debug,
    samplePayload: payload,
  });
});

app.post('/api/admin/orders/:orderId/approve', requireAdmin, async (req, res) => {
  const paidOrder = await markOrderPaid(req.params.orderId);
  if (!paidOrder) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }
  const bot = getBotInstance();
  if (bot && paidOrder.telegramId) {
    bot.api
      .sendMessage(
        Number(paidOrder.telegramId),
        `👑 *VIP Gold 2027 Pack Approved!*\nOrder ID: \`${paidOrder.orderId}\``,
        { parse_mode: 'Markdown' }
      )
      .catch(() => {});
  }
  return res.json({ success: true, order: paidOrder });
});

// Serve built frontend in production
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

connectDatabase().then(async () => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Wish2027 Full-Stack Server running on http://0.0.0.0:${PORT}`);
    console.log(`🗄️  Database: ${isDatabaseConnected() ? 'MongoDB Atlas' : 'Local Memory Mode'}`);
    console.log(`💳 Payment Mode: ${isLiveGatewayReady() ? 'LIVE (' + PAYMENT_CONFIG.gatewayName + ')' : 'DEMO / SANDBOX'}`);
  });

  await startTelegramBot();
});
