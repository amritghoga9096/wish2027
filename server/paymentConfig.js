import crypto from 'crypto';
import dotenv from 'dotenv';
import { applyPersistedSettingsToEnv } from './runtimeSettings.js';

dotenv.config();
applyPersistedSettingsToEnv();

/**
 * ============================================================================
 * WISH2027 — CENTRALIZED PAYMENT CONFIGURATION
 * ============================================================================
 * Supported payment methods:
 * 1. Manual UPI
 * 2. Razorpay Payment Link (legacy manual flow)
 * 3. Razorpay Orders API (auto payment — signature + webhook verified)
 * 4. BasePay (disabled for the ₹19 VIP pack — minimum ₹100)
 *
 * SECURITY:
 * - Never expose merchant secrets to frontend.
 * - Manual UPI and Razorpay Link require admin UTR verification.
 * - Razorpay Orders API orders are marked paid ONLY after server-side
 *   signature verification (checkout verify endpoint or webhook).
 * - BasePay must only be marked paid after trusted server-side verification.
 * - BasePay remains disabled unless explicitly enabled.
 * ============================================================================
 */

// Gateway vars `let` hain taaki Admin Panel se live settings save hone par
// refreshPaymentConfig() inhe nayi effective values se update kar sake.
// Neeche wale saare signature/ready helpers in module vars ko call-time par
// padhte hain, isliye live refresh ke baad woh bhi naye values use karenge.
let gatewayName = '';
let isBasePay = false;
let configuredApiBaseUrl = '';
let basePayCreateEndpoint = '';

const BASEPAY_CREATE_ENDPOINT =
  'https://pay.basepays.com/pay/web';

function computeGatewayVars() {
  gatewayName = (
    process.env.PAYMENT_GATEWAY_NAME || 'basepay'
  ).trim().toLowerCase();

  isBasePay = gatewayName === 'basepay';

  configuredApiBaseUrl = (
    process.env.PAYMENT_API_BASE_URL || ''
  ).trim();

  basePayCreateEndpoint =
    configuredApiBaseUrl || BASEPAY_CREATE_ENDPOINT;
}

computeGatewayVars();

