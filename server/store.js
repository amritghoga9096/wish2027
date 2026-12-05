import crypto from 'node:crypto';
import { isDatabaseConnected } from './db.js';
import { TelegramUserModel } from './models/User.js';
import { OrderModel } from './models/Order.js';

/**
 * ============================================================================
 * UNIFIED DATA STORE
 * MongoDB Atlas + Local Memory fallback for non-payment features
 * ============================================================================
 *
 * PAYMENT SECURITY:
 * - Payment orders require MongoDB.
 * - Browser users use a random guest access token.
 * - Only the token hash is stored in MongoDB.
 * - Telegram ownership must be authenticated by the API layer.
 * - Manual UPI / Razorpay Link orders require UTR + admin approval.
 * - Razorpay Orders API orders require server-side signature verification
 *   (checkout verify endpoint ya webhook) — redirect par bharosa nahi.
 * - BasePay orders require trusted server-side confirmation.
 * - Demo / memory fallback cannot unlock paid VIP.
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

// Destructive admin action. Delete only collections owned by this app; never
// drop the database or its indexes (it may contain unrelated collections).
let databaseClearInProgress = false;
export async function clearApplicationDatabase(confirm) {
  if (confirm !== 'DELETE ALL APP DATA') throw new Error('Confirmation phrase is incorrect.');
  if (!isDatabaseConnected()) throw new Error('MongoDB is not connected. No data was deleted.');
  if (databaseClearInProgress) throw new Error('A database clear is already in progress.');
  databaseClearInProgress = true;
  try {
    const orders = await OrderModel.deleteMany({});
    const users = await TelegramUserModel.deleteMany({});
    memUsers.clear();
    memOrders.clear();
    memPrizeClaims.clear();
    for (const key of Object.keys(memMetrics)) memMetrics[key] = 0;
    return { orders: orders.deletedCount, users: users.deletedCount };
  } catch (err) {
    console.error('[Database clear] Failed or partially completed:', err.message);
    throw new Error('Database clear failed or partially completed. Check the server logs and restore from backup if needed.');
  } finally {
    databaseClearInProgress = false;
  }
}

function requirePaymentDatabase() {
  if (!isDatabaseConnected()) {
    throw new Error(
      'Payment operations require an active MongoDB connection. Please try again later.'
    );
  }
}

function normalizeOrderId(value) {
  return String(value || '').trim();
}

function normalizeTelegramId(value) {
  return String(value || '').trim();
}

function normalizeReviewer(value) {
  return String(value || 'admin').trim().slice(0, 120) || 'admin';
}

function safeTokenHashEqual(storedHash, suppliedHash) {
  if (
    typeof storedHash !== 'string' ||
    typeof suppliedHash !== 'string' ||
    !storedHash ||
    !suppliedHash
  ) {
    return false;
  }

  const stored = Buffer.from(storedHash, 'hex');
  const supplied = Buffer.from(suppliedHash, 'hex');

  if (stored.length !== supplied.length || stored.length === 0) {
    return false;
  }

  return crypto.timingSafeEqual(stored, supplied);
}

/**
 * Generate a secure guest-order access token.
 *
 * Store tokenHash and expiresAt in the Order document.
 * Return token to the customer only once.
 *
 * Order.js must include:
 * guestAccessTokenHash: String
 * guestAccessTokenExpiresAt: Date
 */
