import { isDatabaseConnected } from './db.js';
import { TelegramUserModel } from './models/User.js';
import { OrderModel } from './models/Order.js';

/**
 * ============================================================================
 * UNIFIED DATA STORE (MongoDB Atlas when connected, Local Memory fallback)
 * ============================================================================
 * Ensures the Web Server + Telegram Bot work 100% smoothly both locally
 * (before MongoDB URI is configured) and at scale on MongoDB Atlas.
 */
const memUsers = new Map();
const memOrders = new Map();
const memPrizeClaims = new Map();
const memMetrics = {
  rewardedAdViews: 0,
  affiliateClicks: 0,
  appOpenAdViews: 0,
  appOpenAdClicks: 0,
  luckySpins: 0,
  smartlinkClicks: 0,
};

export function recordMetricEvent(type) {
  if (type === 'rewarded_ad') memMetrics.rewardedAdViews += 1;
  if (type === 'affiliate_click') memMetrics.affiliateClicks += 1;
  if (type === 'app_open_ad_view') memMetrics.appOpenAdViews += 1;
  if (type === 'app_open_ad_click') memMetrics.appOpenAdClicks += 1;
  if (type === 'lucky_spin') memMetrics.luckySpins += 1;
  if (type === 'smartlink_click') memMetrics.smartlinkClicks += 1;
  return { ...memMetrics };
}

export function savePrizeClaim(claim) {
  memPrizeClaims.set(claim.claimCode, claim);
  return claim;
}

export function getPrizeClaim(claimCode) {
  return memPrizeClaims.get(String(claimCode || '').toUpperCase()) || null;
}

export function markPrizeClaimSubmitted(claimCode, telegramUser) {
  const key = String(claimCode || '').toUpperCase();
  const claim = memPrizeClaims.get(key);
  if (!claim) return null;
  claim.status = 'CLAIMED_ON_TELEGRAM';
  claim.telegramId = String(telegramUser?.id || '');
  claim.telegramUsername = telegramUser?.username || '';
  claim.telegramName = telegramUser?.first_name || '';
  claim.claimedAt = new Date().toISOString();
  memPrizeClaims.set(key, claim);
  return claim;
}

