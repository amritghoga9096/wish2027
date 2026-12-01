import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

/**
 * ============================================================================
 * CENTRALIZED PAYMENT GATEWAY CONFIG & SIGNATURE ENGINE (PHASE 4)
 * ============================================================================
 * Saare credentials .env file se aate hain (ek hi jagah!).
 * Supports standard Chinese / Asian & International Merchant Payment Gateways:
 *  - ASCII Key Sorting (a=1&b=2&key=SECRET)
 *  - MD5 / HMAC_SHA256 / SHA256
 *  - UPPER / LOWER hex case
 *  - JSON or x-www-form-urlencoded request formats
 *  - Editable FIELD_MAP for exact gateway parameter matching
 */
export const PAYMENT_CONFIG = {
  mode: (process.env.PAYMENT_MODE || 'demo').toLowerCase(), // 'demo' | 'live'
  gatewayName: process.env.PAYMENT_GATEWAY_NAME || 'custom_merchant_gateway',
  apiBaseUrl: process.env.PAYMENT_API_BASE_URL || '',
  queryUrl: process.env.PAYMENT_QUERY_URL || '',
  merchantId: process.env.PAYMENT_MERCHANT_ID || '',
  merchantKey: process.env.PAYMENT_MERCHANT_KEY || '',
  merchantSecret: process.env.PAYMENT_MERCHANT_SECRET || '',
  appId: process.env.PAYMENT_APP_ID || '',
  channelCode: process.env.PAYMENT_CHANNEL_CODE || 'UPI',
  signType: (process.env.PAYMENT_SIGN_TYPE || 'MD5').toUpperCase(), // MD5 | HMAC_SHA256 | SHA256
  signCase: (process.env.PAYMENT_SIGN_CASE || 'UPPER').toUpperCase(), // UPPER | LOWER
  signKeyName: process.env.PAYMENT_SIGN_KEY_NAME || 'key',
  signField: process.env.PAYMENT_SIGN_FIELD || 'sign',
  requestFormat: (process.env.PAYMENT_REQUEST_FORMAT || 'json').toLowerCase(), // json | form
  notifyUrl: process.env.PAYMENT_NOTIFY_URL || 'https://wish2027.in/api/payment/webhook',
  returnUrl: process.env.PAYMENT_RETURN_URL || 'https://wish2027.in/?payment=success',
  publicSiteUrl: process.env.PUBLIC_SITE_URL || 'https://wish2027.in',
  vipPack: {
    price: Number(process.env.VIP_PACK_PRICE || 19),
    currency: process.env.VIP_PACK_CURRENCY || 'INR',
    title: process.env.VIP_PACK_TITLE || 'Wish2027 VIP Gold Pack',
  },

  /**
   * Gateway API Request Field Mapping
   * Apni gateway docs ke exact field names yahan match kar sakte hain!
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

export function buildSignatureDebug(params, secretOverride) {
  const secret = secretOverride ?? PAYMENT_CONFIG.merchantSecret;
  const signField = PAYMENT_CONFIG.signField;

  const sortedKeys = Object.keys(params)
    .filter((k) => {
      if (k === signField) return false;
      const val = params[k];
      return val !== undefined && val !== null && String(val).trim() !== '';
    })
    .sort();

  const baseQuery = sortedKeys.map((k) => `${k}=${params[k]}`).join('&');
  const stringToSign = PAYMENT_CONFIG.signKeyName
    ? `${baseQuery}&${PAYMENT_CONFIG.signKeyName}=${secret}`
    : `${baseQuery}${secret}`;

  let digest = '';
  if (PAYMENT_CONFIG.signType === 'HMAC_SHA256') {
    digest = crypto.createHmac('sha256', secret).update(baseQuery).digest('hex');
  } else if (PAYMENT_CONFIG.signType === 'SHA256') {
    digest = crypto.createHash('sha256').update(stringToSign).digest('hex');
  } else {
    digest = crypto.createHash('md5').update(stringToSign).digest('hex');
  }

  const signature = PAYMENT_CONFIG.signCase === 'LOWER' ? digest.toLowerCase() : digest.toUpperCase();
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
  return buildSignatureDebug(params, secretOverride).signature;
}

export function buildCreateOrderPayload({
  orderId,
  amount,
  currency,
  customerName,
  customerPhone = '',
  customerEmail = '',
}) {
  const fm = PAYMENT_CONFIG.FIELD_MAP;
  const payload = {
    [fm.merchantId]: PAYMENT_CONFIG.merchantId || 'SAMPLE_MERCHANT_ID',
    [fm.orderId]: orderId,
    [fm.amount]: Number(amount).toFixed(2),
    [fm.currency]: currency,
    [fm.channelCode]: PAYMENT_CONFIG.channelCode,
    [fm.subject]: PAYMENT_CONFIG.vipPack.title,
    [fm.customerName]: customerName,
    [fm.notifyUrl]: PAYMENT_CONFIG.notifyUrl,
    [fm.returnUrl]: `${PAYMENT_CONFIG.returnUrl}&orderId=${orderId}`,
    [fm.timestamp]: Math.floor(Date.now() / 1000).toString(),
  };

  if (PAYMENT_CONFIG.appId) payload[fm.appId] = PAYMENT_CONFIG.appId;
  if (PAYMENT_CONFIG.merchantKey && PAYMENT_CONFIG.merchantKey !== 'YOUR_MERCHANT_API_KEY') {
    payload[fm.apiKey] = PAYMENT_CONFIG.merchantKey;
  }
  if (customerPhone) payload[fm.customerPhone] = customerPhone;
  if (customerEmail) payload[fm.customerEmail] = customerEmail;

  const debug = buildSignatureDebug(payload);
  payload[PAYMENT_CONFIG.signField] = debug.signature;

  return { payload, debug };
}

export function verifyWebhookSignature(payload) {
  const incomingSign = payload[PAYMENT_CONFIG.signField];
  if (!incomingSign) return false;
  const expected = generateSignature(payload);
  return String(incomingSign).toUpperCase() === String(expected).toUpperCase();
}

export function isLiveGatewayReady() {
  return (
    PAYMENT_CONFIG.mode === 'live' &&
    Boolean(PAYMENT_CONFIG.apiBaseUrl) &&
    Boolean(PAYMENT_CONFIG.merchantId) &&
    PAYMENT_CONFIG.merchantId !== 'YOUR_MERCHANT_ID' &&
    Boolean(PAYMENT_CONFIG.merchantSecret) &&
    PAYMENT_CONFIG.merchantSecret !== 'YOUR_MERCHANT_SECRET_KEY'
  );
}

/**
 * Optional Live Order Status Query (Fallback if gateway webhook is delayed)
 */
export async function queryGatewayOrderStatus(orderId) {
  if (!isLiveGatewayReady() || !PAYMENT_CONFIG.queryUrl) return null;
  if (PAYMENT_CONFIG.queryUrl.includes('your-payment-gateway.com')) return null;

  try {
    const fm = PAYMENT_CONFIG.FIELD_MAP;
    const payload = {
      [fm.merchantId]: PAYMENT_CONFIG.merchantId,
      [fm.orderId]: orderId,
      [fm.timestamp]: Math.floor(Date.now() / 1000).toString(),
    };
    payload[PAYMENT_CONFIG.signField] = generateSignature(payload);

    const headers =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? { 'Content-Type': 'application/x-www-form-urlencoded' }
        : { 'Content-Type': 'application/json' };

    const body =
      PAYMENT_CONFIG.requestFormat === 'form'
        ? new URLSearchParams(payload).toString()
        : JSON.stringify(payload);

    const resp = await fetch(PAYMENT_CONFIG.queryUrl, { method: 'POST', headers, body });
    const data = await resp.json().catch(() => null);
    const node = data?.data || data?.result || data || {};
    const status = String(node.trade_status || node.status || node.pay_status || '').toUpperCase();
    const isPaid = ['SUCCESS', 'PAID', '1', '2', 'COMPLETED', 'TRADE_SUCCESS'].includes(status);
    return { isPaid, raw: data };
  } catch {
    return null;
  }
}