export function createGuestOrderAccessToken() {
  const token = crypto.randomBytes(32).toString('hex');

  return {
    token,
    tokenHash: hashGuestOrderAccessToken(token),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
}

export function hashGuestOrderAccessToken(token) {
  const cleanToken = String(token || '').trim();

  if (!/^[a-f0-9]{64}$/i.test(cleanToken)) {
    throw new Error('Invalid guest order access token.');
  }

  return crypto
    .createHash('sha256')
    .update(cleanToken)
    .digest('hex');
}

/**
 * Check whether an order belongs to a Telegram user or browser guest.
 *
 * Telegram ID must come from server-verified Telegram initData,
 * never directly from an untrusted request body.
 */
export async function getOrderForOwner({
  orderId,
  telegramId,
  guestAccessToken,
}) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const cleanTelegramId = normalizeTelegramId(telegramId);

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  // guestAccessTokenHash schema me select:false hai — owner check ke liye
  // explicitly select karte hain. Baaki queries me hash bahar nahi jayega.
  const order = await OrderModel.findOne({
    orderId: cleanOrderId,
  })
    .select('+guestAccessTokenHash')
    .lean();

  if (!order) return null;

  if (cleanTelegramId && order.telegramId === cleanTelegramId) {
    return order;
  }

  if (guestAccessToken && order.guestAccessTokenHash) {
    let suppliedHash;

    try {
      suppliedHash = hashGuestOrderAccessToken(guestAccessToken);
    } catch {
      return null;
    }

    const tokenValid = safeTokenHashEqual(
      order.guestAccessTokenHash,
      suppliedHash
    );

    const tokenNotExpired =
      order.guestAccessTokenExpiresAt &&
      new Date(order.guestAccessTokenExpiresAt).getTime() > Date.now();

    if (tokenValid && tokenNotExpired) {
      return order;
    }
  }

  return null;
}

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

  // Ek claim code sirf EK BAAR claim ho sakta hai.
  // Dusri baar koi bhi yehi code bheje to winner overwrite nahi hoga
  // aur admin ko dobara notification nahi jayegi.
  if (claim.status === 'CLAIMED_ON_TELEGRAM') {
    return null;
  }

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

  for (let i = 0; i < idStr.length; i++) {
    sum = (sum * 31 + idStr.charCodeAt(i)) % 9000;
  }

  return `W27-${1000 + sum}`;
}