function buildPaymentConfig() {
  return {
  mode: (process.env.PAYMENT_MODE || 'demo').trim().toLowerCase(),

  gatewayName,

  apiBaseUrl: isBasePay
    ? basePayCreateEndpoint
    : configuredApiBaseUrl,

  queryUrl: (process.env.PAYMENT_QUERY_URL || '').trim(),

  merchantId: (process.env.PAYMENT_MERCHANT_ID || '').trim(),
  merchantKey: process.env.PAYMENT_MERCHANT_KEY || '',
  merchantSecret: process.env.PAYMENT_MERCHANT_SECRET || '',
  appId: (process.env.PAYMENT_APP_ID || '').trim(),

  channelCode:
    (process.env.PAYMENT_CHANNEL_CODE || '').trim() ||
    (isBasePay ? '151' : 'UPI'),

  signType: (
    process.env.PAYMENT_SIGN_TYPE || 'MD5'
  ).trim().toUpperCase(),

  signCase: (
    process.env.PAYMENT_SIGN_CASE || 'UPPER'
  ).trim().toUpperCase(),

  signKeyName: process.env.PAYMENT_SIGN_KEY_NAME || 'key',
  signField: process.env.PAYMENT_SIGN_FIELD || 'sign',

  requestFormat: (
    process.env.PAYMENT_REQUEST_FORMAT ||
    (isBasePay ? 'form' : 'json')
  ).trim().toLowerCase(),

  notifyUrl:
    process.env.PAYMENT_NOTIFY_URL ||
    'https://wish2027.in/api/payment/webhook',

  returnUrl:
    process.env.PAYMENT_RETURN_URL ||
    'https://wish2027.in/?payment=success',

  publicSiteUrl:
    process.env.PUBLIC_SITE_URL ||
    'https://wish2027.in',

  vipPack: {
    price: Number(process.env.VIP_PACK_PRICE || 19),
    currency: (
      process.env.VIP_PACK_CURRENCY || 'INR'
    ).trim().toUpperCase(),
    title:
      process.env.VIP_PACK_TITLE ||
      'Wish2027 VIP Gold Pack',
  },

  // Manual UPI configuration
  manualUpi: {
    enabled:
      (process.env.MANUAL_UPI_ENABLED || 'false')
        .trim()
        .toLowerCase() === 'true',

    upiId: (process.env.MANUAL_UPI_ID || '').trim(),
    name: process.env.MANUAL_UPI_NAME || 'Wish2027',
    qrUrl: (process.env.MANUAL_UPI_QR_URL || '').trim(),
  },

  // Razorpay Payment Link configuration (legacy manual flow)
  razorpayLink: {
    enabled:
      (process.env.RAZORPAY_LINK_ENABLED || 'false')
        .trim()
        .toLowerCase() === 'true',

    paymentLink: (
      process.env.RAZORPAY_PAYMENT_LINK || ''
    ).trim(),
  },

  // Razorpay Orders API configuration (auto payment flow)
  // Key Secret aur Webhook Secret SIRF server-side .env me rehte hain.
  // Key ID public hai (frontend checkout ke liye diya jata hai).
  razorpay: {
    enabled:
      (process.env.RAZORPAY_ENABLED || 'false')
        .trim()
        .toLowerCase() === 'true',

    keyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  },

  // BasePay configuration
  basepay: {
    enabled:
      (process.env.BASEPAY_ENABLED || 'false')
        .trim()
        .toLowerCase() === 'true',

    version: '1.0',
    signType: 'MD5',

    createEndpoint: basePayCreateEndpoint,
  },

  /**
   * Existing generic gateway field mapping.
   * Kept for backward compatibility.
   */
  FIELD_MAP: {
    merchantId: 'mch_id',
    apiKey: 'api_key',
    appId: 'app_id',
    orderId: 'mch_order_no',
    amount: 'amount',
    currency: 'currency',
    channelCode: 'pay_type',
    subject: 'subject',
    customerName: 'customer_name',
    customerPhone: 'customer_phone',
    customerEmail: 'customer_email',
    notifyUrl: 'notify_url',
    returnUrl: 'return_url',
    timestamp: 'timestamp',
  },
  };
}

export const PAYMENT_CONFIG = buildPaymentConfig();

/**
 * Admin Panel → Settings se payment values save hone par PAYMENT_CONFIG ko
 * nayi effective values se refresh karta hai (bina restart).
 * Object identity same rehti hai, isliye saare importers ko turant nayi
 * payment toggles/credentials mil jate hain.
 * NOTE: PAYMENT_GATEWAY_NAME restart-required hai — panel save par uski
 * process.env value live patch nahi hoti, isliye refresh me purani gateway
 * value hi rehti hai aur nayi value agle restart par boot-apply se aayegi.
 */
export function refreshPaymentConfig() {
  computeGatewayVars();
  Object.assign(PAYMENT_CONFIG, buildPaymentConfig());
}

/**
 * ============================================================================
 * COMMON HELPERS
 * ============================================================================
 */

function constantTimeCompare(a, b) {
  const first = Buffer.from(String(a || '').toLowerCase());
  const second = Buffer.from(String(b || '').toLowerCase());

  if (first.length !== second.length) {
    return false;
  }

  return crypto.timingSafeEqual(first, second);
}

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

/**
 * Convert an amount into integer paise/cents.
 *
 * Accepts only positive amounts with a maximum of two decimal places.
 * This prevents silently rounding an invalid payment amount.
 */
export function amountToMinorUnits(value) {
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && !value.trim())
  ) {
    return null;
  }

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const minorUnits = amount * 100;
  const roundedMinorUnits = Math.round(minorUnits);

  if (
    !Number.isSafeInteger(roundedMinorUnits) ||
    Math.abs(minorUnits - roundedMinorUnits) > 1e-7
  ) {
    return null;
  }

  return roundedMinorUnits;
}

/**
 * ============================================================================
 * BASEPAY SIGNATURE ENGINE
 * ============================================================================
 *
 * Documented BasePay rules:
 * - Sort parameter names alphabetically.
 * - Exclude sign.
 * - Exclude sign_type and signType.
 * - Exclude empty values.
 * - Join as key=value using &.
 * - Append &key=MERCHANT_SECRET.
 * - Generate lowercase MD5.
 *
 * NOTE: Ye algorithm official BasePay docs ke teeno examples
 * (request, sync response, async webhook) se verify kiya gaya hai.
 * Isme koi change nahi karna hai.
 */