export function getRecentPrizeClaims(limit = 30) {
  return Array.from(memPrizeClaims.values())
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

function makeLuckyCode(idStr) {
  let sum = 0;
  for (let i = 0; i < idStr.length; i++) sum = (sum * 31 + idStr.charCodeAt(i)) % 9000;
  return `W27-${1000 + sum}`;
}

export async function getOrCreateTelegramUser({ telegramId, username = '', firstName = 'Friend', lastName = '', referredBy = null }) {
  const id = String(telegramId);
  const cleanRef = referredBy && String(referredBy) !== id ? String(referredBy) : null;

  if (isDatabaseConnected()) {
    let user = await TelegramUserModel.findOne({ telegramId: id });
    let isNew = false;
    if (!user) {
      isNew = true;
      user = await TelegramUserModel.create({
        telegramId: id,
        username,
        firstName,
        lastName,
        referredBy: cleanRef,
        luckyCode: makeLuckyCode(id),
      });
    } else {
      user.username = username || user.username;
      user.firstName = firstName || user.firstName;
      user.lastName = lastName || user.lastName;
      user.lastActiveAt = new Date();
      await user.save();
    }
    return { user: user.toObject(), isNew };
  }

  let user = memUsers.get(id);
  let isNew = false;
  if (!user) {
    isNew = true;
    user = {
      telegramId: id,
      username,
      firstName,
      lastName,
      referredBy: cleanRef,
      referralCount: 0,
      isVip: false,
      vipSource: '',
      luckyCode: makeLuckyCode(id),
      joinedChannel: false,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };
    memUsers.set(id, user);
  } else {
    user.username = username || user.username;
    user.firstName = firstName || user.firstName;
    user.lastActiveAt = new Date().toISOString();
  }
  return { user, isNew };
}

export async function getTelegramUserById(telegramId) {
  const id = String(telegramId);
  if (isDatabaseConnected()) {
    const doc = await TelegramUserModel.findOne({ telegramId: id }).lean();
    return doc || null;
  }
  return memUsers.get(id) || null;
}

export async function markChannelJoinedAndCreditReferral(telegramId, referralsForVip = 3) {
  const id = String(telegramId);
  let user;
  let referrer = null;
  let referrerJustUnlockedVip = false;

  if (isDatabaseConnected()) {
    user = await TelegramUserModel.findOne({ telegramId: id });
    if (!user) return { user: null, referrer: null, referrerJustUnlockedVip: false };

    const firstTimeJoining = !user.joinedChannel;
    user.joinedChannel = true;
    await user.save();

    if (firstTimeJoining && user.referredBy && user.referredBy !== id) {
      const refDoc = await TelegramUserModel.findOne({ telegramId: user.referredBy });
      if (refDoc) {
        refDoc.referralCount += 1;
        if (refDoc.referralCount >= referralsForVip && !refDoc.isVip) {
          refDoc.isVip = true;
          refDoc.vipSource = 'referral';
          referrerJustUnlockedVip = true;
        }
        await refDoc.save();
        referrer = refDoc.toObject();
      }
    }
    return { user: user.toObject(), referrer, referrerJustUnlockedVip };
  }

  user = memUsers.get(id);
  if (!user) return { user: null, referrer: null, referrerJustUnlockedVip: false };

  const firstTimeJoining = !user.joinedChannel;
  user.joinedChannel = true;

  if (firstTimeJoining && user.referredBy && user.referredBy !== id) {
    const refObj = memUsers.get(user.referredBy);
    if (refObj) {
      refObj.referralCount += 1;
      if (refObj.referralCount >= referralsForVip && !refObj.isVip) {
        refObj.isVip = true;
        refObj.vipSource = 'referral';
        referrerJustUnlockedVip = true;
      }
      referrer = refObj;
    }
  }

  return { user, referrer, referrerJustUnlockedVip };
}

export async function unlockTelegramUserVip(telegramId, source = 'payment') {
  const id = String(telegramId);
  if (!id) return null;

  if (isDatabaseConnected()) {
    const doc = await TelegramUserModel.findOneAndUpdate(
      { telegramId: id },
      { $set: { isVip: true, vipSource: source } },
      { new: true }
    ).lean();
    return doc;
  }

  const user = memUsers.get(id);
  if (user) {
    user.isVip = true;
    user.vipSource = source;
    return user;
  }
  return null;
}

export async function getTopReferrers(limit = 10) {
  if (isDatabaseConnected()) {
    return TelegramUserModel.find({ referralCount: { $gt: 0 } })
      .sort({ referralCount: -1 })
      .limit(limit)
      .lean();
  }
  return Array.from(memUsers.values())
    .filter((u) => u.referralCount > 0)
    .sort((a, b) => b.referralCount - a.referralCount)
    .slice(0, limit);
}

export async function getAllTelegramUserIds() {
  if (isDatabaseConnected()) {
    const docs = await TelegramUserModel.find({}, { telegramId: 1 }).lean();
    return docs.map((d) => d.telegramId);
  }
  return Array.from(memUsers.keys());
}

// --- ORDER OPERATIONS ---

export async function saveOrder(orderData) {
  if (isDatabaseConnected()) {
    const doc = await OrderModel.create(orderData);
    return doc.toObject();
  }
  memOrders.set(orderData.orderId, orderData);
  return orderData;
}

export async function getOrder(orderId) {
  if (isDatabaseConnected()) {
    const doc = await OrderModel.findOne({ orderId }).lean();
    return doc || null;
  }
  return memOrders.get(orderId) || null;
}

export async function markOrderPaid(orderId) {
  const paidAt = new Date();
  if (isDatabaseConnected()) {
    const doc = await OrderModel.findOneAndUpdate(
      { orderId },
      { $set: { status: 'PAID', paidAt } },
      { new: true }
    ).lean();
    if (doc?.telegramId) {
      await unlockTelegramUserVip(doc.telegramId, 'payment');
    }
    return doc;
  }

  const order = memOrders.get(orderId);
  if (!order) return null;
  order.status = 'PAID';
  order.paidAt = paidAt.toISOString();
  if (order.telegramId) {
    await unlockTelegramUserVip(order.telegramId, 'payment');
  }
  return order;
}

export async function getRecentOrders(limit = 20) {
  if (isDatabaseConnected()) {
    return OrderModel.find({}).sort({ createdAt: -1 }).limit(limit).lean();
  }
  return Array.from(memOrders.values())
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

export async function getPlatformStats() {
  if (isDatabaseConnected()) {
    const [totalUsers, vipUsers, joinedUsers, paidOrders] = await Promise.all([
      TelegramUserModel.countDocuments(),
      TelegramUserModel.countDocuments({ isVip: true }),
      TelegramUserModel.countDocuments({ joinedChannel: true }),
      OrderModel.find({ status: 'PAID' }).lean(),
    ]);
    const totalRevenue = paidOrders.reduce((acc, o) => acc + Number(o.amount || 0), 0);
    return {
      totalUsers,
      joinedUsers,
      vipUsers,
      paidOrdersCount: paidOrders.length,
      totalRevenue,
      rewardedAdViews: memMetrics.rewardedAdViews,
      affiliateClicks: memMetrics.affiliateClicks,
      appOpenAdViews: memMetrics.appOpenAdViews,
      appOpenAdClicks: memMetrics.appOpenAdClicks,
      luckySpins: memMetrics.luckySpins,
      smartlinkClicks: memMetrics.smartlinkClicks,
      realPrizeClaimsCount: memPrizeClaims.size,
    };
  }

  const users = Array.from(memUsers.values());
  const paidOrders = Array.from(memOrders.values()).filter((o) => o.status === 'PAID');
  return {
    totalUsers: users.length,
    joinedUsers: users.filter((u) => u.joinedChannel).length,
    vipUsers: users.filter((u) => u.isVip).length,
    paidOrdersCount: paidOrders.length,
    totalRevenue: paidOrders.reduce((acc, o) => acc + Number(o.amount || 0), 0),
    rewardedAdViews: memMetrics.rewardedAdViews,
    affiliateClicks: memMetrics.affiliateClicks,
    appOpenAdViews: memMetrics.appOpenAdViews,
    appOpenAdClicks: memMetrics.appOpenAdClicks,
    luckySpins: memMetrics.luckySpins,
    smartlinkClicks: memMetrics.smartlinkClicks,
    realPrizeClaimsCount: memPrizeClaims.size,
  };
}