export async function getOrCreateTelegramUser({
  telegramId,
  username = '',
  firstName = 'Friend',
  lastName = '',
  referredBy = null,
}) {
  const id = String(telegramId);
  const cleanRef =
    referredBy && String(referredBy) !== id ? String(referredBy) : null;

  if (isDatabaseConnected()) {
    let user = await TelegramUserModel.findOne({ telegramId: id });

    if (!user) {
      try {
        user = await TelegramUserModel.create({
          telegramId: id,
          username,
          firstName,
          lastName,
          referredBy: cleanRef,
          luckyCode: makeLuckyCode(id),
        });

        return { user: user.toObject(), isNew: true };
      } catch (err) {
        // Race: do concurrent /start requests ne ek saath create try kiya.
        // Unique index ne dusre ko roka — ab existing record fetch karke aage badho.
        if (err?.code !== 11000) {
          throw err;
        }

        user = await TelegramUserModel.findOne({ telegramId: id });

        if (!user) {
          throw err;
        }
      }
    }

    user.username = username || user.username;
    user.firstName = firstName || user.firstName;
    user.lastName = lastName || user.lastName;
    user.lastActiveAt = new Date();

    await user.save();

    return { user: user.toObject(), isNew: false };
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

export async function markChannelJoinedAndCreditReferral(
  telegramId,
  referralsForVip = 3
) {
  const id = String(telegramId);
  const needed =
    Math.max(1, Number.parseInt(referralsForVip, 10) || 3);

  if (isDatabaseConnected()) {
    // Atomic: joinedChannel pehli baar hi true hoga.
    // Do concurrent calls bhi referral dobara credit nahi kar sakte.
    let user = await TelegramUserModel.findOneAndUpdate(
      { telegramId: id, joinedChannel: { $ne: true } },
      { $set: { joinedChannel: true, lastActiveAt: new Date() } },
      { new: true }
    ).lean();

    let firstTimeJoining = false;

    if (user) {
      firstTimeJoining = true;
    } else {
      user = await TelegramUserModel.findOne({ telegramId: id }).lean();

      if (!user) {
        return {
          user: null,
          referrer: null,
          referrerJustUnlockedVip: false,
        };
      }
    }

    let referrer = null;
    let referrerJustUnlockedVip = false;

    if (firstTimeJoining && user.referredBy && user.referredBy !== id) {
      // Atomic $inc — read-modify-write race se count kabhi lose nahi hoga.
      const refAfterInc = await TelegramUserModel.findOneAndUpdate(
        { telegramId: user.referredBy },
        { $inc: { referralCount: 1 } },
        { new: true }
      ).lean();

      if (refAfterInc) {
        referrer = refAfterInc;

        if (refAfterInc.referralCount >= needed && !refAfterInc.isVip) {
          const vipDoc = await TelegramUserModel.findOneAndUpdate(
            { telegramId: user.referredBy, isVip: { $ne: true } },
            { $set: { isVip: true, vipSource: 'referral' } },
            { new: true }
          ).lean();

          if (vipDoc) {
            referrerJustUnlockedVip = true;
            referrer = vipDoc;
          }
        }
      }
    }

    return { user, referrer, referrerJustUnlockedVip };
  }

  const user = memUsers.get(id);

  if (!user) {
    return {
      user: null,
      referrer: null,
      referrerJustUnlockedVip: false,
    };
  }

  let referrer = null;
  let referrerJustUnlockedVip = false;

  const firstTimeJoining = !user.joinedChannel;
  user.joinedChannel = true;

  if (firstTimeJoining && user.referredBy && user.referredBy !== id) {
    const refObj = memUsers.get(user.referredBy);

    if (refObj) {
      refObj.referralCount += 1;

      if (refObj.referralCount >= needed && !refObj.isVip) {
        refObj.isVip = true;
        refObj.vipSource = 'referral';
        referrerJustUnlockedVip = true;
      }

      referrer = refObj;
    }
  }

  return { user, referrer, referrerJustUnlockedVip };
}

/**
 * Telegram user ko VIP mark karta hai.
 *
 * DB branch me UPSERT hai: agar user record abhi bana hi nahi hai
 * (user ne kabhi bot /start nahi kiya, direct Mini App se aaya hai),
 * to minimal record bana kar VIP set ho jayega. Pehle ye case
 * "VIP update failed, retry karein" par hamesha atka rehta tha.
 *
 * Ye function sirf trusted jagah se call hota hai:
 * - verified payment (admin approve / Razorpay verify+webhook / BasePay webhook)
 * - server-side spin result jab Telegram identity verified ho
 * - referral threshold complete hone par (alag atomic path hai)
 */
export async function unlockTelegramUserVip(telegramId, source = 'payment') {
  const id = String(telegramId);

  if (!id) return null;

  if (isDatabaseConnected()) {
    const doc = await TelegramUserModel.findOneAndUpdate(
      { telegramId: id },
      {
        $set: { isVip: true, vipSource: source },
        $setOnInsert: {
          telegramId: id,
          firstName: 'Friend',
          luckyCode: makeLuckyCode(id),
        },
      },
      { new: true, upsert: true }
    ).lean();

    return doc;
  }

  let user = memUsers.get(id);

  if (!user) {
    user = {
      telegramId: id,
      username: '',
      firstName: 'Friend',
      lastName: '',
      referredBy: null,
      referralCount: 0,
      isVip: true,
      vipSource: source,
      luckyCode: makeLuckyCode(id),
      joinedChannel: false,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    };

    memUsers.set(id, user);
    return user;
  }

  user.isVip = true;
  user.vipSource = source;
  return user;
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

// ============================================================================
// ORDER OPERATIONS
// ============================================================================

/**
 * Payment orders must never be stored in memory fallback.
 */
export async function saveOrder(orderData) {
  requirePaymentDatabase();

  if (!orderData?.orderId) {
    throw new Error('Order ID is required.');
  }

  // Empty UTR kabhi document me nahi jayega (minlength + unique index safety).
  if (orderData.utr === '') {
    delete orderData.utr;
  }

  const doc = await OrderModel.create(orderData);
  return doc.toObject();
}

export async function getOrder(orderId) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);

  if (!cleanOrderId) return null;

  return OrderModel.findOne({ orderId: cleanOrderId }).lean();
}

/**
 * Razorpay order ID se order dhundta hai (webhook ke liye).
 */
export async function getOrderByRazorpayOrderId(razorpayOrderId) {
  requirePaymentDatabase();

  const cleanId = String(razorpayOrderId || '').trim();

  if (!cleanId) return null;

  return OrderModel.findOne({ razorpayOrderId: cleanId }).lean();
}

/**
 * Gateway platform order number attach karta hai (BasePay reconciliation).
 * Best-effort hai — fail ho to bhi payment flow nahi rukna chahiye.
 */
export async function attachGatewayOrderNo(orderId, gatewayOrderNo) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const cleanGatewayOrderNo = String(gatewayOrderNo || '').trim();

  if (!cleanOrderId || !cleanGatewayOrderNo) return null;

  return OrderModel.findOneAndUpdate(
    {
      orderId: cleanOrderId,
      $or: [
        { gatewayOrderNo: { $exists: false } },
        { gatewayOrderNo: null },
        { gatewayOrderNo: '' },
      ],
    },
    { $set: { gatewayOrderNo: cleanGatewayOrderNo } },
    { new: true }
  ).lean();
}

/**
 * Submit customer UTR for manual payment verification.
 *
 * Supported methods:
 * - manual_upi
 * - razorpay_link
 *
 * The API must authenticate Telegram initData before passing telegramId.
 * Browser users must pass their guest access token.
 */