export function generateBasePaySignature(params, secretOverride) {
  if (!isPlainObject(params)) {
    throw new Error('Invalid BasePay signature parameters.');
  }

  const secret =
    secretOverride ?? PAYMENT_CONFIG.merchantSecret;

  if (!secret) {
    throw new Error('BasePay merchant secret is not configured.');
  }

  const filtered = Object.entries(params)
    .filter(([key, value]) => {
      return (
        key !== 'sign' &&
        key !== 'sign_type' &&
        key !== 'signType' &&
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ''
      );
    })
    .sort(([a], [b]) => {
      if (a < b) return -1;
      if (a > b) return 1;
      return 0;
    });

  const baseQuery = filtered
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  const stringToSign = `${baseQuery}&key=${secret}`;

  return crypto
    .createHash('md5')
    .update(stringToSign, 'utf8')
    .digest('hex')
    .toLowerCase();
}

/**
 * ============================================================================
 * GENERIC SIGNATURE ENGINE
 * ============================================================================
 * Retained for existing non-BasePay gateway compatibility.
 */

export function buildSignatureDebug(params, secretOverride) {
  if (!isPlainObject(params)) {
    throw new Error('Invalid signature parameters.');
  }

  if (isBasePay) {
    const secret =
      secretOverride ?? PAYMENT_CONFIG.merchantSecret;

    const sortedKeys = Object.keys(params)
      .filter((key) => {
        return (
          key !== 'sign' &&
          key !== 'sign_type' &&
          key !== 'signType' &&
          params[key] !== undefined &&
          params[key] !== null &&
          String(params[key]).trim() !== ''
        );
      })
      .sort();

    const signature = generateBasePaySignature(
      params,
      secret
    );

    const baseQuery = sortedKeys
      .map((key) => `${key}=${params[key]}`)
      .join('&');

    return {
      signType: 'MD5',
      signCase: 'LOWER',
      sortedKeys,
      maskedStringToSign: `${baseQuery}&key=***SECRET_HIDDEN***`,
      signature,
    };
  }

  const secret =
    secretOverride ?? PAYMENT_CONFIG.merchantSecret;

  const signField = PAYMENT_CONFIG.signField;

  const sortedKeys = Object.keys(params)
    .filter((key) => {
      if (key === signField) return false;

      const value = params[key];

      return (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ''
      );
    })
    .sort();

  const baseQuery = sortedKeys
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  const stringToSign = PAYMENT_CONFIG.signKeyName
    ? `${baseQuery}&${PAYMENT_CONFIG.signKeyName}=${secret}`
    : `${baseQuery}${secret}`;

  let digest = '';

  if (PAYMENT_CONFIG.signType === 'HMAC_SHA256') {
    digest = crypto
      .createHmac('sha256', secret)
      .update(baseQuery)
      .digest('hex');
  } else if (PAYMENT_CONFIG.signType === 'SHA256') {
    digest = crypto
      .createHash('sha256')
      .update(stringToSign)
      .digest('hex');
  } else {
    digest = crypto
      .createHash('md5')
      .update(stringToSign)
      .digest('hex');
  }

  const signature =
    PAYMENT_CONFIG.signCase === 'LOWER'
      ? digest.toLowerCase()
      : digest.toUpperCase();

  const maskedStringToSign = secret
    ? stringToSign.replace(secret, '***SECRET_HIDDEN***')
    : stringToSign;

  return {
    signType: PAYMENT_CONFIG.signType,
    signCase: PAYMENT_CONFIG.signCase,
    sortedKeys,
    maskedStringToSign,
    signature,
  };
}

export function generateSignature(params, secretOverride) {
  if (isBasePay) {
    return generateBasePaySignature(params, secretOverride);
  }

  return buildSignatureDebug(params, secretOverride).signature;
}

/**
 * ============================================================================
 * BASEPAY ORDER DATE
 * ============================================================================
 * Format: yyyy-MM-dd HH:mm:ss
 *
 * Time hamesha Asia/Kolkata me format hota hai taaki server ka
 * timezone (UTC wagera) jo bhi ho, gateway ko sahi Indian time jaye.
 */

function formatBasePayOrderDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const values = {};

  for (const part of parts) {
    values[part.type] = part.value;
  }

  const hour = values.hour === '24' ? '00' : values.hour;

  return (
    `${values.year}-${values.month}-${values.day}` +
    ` ${hour}:${values.minute}:${values.second}`
  );
}

/**
 * ============================================================================
 * BASEPAY CREATE ORDER PAYLOAD
 * ============================================================================
 */

export function buildBasePayCreateOrderPayload({
  orderId,
  amount,
  customerName = '',
}) {
  if (!PAYMENT_CONFIG.merchantId) {
    throw new Error('BasePay merchant ID is not configured.');
  }

  if (!PAYMENT_CONFIG.merchantSecret) {
    throw new Error('BasePay merchant secret is not configured.');
  }

  if (!orderId || !String(orderId).trim()) {
    throw new Error('BasePay order ID is required.');
  }

  if (PAYMENT_CONFIG.channelCode !== '151') {
    throw new Error(
      'Invalid BasePay India channel. Expected channel code 151.'
    );
  }

  if (PAYMENT_CONFIG.vipPack.currency !== 'INR') {
    throw new Error('BasePay India payments must use INR.');
  }

  const numericAmount = Number(amount);
  const minorUnits = amountToMinorUnits(numericAmount);

  if (minorUnits === null) {
    throw new Error(
      'Invalid BasePay transaction amount. Maximum two decimal places are allowed.'
    );
  }

  const goodsName = PAYMENT_CONFIG.vipPack.title;

  if (Buffer.byteLength(goodsName, 'utf8') > 50) {
    throw new Error('BasePay goods_name must not exceed 50 bytes.');
  }

  // Docs: notify_url required, max 200 bytes. Empty values must not be sent.
  if (
    !PAYMENT_CONFIG.notifyUrl ||
    Buffer.byteLength(PAYMENT_CONFIG.notifyUrl, 'utf8') > 200
  ) {
    throw new Error('BasePay notify_url is missing or exceeds 200 bytes.');
  }

  // page_url (return URL) optional, max 200 bytes.
  // orderId append karne se payment se wapas aane par frontend ko
  // order reference mil jata hai. Limit cross ho to bina orderId bhejenge.
  let pageUrl = PAYMENT_CONFIG.returnUrl || '';

  if (pageUrl) {
    const pageUrlWithOrder =
      pageUrl +
      (pageUrl.includes('?') ? '&' : '?') +
      `orderId=${encodeURIComponent(String(orderId))}`;

    if (Buffer.byteLength(pageUrlWithOrder, 'utf8') <= 200) {
      pageUrl = pageUrlWithOrder;
    }
  }

  const payload = {
    version: PAYMENT_CONFIG.basepay.version,
    mch_id: PAYMENT_CONFIG.merchantId,
    notify_url: PAYMENT_CONFIG.notifyUrl,
    ...(pageUrl ? { page_url: pageUrl } : {}),
    mch_order_no: String(orderId),
    pay_type: PAYMENT_CONFIG.channelCode,
    trade_amount: (minorUnits / 100).toFixed(2),
    order_date: formatBasePayOrderDate(),
    goods_name: goodsName,
    sign_type: 'MD5',
  };

  const signature = generateBasePaySignature(payload);

  payload.sign = signature;

  const debug = {
    signType: 'MD5',
    signCase: 'LOWER',
    sortedKeys: Object.keys(payload)
      .filter((key) => key !== 'sign' && key !== 'sign_type')
      .sort(),
    signature,
    maskedStringToSign: '[BasePay signing string hidden]',
  };

  return {
    payload,
    debug,
  };
}

/**
 * ============================================================================
 * CREATE ORDER PAYLOAD
 * ============================================================================
 * Existing server.js can continue using this export.
 */