export async function submitOrderUtr({
  orderId,
  telegramId,
  guestAccessToken,
  utr,
}) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const cleanTelegramId = normalizeTelegramId(telegramId);
  const cleanUtr = String(utr || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  // Underscore allowed hai — Razorpay payment IDs `pay_...` format me hote hain.
  // UPI UTR (12-digit) bhi is regex se pass hota hai.
  if (!/^[A-Z0-9_-]{4,100}$/.test(cleanUtr)) {
    throw new Error('Please enter a valid UTR or transaction reference.');
  }

  const ownedOrder = await getOrderForOwner({
    orderId: cleanOrderId,
    telegramId: cleanTelegramId,
    guestAccessToken,
  });

  if (!ownedOrder) {
    throw new Error('Order not found or access denied.');
  }

  if (!['manual_upi', 'razorpay_link'].includes(ownedOrder.paymentMethod)) {
    throw new Error('UTR submission is not supported for this payment method.');
  }

  if (ownedOrder.status !== 'PENDING') {
    throw new Error('This order is no longer pending.');
  }

  if (ownedOrder.utrStatus !== 'NOT_SUBMITTED' || ownedOrder.utr) {
    throw new Error('A UTR has already been submitted for this order.');
  }

  // Dusre order par wahi UTR pehle se submitted hai to rok dein.
  // DB ka unique index iska asli guard hai, lekin agar index kabhi na bana ho
  // (jaise NODE_ENV=production me Mongoose autoIndex band hota hai) to bhi
  // duplicate UTR yahan ruk jayega. QA test me yehi bug pakda gaya tha.
  const duplicateUtrOrder = await OrderModel.findOne({
    utr: cleanUtr,
    orderId: { $ne: cleanOrderId },
  })
    .select('_id')
    .lean();

  if (duplicateUtrOrder) {
    throw new Error(
      'This UTR has already been submitted against another order.'
    );
  }

  try {
    const order = await OrderModel.findOneAndUpdate(
      {
        orderId: cleanOrderId,
        status: 'PENDING',
        paymentMethod: { $in: ['manual_upi', 'razorpay_link'] },
        utrStatus: 'NOT_SUBMITTED',
        $or: [
          { utr: { $exists: false } },
          { utr: null },
          { utr: '' },
        ],
        ...(cleanTelegramId
          ? { telegramId: cleanTelegramId }
          : { guestAccessTokenHash: ownedOrder.guestAccessTokenHash }),
      },
      {
        $set: {
          utr: cleanUtr,
          utrSubmittedAt: new Date(),
          utrStatus: 'PENDING',
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (order) return order;

    throw new Error(
      'This order has changed or a UTR has already been submitted.'
    );
  } catch (error) {
    if (error?.code === 11000) {
      throw new Error(
        'This UTR has already been submitted against another order.'
      );
    }

    throw error;
  }
}

/**
 * Return orders waiting for manual payment verification.
 */
export async function getPendingPaymentOrders(limit = 100) {
  requirePaymentDatabase();

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);

  return OrderModel.find({
    status: 'PENDING',
    paymentMethod: { $in: ['manual_upi', 'razorpay_link'] },
    utrStatus: 'PENDING',
    utr: { $type: 'string', $ne: '' },
  })
    .sort({ utrSubmittedAt: 1 })
    .limit(safeLimit)
    .lean();
}

/**
 * Approve a manual payment only after UTR submission.
 *
 * If the order was already marked paid but the Telegram VIP update failed,
 * a repeated admin approval request can retry the VIP update.
 */
export async function approveOrderPayment(orderId, reviewedBy = 'admin') {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const reviewer = normalizeReviewer(reviewedBy);

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  const reviewedAt = new Date();

  let order = await OrderModel.findOneAndUpdate(
    {
      orderId: cleanOrderId,
      status: 'PENDING',
      paymentMethod: { $in: ['manual_upi', 'razorpay_link'] },
      utrStatus: 'PENDING',
      utr: { $type: 'string', $ne: '' },
    },
    {
      $set: {
        status: 'PAID',
        utrStatus: 'APPROVED',
        reviewedBy: reviewer,
        reviewedAt,
        paidAt: reviewedAt,
        rejectionReason: null,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  if (!order) {
    order = await OrderModel.findOne({
      orderId: cleanOrderId,
    }).lean();

    if (!order) {
      throw new Error('Order not found.');
    }

    const alreadyApproved =
      order.status === 'PAID' &&
      order.utrStatus === 'APPROVED' &&
      ['manual_upi', 'razorpay_link'].includes(order.paymentMethod);

    if (!alreadyApproved) {
      throw new Error(
        'A pending manual-payment order with a submitted UTR is required.'
      );
    }
  }

  if (order.telegramId) {
    const user = await unlockTelegramUserVip(order.telegramId, 'payment');

    if (!user) {
      throw new Error(
        'Order is approved, but the Telegram VIP update failed. Retry approval after checking the user record.'
      );
    }
  }

  return order;
}

/**
 * Reject a submitted UTR after manual verification.
 * Rejected orders never unlock VIP.
 */
export async function rejectOrderPayment(
  orderId,
  reviewedBy = 'admin',
  rejectionReason
) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const reviewer = normalizeReviewer(reviewedBy);
  const reason = String(rejectionReason || '').trim();

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  if (reason.length < 3 || reason.length > 500) {
    throw new Error(
      'Please provide a rejection reason between 3 and 500 characters.'
    );
  }

  const reviewedAt = new Date();

  const order = await OrderModel.findOneAndUpdate(
    {
      orderId: cleanOrderId,
      status: 'PENDING',
      paymentMethod: { $in: ['manual_upi', 'razorpay_link'] },
      utrStatus: 'PENDING',
      utr: { $type: 'string', $ne: '' },
    },
    {
      $set: {
        status: 'REJECTED',
        utrStatus: 'REJECTED',
        reviewedBy: reviewer,
        reviewedAt,
        rejectionReason: reason,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  if (!order) {
    const existingOrder = await OrderModel.findOne({
      orderId: cleanOrderId,
    }).lean();

    if (!existingOrder) {
      throw new Error('Order not found.');
    }

    if (existingOrder.status === 'PAID') {
      throw new Error('A paid order cannot be rejected.');
    }

    if (
      !['manual_upi', 'razorpay_link'].includes(existingOrder.paymentMethod) ||
      !existingOrder.utr ||
      existingOrder.utrStatus !== 'PENDING'
    ) {
      throw new Error('A submitted manual-payment UTR is required.');
    }

    throw new Error('This order is no longer eligible for rejection.');
  }

  return order;
}

/**
 * Razorpay Orders API trusted server-side payment confirmation only.
 *
 * IMPORTANT:
 * The caller must verify the Razorpay signature first:
 * - Checkout verify endpoint: HMAC(razorpay_order_id|razorpay_payment_id)
 * - Webhook: HMAC(raw body, webhook secret) + amount/status check
 * Browser redirect alone is NEVER enough to call this.
 *
 * Verify endpoint aur webhook dono ye function call kar sakte hain —
 * pehli baar PENDING → PAID hoga, dusri baar idempotent no-op rahega
 * (sirf VIP unlock retry hoga agar pehle fail hua ho).
 */
export async function markRazorpayOrderPaid(orderId, razorpayPaymentId) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);
  const cleanPaymentId = String(razorpayPaymentId || '').trim();

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  if (!cleanPaymentId) {
    throw new Error('Razorpay payment ID is required.');
  }

  let order;

  try {
    order = await OrderModel.findOneAndUpdate(
      {
        orderId: cleanOrderId,
        paymentMethod: 'razorpay',
        mode: 'live',
        status: 'PENDING',
      },
      {
        $set: {
          status: 'PAID',
          paidAt: new Date(),
          razorpayPaymentId: cleanPaymentId,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();
  } catch (error) {
    if (error?.code === 11000) {
      throw new Error(
        'This Razorpay payment has already been used for another order.'
      );
    }

    throw error;
  }

  // Idempotent retry: order pehle hi PAID hai (verify ya webhook me se
  // jo pehle aaya usne kar diya) — VIP unlock retry karke wapas de do.
  if (!order) {
    order = await OrderModel.findOne({
      orderId: cleanOrderId,
      paymentMethod: 'razorpay',
      mode: 'live',
      status: 'PAID',
    }).lean();

    if (order) {
      if (
        order.razorpayPaymentId &&
        order.razorpayPaymentId !== cleanPaymentId
      ) {
        throw new Error('Payment mismatch for this order.');
      }

      if (!order.razorpayPaymentId) {
        try {
          const updated = await OrderModel.findOneAndUpdate(
            { orderId: cleanOrderId, status: 'PAID' },
            { $set: { razorpayPaymentId: cleanPaymentId } },
            { new: true }
          ).lean();

          if (updated) order = updated;
        } catch (error) {
          if (error?.code === 11000) {
            throw new Error(
              'This Razorpay payment has already been used for another order.'
            );
          }

          throw error;
        }
      }
    }
  }

  if (!order) {
    const existing = await OrderModel.findOne({
      orderId: cleanOrderId,
    }).lean();

    if (!existing) return null;

    throw new Error(
      'Only a live Razorpay order can be confirmed through the Razorpay payment handler.'
    );
  }

  if (order.telegramId) {
    const user = await unlockTelegramUserVip(order.telegramId, 'payment');

    if (!user) {
      throw new Error(
        'Payment is confirmed, but the Telegram VIP update failed. Retry the trusted payment confirmation.'
      );
    }
  }

  return order;
}

/**
 * BasePay trusted server-side payment confirmation only.
 *
 * IMPORTANT:
 * The caller must verify the BasePay callback signature and validate
 * order ID, amount, currency and success status before calling this.
 *
 * This function deliberately refuses:
 * - demo orders
 * - manual UPI orders
 * - Razorpay Payment Link orders
 * - Razorpay Orders API orders
 * - legacy orders
 */
export async function markOrderPaid(orderId) {
  requirePaymentDatabase();

  const cleanOrderId = normalizeOrderId(orderId);

  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  let order = await OrderModel.findOneAndUpdate(
    {
      orderId: cleanOrderId,
      paymentMethod: 'basepay',
      mode: 'live',
      status: 'PENDING',
    },
    {
      $set: {
        status: 'PAID',
        paidAt: new Date(),
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  // Allow idempotent VIP recovery if the order was paid earlier,
  // but its Telegram VIP update failed.
  if (!order) {
    order = await OrderModel.findOne({
      orderId: cleanOrderId,
      paymentMethod: 'basepay',
      mode: 'live',
      status: 'PAID',
    }).lean();
  }

  if (!order) {
    const existing = await OrderModel.findOne({
      orderId: cleanOrderId,
    }).lean();

    if (!existing) return null;

    throw new Error(
      'Only a live BasePay order can be confirmed through the gateway payment handler.'
    );
  }

  if (order.telegramId) {
    const user = await unlockTelegramUserVip(order.telegramId, 'payment');

    if (!user) {
      throw new Error(
        'Payment is confirmed, but the Telegram VIP update failed. Retry the trusted payment confirmation.'
      );
    }
  }

  return order;
}

export async function getRecentOrders(limit = 20) {
  if (isDatabaseConnected()) {
    return OrderModel.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

  return Array.from(memOrders.values())
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

export async function getPlatformStats() {
  if (isDatabaseConnected()) {
    // Revenue aggregate se — saare PAID orders memory me load nahi hote.
    const [totalUsers, vipUsers, joinedUsers, paidAgg] =
      await Promise.all([
        TelegramUserModel.countDocuments(),
        TelegramUserModel.countDocuments({ isVip: true }),
        TelegramUserModel.countDocuments({ joinedChannel: true }),
        OrderModel.aggregate([
          { $match: { status: 'PAID' } },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              total: { $sum: '$amount' },
            },
          },
        ]),
      ]);

    const paidOrdersCount = paidAgg[0]?.count || 0;
    const totalRevenue = paidAgg[0]?.total || 0;

    return {
      totalUsers,
      joinedUsers,
      vipUsers,
      paidOrdersCount,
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
  const paidOrders = Array.from(memOrders.values()).filter(
    (order) => order.status === 'PAID'
  );

  return {
    totalUsers: users.length,
    joinedUsers: users.filter((user) => user.joinedChannel).length,
    vipUsers: users.filter((user) => user.isVip).length,
    paidOrdersCount: paidOrders.length,
    totalRevenue: paidOrders.reduce(
      (acc, order) => acc + Number(order.amount || 0),
      0
    ),
    rewardedAdViews: memMetrics.rewardedAdViews,
    affiliateClicks: memMetrics.affiliateClicks,
    appOpenAdViews: memMetrics.appOpenAdViews,
    appOpenAdClicks: memMetrics.appOpenAdClicks,
    luckySpins: memMetrics.luckySpins,
    smartlinkClicks: memMetrics.smartlinkClicks,
    realPrizeClaimsCount: memPrizeClaims.size,
  };
}