export function buildCreateOrderPayload({
  orderId,
  amount,
  currency,
  customerName,
  customerPhone = '',
  customerEmail = '',
}) {
  if (isBasePay) {
    if (String(currency || '').toUpperCase() !== 'INR') {
      throw new Error('BasePay India payments must use INR.');
    }

    return buildBasePayCreateOrderPayload({
      orderId,
      amount,
      customerName,
    });
  }

  const fm = PAYMENT_CONFIG.FIELD_MAP;

  const payload = {
    [fm.merchantId]:
      PAYMENT_CONFIG.merchantId || 'SAMPLE_MERCHANT_ID',

    [fm.orderId]: orderId,
    [fm.amount]: Number(amount).toFixed(2),
    [fm.currency]: currency,
    [fm.channelCode]: PAYMENT_CONFIG.channelCode,
    [fm.subject]: PAYMENT_CONFIG.vipPack.title,
    [fm.customerName]: customerName,
    [fm.notifyUrl]: PAYMENT_CONFIG.notifyUrl,

    [fm.returnUrl]:
      `${PAYMENT_CONFIG.returnUrl}&orderId=${encodeURIComponent(orderId)}`,

    [fm.timestamp]: Math.floor(Date.now() / 1000).toString(),
  };

  if (PAYMENT_CONFIG.appId) {
    payload[fm.appId] = PAYMENT_CONFIG.appId;
  }

  if (
    PAYMENT_CONFIG.merchantKey &&
    PAYMENT_CONFIG.merchantKey !== 'YOUR_MERCHANT_API_KEY'
  ) {
    payload[fm.apiKey] = PAYMENT_CONFIG.merchantKey;
  }

  if (customerPhone) {
    payload[fm.customerPhone] = customerPhone;
  }

  if (customerEmail) {
    payload[fm.customerEmail] = customerEmail;
  }

  const debug = buildSignatureDebug(payload);

  payload[PAYMENT_CONFIG.signField] = debug.signature;

  return {
    payload,
    debug,
  };
}

/**
 * ============================================================================
 * BASEPAY CREATE RESPONSE VERIFICATION
 * ============================================================================
 *
 * Documented synchronous response fields:
 * respCode, tradeResult, signType, sign, mchId, mchOrderNo,
 * oriAmount, tradeAmount, orderDate, orderNo, payInfo.
 *
 * The response signature is verified before it is trusted.
 * (Docs ke example response se ye algorithm verify kiya gaya hai.)
 */

export function verifyBasePayCreateOrderResponse(
  response,
  expectedOrder = {}
) {
  if (!isPlainObject(response)) {
    return false;
  }

  if (
    String(response.respCode || '').toUpperCase() !== 'SUCCESS' ||
    String(response.tradeResult || '') !== '1' ||
    !response.payInfo ||
    !response.sign
  ) {
    return false;
  }

  if (
    response.signType &&
    String(response.signType).toUpperCase() !== 'MD5'
  ) {
    return false;
  }

  if (
    String(response.mchId || '') !==
    String(PAYMENT_CONFIG.merchantId)
  ) {
    return false;
  }

  if (!verifyWebhookSignature(response)) {
    return false;
  }

  if (expectedOrder.orderId) {
    if (
      String(response.mchOrderNo || '') !==
      String(expectedOrder.orderId)
    ) {
      return false;
    }
  }

  if (expectedOrder.amount !== undefined) {
    const expectedAmount = amountToMinorUnits(expectedOrder.amount);
    const responseAmount = amountToMinorUnits(response.tradeAmount);
    const originalAmount = amountToMinorUnits(response.oriAmount);

    if (
      expectedAmount === null ||
      responseAmount === null ||
      originalAmount === null ||
      expectedAmount !== responseAmount ||
      expectedAmount !== originalAmount
    ) {
      return false;
    }
  }

  return true;
}

export function isBasePayCreateOrderSuccessful(
  response,
  expectedOrder = {}
) {
  return verifyBasePayCreateOrderResponse(
    response,
    expectedOrder
  );
}

/**
 * ============================================================================
 * WEBHOOK SIGNATURE VERIFICATION
 * ============================================================================
 *
 * Works with BasePay's documented callback field names:
 * - sign
 * - signType
 *
 * signType is excluded from the signature calculation.
 */

export function verifyWebhookSignature(payload) {
  if (!isPlainObject(payload)) {
    return false;
  }

  const incomingSign = payload.sign;

  if (
    typeof incomingSign !== 'string' ||
    !/^[a-fA-F0-9]{32}$/.test(incomingSign)
  ) {
    return false;
  }

  try {
    const expected = isBasePay
      ? generateBasePaySignature(payload)
      : generateSignature(payload);

    return constantTimeCompare(incomingSign, expected);
  } catch {
    return false;
  }
}

/**
 * ============================================================================
 * LIVE GATEWAY READINESS
 * ============================================================================
 */

export function isLiveGatewayReady() {
  if (PAYMENT_CONFIG.mode !== 'live') {
    return false;
  }

  if (isBasePay) {
    return (
      PAYMENT_CONFIG.basepay.enabled &&
      PAYMENT_CONFIG.basepay.createEndpoint ===
        PAYMENT_CONFIG.apiBaseUrl &&
      PAYMENT_CONFIG.basepay.createEndpoint ===
        BASEPAY_CREATE_ENDPOINT &&
      Boolean(PAYMENT_CONFIG.merchantId) &&
      PAYMENT_CONFIG.merchantId !== 'YOUR_MERCHANT_ID' &&
      Boolean(PAYMENT_CONFIG.merchantSecret) &&
      PAYMENT_CONFIG.merchantSecret !== 'YOUR_MERCHANT_SECRET_KEY' &&
      PAYMENT_CONFIG.channelCode === '151' &&
      PAYMENT_CONFIG.vipPack.currency === 'INR'
    );
  }

  return (
    Boolean(PAYMENT_CONFIG.apiBaseUrl) &&
    Boolean(PAYMENT_CONFIG.merchantId) &&
    PAYMENT_CONFIG.merchantId !== 'YOUR_MERCHANT_ID' &&
    Boolean(PAYMENT_CONFIG.merchantSecret) &&
    PAYMENT_CONFIG.merchantSecret !== 'YOUR_MERCHANT_SECRET_KEY'
  );
}

/**
 * ============================================================================
 * RAZORPAY ORDERS API (AUTO PAYMENT FLOW)
 * ============================================================================
 * - Order creation server se hoti hai (Key Secret kabhi frontend nahi jata).
 * - Payment tabhi confirmed maana jata hai jab:
 *   a) Checkout verify endpoint par HMAC signature match ho, YA
 *   b) Webhook par webhook-secret signature match ho.
 * - Browser redirect par KABHI bharosa nahi kiya jata.
 */

export function isRazorpayReady() {
  const razorpay = PAYMENT_CONFIG.razorpay;

  return Boolean(
    razorpay.enabled &&
    razorpay.keyId &&
    razorpay.keySecret &&
    !razorpay.keyId.startsWith('YOUR_') &&
    !razorpay.keySecret.startsWith('YOUR_')
  );
}

function timingSafeHexEqual(expectedHex, receivedHex) {
  if (
    typeof expectedHex !== 'string' ||
    typeof receivedHex !== 'string' ||
    !/^[a-f0-9]+$/i.test(expectedHex) ||
    !/^[a-f0-9]+$/i.test(receivedHex)
  ) {
    return false;
  }

  const expected = Buffer.from(expectedHex.toLowerCase(), 'hex');
  const received = Buffer.from(receivedHex.toLowerCase(), 'hex');

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

/**
 * Checkout success signature:
 * HMAC_SHA256(razorpay_order_id + '|' + razorpay_payment_id, KEY_SECRET)
 */
export function verifyRazorpaySignature({
  razorpayOrderId,
  paymentId,
  signature,
}) {
  if (
    !isRazorpayReady() ||
    !razorpayOrderId ||
    !paymentId ||
    typeof signature !== 'string' ||
    !signature.trim()
  ) {
    return false;
  }

  const expected = crypto
    .createHmac(
      'sha256',
      PAYMENT_CONFIG.razorpay.keySecret
    )
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest('hex');

  return timingSafeHexEqual(expected, signature.trim());
}

/**
 * Webhook signature:
 * HMAC_SHA256(raw_request_body, WEBHOOK_SECRET)
 * Header: x-razorpay-signature
 */
export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const webhookSecret = PAYMENT_CONFIG.razorpay.webhookSecret;

  if (
    !webhookSecret ||
    !rawBody ||
    (Buffer.isBuffer(rawBody) && rawBody.length === 0) ||
    typeof signature !== 'string' ||
    !signature.trim()
  ) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  return timingSafeHexEqual(expected, signature.trim());
}

async function razorpayFetch(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = PAYMENT_CONFIG.razorpay;

  const authHeader = Buffer
    .from(`${keyId}:${keySecret}`)
    .toString('base64');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`https://api.razorpay.com${path}`, {
      method,
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data) {
      // Response body / secret yahan log nahi hota — sirf status.
      throw new Error(`Razorpay API failed (${response.status})`);
    }

    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Razorpay API timed out');
    }

    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Razorpay par ek naya order banata hai.
 * amountMinor hamesha integer paise me hota hai (₹19 = 1900).
 */
export async function createRazorpayOrder({
  orderId,
  amountMinor,
  currency = 'INR',
  customerName = '',
  customerPhone = '',
  customerEmail = '',
}) {
  if (!isRazorpayReady()) {
    throw new Error('Razorpay is not configured.');
  }

  if (!orderId || !String(orderId).trim()) {
    throw new Error('Razorpay order ID is required.');
  }

  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('Invalid Razorpay amount.');
  }

  return razorpayFetch('/v1/orders', {
    method: 'POST',
    body: {
      amount: amountMinor,
      currency: String(currency || 'INR').toUpperCase(),
      // Razorpay receipt max 40 characters hota hai.
      receipt: String(orderId).slice(0, 40),
      notes: {
        orderId: String(orderId),
        plan: 'vip_gold_2027',
        customerName: String(customerName || '').slice(0, 100),
        customerPhone: String(customerPhone || '').slice(0, 20),
        customerEmail: String(customerEmail || '').slice(0, 100),
      },
    },
  });
}

/**
 * Razorpay se ek payment ki details fetch karta hai.
 * Verify endpoint par signature ke baad ye extra check lagta hai:
 * payment ka order_id, amount, currency aur status sab match hone chahiye.
 */
export async function fetchRazorpayPayment(paymentId) {
  if (!isRazorpayReady()) {
    throw new Error('Razorpay is not configured.');
  }

  if (!paymentId || !String(paymentId).trim()) {
    throw new Error('Razorpay payment ID is required.');
  }

  return razorpayFetch(
    `/v1/payments/${encodeURIComponent(String(paymentId).trim())}`
  );
}

/**
 * ============================================================================
 * GATEWAY ORDER STATUS QUERY
 * ============================================================================
 *
 * BasePay query endpoint was not included in the supplied documentation.
 * Do not guess an endpoint or mark an order paid using an unverified response.
 */

export async function queryGatewayOrderStatus(orderId) {
  if (!isLiveGatewayReady()) {
    return null;
  }

  // BasePay status-query API is not documented in the supplied material.
  if (isBasePay) {
    return null;
  }

  if (!PAYMENT_CONFIG.queryUrl) {
    return null;
  }

  try {
    const fm = PAYMENT_CONFIG.FIELD_MAP;

    const payload = {
      [fm.merchantId]: PAYMENT_CONFIG.merchantId,
      [fm.orderId]: orderId,
      [fm.timestamp]: Math.floor(Date.now() / 1000).toString(),
    };

    payload[PAYMENT_CONFIG.signField] =
      generateSignature(payload);

    const headers =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? {
            'Content-Type':
              'application/x-www-form-urlencoded',
          }
        : {
            'Content-Type': 'application/json',
          };

    const body =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? new URLSearchParams(payload).toString()
        : JSON.stringify(payload);

    const response = await fetch(
      PAYMENT_CONFIG.queryUrl,
      {
        method: 'POST',
        headers,
        body,
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json().catch(() => null);

    if (!data) {
      return null;
    }

    const node =
      data.data ||
      data.result ||
      data;

    const status = String(
      node.trade_status ||
      node.status ||
      node.pay_status ||
      ''
    ).toUpperCase();

    const isPaid = [
      'SUCCESS',
      'PAID',
      '1',
      '2',
      'COMPLETED',
      'TRADE_SUCCESS',
    ].includes(status);

    return {
      isPaid,
      raw: data,
    };
  } catch {
    return null;
  }
}
