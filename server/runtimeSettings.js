import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * ============================================================================
 * WISH2027 — RUNTIME SETTINGS STORE (SaaS-style Admin Settings)
 * ============================================================================
 * Admin Panel (/admin → Settings tab) se save ki gayi values yahan store hoti
 * hain aur server .env ke UPAR priority rakhti hain:
 *
 *   Effective value = Panel me saved value  >  Server .env value  >  default
 *
 * - Secret values (API keys, tokens) AES-256-GCM se encrypt hokar save hoti
 *   hain. Encryption key = SETTINGS_ENCRYPTION_KEY (agar set hai) warna
 *   ADMIN_SECRET_KEY — dono sirf real server env me rehte hain, panel se
 *   kabhi nahi badalte (bootstrap keys).
 * - Zyadatar keys LIVE apply hoti hain (bina restart). Kuch keys
 *   (PORT, NODE_ENV, MONGODB_URI, PAYMENT_GATEWAY_NAME) restart-required hain
 *   — wo store me save ho jati hain aur agle server restart par boot-time
 *   apply ho jati hain.
 * - Storage file = server/runtimeSettings.json (gitignored, dockerignored).
 *   RUNTIME_SETTINGS_FILE env se path badla ja sakta hai (persistent volume
 *   ke liye — docker-compose me settings-data volume laga hai).
 *
 * BOOT SEQUENCE: config.js aur paymentConfig.js dono module load hone se
 * pehle applyPersistedSettingsToEnv() call karte hain, jo saved values ko
 * process.env me patch kar deta hai. Isliye restart ke baad bhi panel wali
 * values hi effective rehti hain — chahe .env file me kuch bhi ho.
 * ============================================================================
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const settingsFile = () => process.env.RUNTIME_SETTINGS_FILE || path.join(__dirname, 'runtimeSettings.json');

// ----------------------------------------------------------------------------
// SETTINGS REGISTRY — har manageable .env key ki poori definition.
// type: boolean | text | secret | number | select | url
// secret = true  → encrypted at rest + API me sirf masked value jayegi
// restartRequired = true → save hogi, lekin live apply nahi hogi (restart par)
// ----------------------------------------------------------------------------

export const SETTINGS_REGISTRY = [
  // ---- Site & Server -------------------------------------------------------
  {
    key: 'PUBLIC_SITE_URL',
    group: 'site',
    label: 'Public Site URL',
    help: 'Website ka public URL (bina trailing slash). Payment return/notify URLs ke defaults aur CORS isi se bante hain. Live apply hoga.',
    type: 'url',
    placeholder: 'https://wish2027.in',
  },
  {
    key: 'PORT',
    group: 'site',
    label: 'Server Port',
    help: 'Server kis port par sunega. RESTART REQUIRED — save hogi, agle restart par lagegi.',
    type: 'number',
    restartRequired: true,
    placeholder: '4000',
  },
  {
    key: 'NODE_ENV',
    group: 'site',
    label: 'Environment',
    help: 'development ya production. RESTART REQUIRED.',
    type: 'select',
    options: ['development', 'production'],
    restartRequired: true,
  },

  // ---- Database ------------------------------------------------------------
  {
    key: 'MONGODB_URI',
    group: 'database',
    label: 'MongoDB URI',
    help: 'MongoDB Atlas connection string. Secret hai (password andar hota hai) isliye encrypt store hogi. RESTART REQUIRED — badalne ke baad server restart karein, warna purana DB hi chalega.',
    type: 'secret',
    secret: true,
    restartRequired: true,
    placeholder: 'mongodb+srv://user:pass@cluster.mongodb.net/wish2027',
  },

  // ---- Telegram ------------------------------------------------------------
  {
    key: 'TELEGRAM_BOT_TOKEN',
    group: 'telegram',
    label: 'Telegram Bot Token',
    help: 'BotFather se mila bot token. Save karne par bot AUTO-RESTART hoga aur naye token se live ho jayega. Galat token daala to bot band ho jayega — sahi token dobara save karke fix kar sakte hain.',
    type: 'secret',
    secret: true,
    placeholder: '1234567890:AAH...',
  },
  {
    key: 'TELEGRAM_BOT_USERNAME',
    group: 'telegram',
    label: 'Bot Username (bina @)',
    help: 'Jaise Wish2027IndiaBot. Save karne par bot auto-restart hoga.',
    type: 'text',
    placeholder: 'Wish2027IndiaBot',
  },
  {
    key: 'TELEGRAM_CHANNEL_USERNAME',
    group: 'telegram',
    label: 'Channel Username',
    help: 'Force-join channel ka username (@ ke saath ya bina — dono chalega). Live apply hoga.',
    type: 'text',
    placeholder: '@Wish2027Deals',
  },
  {
    key: 'TELEGRAM_CHANNEL_ID',
    group: 'telegram',
    label: 'Channel ID',
    help: 'Channel ka numeric ID (jaise -1001234567890). Bot ko channel me ADMIN hona zaroori hai. Live apply hoga.',
    type: 'text',
    placeholder: '-1001234567890',
  },
  {
    key: 'TELEGRAM_MINI_APP_URL',
    group: 'telegram',
    label: 'Mini App URL',
    help: 'Bot ke menu button se khulne wali website URL. Live apply hoga.',
    type: 'url',
    placeholder: 'https://wish2027.in',
  },
  {
    key: 'TELEGRAM_REFERRALS_FOR_VIP',
    group: 'telegram',
    label: 'Referrals for Free VIP',
    help: 'Kitne successful invites par user ko free VIP milega. NOTE: VIP Pack tab ki "Shares for Free VIP" setting isse upar priority rakhti hai jab wo set ho.',
    type: 'number',
    placeholder: '3',
  },
  {
    key: 'TELEGRAM_ADMIN_IDS',
    group: 'telegram',
    label: 'Telegram Admin IDs',
    help: 'Owner commands ke liye aapke numeric Telegram user IDs, comma-separated. Live apply hoga.',
    type: 'text',
    placeholder: '123456789, 987654321',
  },

  // ---- Payment Methods (Settings tab ke payment cards) ---------------------
  {
    key: 'MANUAL_UPI_ENABLED',
    group: 'payments',
    label: 'Manual UPI Enable',
    help: 'ON karne par checkout par Manual UPI dikhega. User UPI app se pay karke UTR submit karega, aap Orders tab me verify karke Approve karenge.',
    type: 'boolean',
  },
  {
    key: 'MANUAL_UPI_ID',
    group: 'payments',
    label: 'UPI ID',
    help: 'Woh UPI ID jahan paise aayenge (jaise yourname@okhdfcbank). Bina iske method ready nahi hoga.',
    type: 'text',
    placeholder: 'yourname@okhdfcbank',
  },
  {
    key: 'MANUAL_UPI_NAME',
    group: 'payments',
    label: 'UPI Payee Name',
    help: 'UPI app me dikhne wala naam.',
    type: 'text',
    placeholder: 'Wish2027',
  },
  {
    key: 'MANUAL_UPI_QR_URL',
    group: 'payments',
    label: 'UPI QR Image URL (optional)',
    help: 'Agar aapka apna QR image hai to uska URL yahan dein. Khaali chhoda to per-order UPI intent/QR auto banega.',
    type: 'url',
    placeholder: 'https://.../your-qr.png',
  },
  {
    key: 'RAZORPAY_ENABLED',
    group: 'payments',
    label: 'Razorpay Auto Payment Enable',
    help: 'ON + Key ID + Key Secret hone par checkout par Razorpay khulega aur payment auto-verify hoga (signature + webhook). UTR ki zaroorat nahi padegi.',
    type: 'boolean',
  },
  {
    key: 'RAZORPAY_KEY_ID',
    group: 'payments',
    label: 'Razorpay Key ID',
    help: 'Dashboard → Settings → API Keys se LIVE key (rzp_live_...). Ye public hai, checkout par jayegi.',
    type: 'text',
    placeholder: 'rzp_live_xxxxxxxxxxxx',
  },
  {
    key: 'RAZORPAY_KEY_SECRET',
    group: 'payments',
    label: 'Razorpay Key Secret',
    help: 'Dashboard wali secret key. SIRF server par rehti hai, kabhi frontend nahi jati. Encrypt store hogi.',
    type: 'secret',
    secret: true,
    placeholder: 'Razorpay dashboard se secret paste karein',
  },
  {
    key: 'RAZORPAY_WEBHOOK_SECRET',
    group: 'payments',
    label: 'Razorpay Webhook Secret',
    help: 'Dashboard → Settings → Webhooks me jo secret set kiya hai wahi yahan. Webhook URL: https://aapki-site.in/api/payment/razorpay/webhook',
    type: 'secret',
    secret: true,
    placeholder: 'Webhook secret paste karein',
  },
  {
    key: 'RAZORPAY_LINK_ENABLED',
    group: 'payments',
    label: 'Razorpay Payment Link Enable',
    help: 'Ek fixed Razorpay payment link wala purana manual flow. User pay karke reference submit karega, aap verify karenge.',
    type: 'boolean',
  },
  {
    key: 'RAZORPAY_PAYMENT_LINK',
    group: 'payments',
    label: 'Razorpay Payment Link URL',
    help: 'Razorpay dashboard se banaya gaya payment link (https://rzp.io/...).',
    type: 'url',
    placeholder: 'https://rzp.io/i/xxxxxx',
  },
  {
    key: 'BASEPAY_ENABLED',
    group: 'payments',
    label: 'BasePay Enable',
    help: 'BasePay sirf tabhi chalega jab PAYMENT_MODE=live ho, merchant credentials set hon AUR order amount ₹100+ ho. VIP pack ₹19 par ye auto-unavailable rahega.',
    type: 'boolean',
  },

  // ---- Gateway Advanced ----------------------------------------------------
  {
    key: 'PAYMENT_MODE',
    group: 'gateway',
    label: 'Payment Mode',
    help: 'demo = manual flows (UPI/Razorpay Link) ke liye sahi. live sirf tab karein jab koi live gateway (Razorpay/BasePay) poori tarah ready ho.',
    type: 'select',
    options: ['demo', 'live'],
  },
  {
    key: 'PAYMENT_GATEWAY_NAME',
    group: 'gateway',
    label: 'Gateway Name',
    help: 'basepay = BasePay official flow. generic = doosra MD5 gateway. RESTART REQUIRED.',
    type: 'select',
    options: ['basepay', 'generic'],
    restartRequired: true,
  },
  {
    key: 'PAYMENT_MERCHANT_ID',
    group: 'gateway',
    label: 'Merchant ID',
    help: 'Gateway dashboard se mila merchant ID (BasePay mch_id).',
    type: 'text',
    placeholder: 'Merchant ID paste karein',
  },
  {
    key: 'PAYMENT_MERCHANT_KEY',
    group: 'gateway',
    label: 'Merchant Key',
    help: 'Gateway API key. Encrypt store hogi.',
    type: 'secret',
    secret: true,
  },
  {
    key: 'PAYMENT_MERCHANT_SECRET',
    group: 'gateway',
    label: 'Merchant Secret',
    help: 'Signature banane wali secret key. Encrypt store hogi, kabhi frontend nahi jayegi.',
    type: 'secret',
    secret: true,
  },
  {
    key: 'PAYMENT_APP_ID',
    group: 'gateway',
    label: 'App ID',
    help: 'Gateway app ID (agar gateway ne diya ho).',
    type: 'text',
  },
  {
    key: 'PAYMENT_CHANNEL_CODE',
    group: 'gateway',
    label: 'Channel Code',
    help: 'BasePay India UPI channel = 151.',
    type: 'text',
    placeholder: '151',
  },
  {
    key: 'PAYMENT_API_BASE_URL',
    group: 'gateway',
    label: 'Create-Order API URL',
    help: 'Gateway ka create order endpoint. BasePay ke liye https://pay.basepays.com/pay/web',
    type: 'url',
  },
  {
    key: 'PAYMENT_QUERY_URL',
    group: 'gateway',
    label: 'Status Query URL (optional)',
    help: 'Sirf generic gateway ke liye. BasePay ka documented query endpoint nahi hai — khaali rakhein.',
    type: 'url',
  },
  {
    key: 'PAYMENT_NOTIFY_URL',
    group: 'gateway',
    label: 'Webhook / Notify URL',
    help: 'Gateway payment success par is URL par callback bhejega.',
    type: 'url',
    placeholder: 'https://wish2027.in/api/payment/webhook',
  },
  {
    key: 'PAYMENT_RETURN_URL',
    group: 'gateway',
    label: 'Return URL',
    help: 'Payment ke baad user is URL par wapas aayega.',
    type: 'url',
    placeholder: 'https://wish2027.in/?payment=success',
  },
  {
    key: 'PAYMENT_SIGN_TYPE',
    group: 'gateway',
    label: 'Signature Type',
    help: 'BasePay = MD5.',
    type: 'select',
    options: ['MD5', 'HMAC_SHA256', 'SHA256'],
  },
  {
    key: 'PAYMENT_SIGN_CASE',
    group: 'gateway',
    label: 'Signature Case',
    help: 'BasePay lowercase signature use karta hai.',
    type: 'select',
    options: ['LOWER', 'UPPER'],
  },
  {
    key: 'PAYMENT_SIGN_KEY_NAME',
    group: 'gateway',
    label: 'Sign Key Name',
    help: 'Request me signature field ka naam (BasePay = key).',
    type: 'text',
    placeholder: 'key',
  },
  {
    key: 'PAYMENT_SIGN_FIELD',
    group: 'gateway',
    label: 'Sign Field Name',
    help: 'Response/webhook me signature wala field (BasePay = sign).',
    type: 'text',
    placeholder: 'sign',
  },
  {
    key: 'PAYMENT_REQUEST_FORMAT',
    group: 'gateway',
    label: 'Request Format',
    help: 'BasePay = form, generic JSON gateway = json.',
    type: 'select',
    options: ['form', 'json'],
  },

  // ---- VIP env defaults ------------------------------------------------------
  {
    key: 'VIP_PACK_PRICE',
    group: 'vip',
    label: 'VIP Pack Price (₹) — env default',
    help: 'NOTE: Admin Panel ke VIP Pack tab ki price isse upar priority rakhti hai. Ye sirf fallback default hai jab CMS price na ho.',
    type: 'number',
    placeholder: '19',
  },
  {
    key: 'VIP_PACK_CURRENCY',
    group: 'vip',
    label: 'VIP Currency — env default',
    help: 'INR hi rakhein (UPI/Razorpay India flows). CMS VIP currency priority rakhti hai.',
    type: 'text',
    placeholder: 'INR',
  },
  {
    key: 'VIP_PACK_TITLE',
    group: 'vip',
    label: 'VIP Pack Title — env default',
    help: 'CMS VIP title priority rakhta hai; ye fallback hai.',
    type: 'text',
    placeholder: 'Wish2027 VIP Gold Pack',
  },

  // ---- Ads & Affiliate -------------------------------------------------------
  {
    key: 'AMAZON_AFFILIATE_TAG',
    group: 'ads',
    label: 'Amazon Affiliate Tag',
    help: 'Naye deals ke links me ye tag lagegi. Pehle se bane deals ke URLs purani tag par hi rahenge — unhe Deals tab se update karein.',
    type: 'text',
    placeholder: 'wish2027-21',
  },
  {
    key: 'VITE_ADSGRAM_BLOCK_ID',
    group: 'ads',
    label: 'Adsgram Block ID',
    help: 'Agar Audio & Ads tab me Adsgram ID manually set hai to wahi priority lega. Ye env fallback hai.',
    type: 'text',
    placeholder: '5821',
  },
  {
    key: 'VITE_MONETAG_TMA_ZONE',
    group: 'ads',
    label: 'Monetag TMA Zone',
    help: 'Jaise show_8765432. Audio & Ads tab wali setting isse upar priority rakhti hai.',
    type: 'text',
    placeholder: 'show_8765432',
  },
];

export const SETTINGS_BY_KEY = Object.fromEntries(
  SETTINGS_REGISTRY.map((def) => [def.key, def])
);

// Generic groups jo Settings tab me cards ke roop me render honge.
// (Payments group alag payment-method cards se render hota hai.)
export const SETTINGS_GROUPS = [
  {
    id: 'gateway',
    label: 'Payment Gateway Advanced',
    description: 'Merchant credentials aur signature settings. Aam taur par sirf BasePay/generic gateway use karne walo ko chahiye — Manual UPI aur Razorpay Auto ke liye upar wale payment cards kaafi hain.',
    keys: [
      'PAYMENT_MODE',
      'PAYMENT_GATEWAY_NAME',
      'PAYMENT_MERCHANT_ID',
      'PAYMENT_MERCHANT_KEY',
      'PAYMENT_MERCHANT_SECRET',
      'PAYMENT_APP_ID',
      'PAYMENT_CHANNEL_CODE',
      'PAYMENT_API_BASE_URL',
      'PAYMENT_QUERY_URL',
      'PAYMENT_NOTIFY_URL',
      'PAYMENT_RETURN_URL',
      'PAYMENT_SIGN_TYPE',
      'PAYMENT_SIGN_CASE',
      'PAYMENT_SIGN_KEY_NAME',
      'PAYMENT_SIGN_FIELD',
      'PAYMENT_REQUEST_FORMAT',
    ],
  },
  {
    id: 'telegram',
    label: 'Telegram Bot & Channel',
    description: 'Bot token, force-join channel aur owner IDs. Token/username badalne par bot auto-restart hoga.',
    keys: [
      'TELEGRAM_BOT_TOKEN',
      'TELEGRAM_BOT_USERNAME',
      'TELEGRAM_CHANNEL_USERNAME',
      'TELEGRAM_CHANNEL_ID',
      'TELEGRAM_MINI_APP_URL',
      'TELEGRAM_REFERRALS_FOR_VIP',
      'TELEGRAM_ADMIN_IDS',
    ],
  },
  {
    id: 'site',
    label: 'Site & Server',
    description: 'Website URL aur server basics. Port/Environment badalne par restart chahiye hoga.',
    keys: ['PUBLIC_SITE_URL', 'PORT', 'NODE_ENV'],
  },
  {
    id: 'database',
    label: 'Database',
    description: 'MongoDB connection. URI badalne ke baad server restart zaroor karein.',
    keys: ['MONGODB_URI'],
  },
  {
    id: 'vip',
    label: 'VIP Pack — Env Defaults',
    description: 'Ye fallback defaults hain. Asal live price/title VIP Pack tab (CMS) se control hota hai.',
    keys: ['VIP_PACK_PRICE', 'VIP_PACK_CURRENCY', 'VIP_PACK_TITLE'],
  },
  {
    id: 'ads',
    label: 'Ads & Affiliate',
    description: 'Affiliate tag aur ad network IDs ke env fallbacks.',
    keys: ['AMAZON_AFFILIATE_TAG', 'VITE_ADSGRAM_BLOCK_ID', 'VITE_MONETAG_TMA_ZONE'],
  },
];

// Payment method cards ki meta (Settings tab inhe specially render karta hai)
export const PAYMENT_METHODS_META = [
  {
    id: 'manual_upi',
    label: 'Manual UPI',
    icon: 'wallet',
    description: 'User apne UPI app se pay karega, phir UTR submit karega. Aap Orders tab me UTR verify karke Approve karenge.',
    enabledKey: 'MANUAL_UPI_ENABLED',
    fieldKeys: ['MANUAL_UPI_ID', 'MANUAL_UPI_NAME', 'MANUAL_UPI_QR_URL'],
  },
  {
    id: 'razorpay',
    label: 'Razorpay — Auto Payment',
    icon: 'zap',
    description: 'Checkout auto-verify hota hai (signature + webhook se VIP unlock). Sabse best experience — UTR jhanjhat khatam.',
    enabledKey: 'RAZORPAY_ENABLED',
    fieldKeys: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
  },
  {
    id: 'razorpay_link',
    label: 'Razorpay Payment Link',
    icon: 'link',
    description: 'Ek fixed payment link wala manual flow. User pay karke reference submit karega, aap verify karenge.',
    enabledKey: 'RAZORPAY_LINK_ENABLED',
    fieldKeys: ['RAZORPAY_PAYMENT_LINK'],
  },
  {
    id: 'basepay',
    label: 'BasePay Gateway',
    icon: 'landmark',
    description: 'Live gateway flow. Sirf tabhi chalega jab mode=live, merchant credentials set hon aur amount ₹100+ ho (VIP ₹19 par auto band rahega). Merchant keys neeche Gateway Advanced me hain.',
    enabledKey: 'BASEPAY_ENABLED',
    fieldKeys: [],
  },
];

// ----------------------------------------------------------------------------
// ENCRYPTION (AES-256-GCM)
// Key seed = SETTINGS_ENCRYPTION_KEY (preferred) warna ADMIN_SECRET_KEY.
// Dono bootstrap env vars hain — panel se kabhi nahi badalte, isliye saved
// secrets hamesha decrypt ho sakte hain (jab tak server .env na badle).
// ----------------------------------------------------------------------------

function getEncryptionKey() {
  const seed =
    process.env.SETTINGS_ENCRYPTION_KEY || process.env.ADMIN_SECRET_KEY || '';

  if (!seed) return null;

  return crypto
    .createHash('sha256')
    .update(`wish2027-runtime-settings:${seed}`)
    .digest();
}

function encryptValue(plain) {
  const key = getEncryptionKey();

  if (!key) {
    throw new Error(
      'Settings encryption key available nahi hai. Server .env me ADMIN_SECRET_KEY (ya SETTINGS_ENCRYPTION_KEY) set karein.'
    );
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plain), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

const decryptWarnedKeys = new Set();

function decryptValue(stored) {
  try {
    const key = getEncryptionKey();
    if (!key) return null;

    const parts = String(stored || '').split(':');
    if (parts.length !== 5 || parts[0] !== 'enc' || parts[1] !== 'v1') {
      return null;
    }

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(parts[2], 'base64')
    );
    decipher.setAuthTag(Buffer.from(parts[3], 'base64'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(parts[4], 'base64')),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

// ----------------------------------------------------------------------------
// STORE (file-backed, CMS pattern jaisa — synchronous taaki boot par apply ho)
// ----------------------------------------------------------------------------

let storeCache = null;

function loadStore() {
  if (storeCache) return storeCache;

  try {
    if (fs.existsSync(settingsFile())) {
      const raw = fs.readFileSync(settingsFile(), 'utf8');
      const parsed = JSON.parse(raw);

      if (!parsed || typeof parsed !== 'object' || !parsed.values || typeof parsed.values !== 'object' || Array.isArray(parsed.values)) {
        throw new Error('Invalid settings file format');
      }
      storeCache = { version: 1, values: parsed.values, updatedAt: parsed.updatedAt || null };
      return storeCache;
    }
  } catch (err) {
    throw new Error(`Settings file read failed; refusing to overwrite it: ${err.message}`);
  }

  storeCache = { version: 1, values: {}, updatedAt: null };
  return storeCache;
}

function persistStore(store) {
  store.updatedAt = new Date().toISOString();

  const file = settingsFile();
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });

  // Atomic write: temp file + rename (beech me crash ho to file corrupt nahi hogi)
  const tmpFile = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, file);
}

function decodeEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;

  if (entry.encrypted) {
    const plain = decryptValue(entry.value);

    if (plain === null && !decryptWarnedKeys.has(entry.value)) {
      decryptWarnedKeys.add(entry.value);
      console.warn(
        '[Settings] Ek saved secret decrypt nahi ho paya — ADMIN_SECRET_KEY / SETTINGS_ENCRYPTION_KEY badla gaya lagta hai. Admin Panel → Settings se woh value dobara save karein.'
      );
    }

    return plain;
  }

  return typeof entry.value === 'string' ? entry.value : null;
}

export function getStoredValue(key) {
  const store = loadStore();
  if (!(key in store.values)) return null;
  return decodeEntry(store.values[key]);
}

export function hasStoredValue(key) {
  return key in loadStore().values;
}

// ----------------------------------------------------------------------------
// ORIGINAL ENV SNAPSHOT — boot-apply se PEHLE ki asli .env values.
// "Clear panel value" karne par fallback isi snapshot se aata hai.
// ----------------------------------------------------------------------------

let originalEnvSnapshot = null;

function snapshotOriginalEnv() {
  if (originalEnvSnapshot) return originalEnvSnapshot;

  originalEnvSnapshot = {};
  for (const def of SETTINGS_REGISTRY) {
    if (process.env[def.key] !== undefined) {
      originalEnvSnapshot[def.key] = process.env[def.key];
    }
  }

  return originalEnvSnapshot;
}

function getEnvFallbackValue(key) {
  const snapshot = snapshotOriginalEnv();
  if (key in snapshot) return snapshot[key];
  return '';
}

/**
 * Effective value = panel-saved value (agar hai) warna asli server .env.
 * Boot par config modules isey call karke saari saved values process.env
 * me patch kar dete hain, phir existing config code bina change ke chalta hai.
 */
export function getEffectiveValue(key) {
  const stored = getStoredValue(key);
  if (stored !== null && stored !== '') return stored;
  return getEnvFallbackValue(key);
}

let bootApplied = false;

export function applyPersistedSettingsToEnv() {
  if (bootApplied) return;
  bootApplied = true;

  snapshotOriginalEnv();

  const store = loadStore();
  let applied = 0;

  for (const key of Object.keys(store.values)) {
    if (!SETTINGS_BY_KEY[key]) continue; // registry se bahar keys ignore (forward-compat)

    const value = decodeEntry(store.values[key]);

    if (value !== null && value !== '') {
      process.env[key] = value;
      applied += 1;
    }
  }

  if (applied > 0) {
    console.log(
      `⚙️  Admin Settings: ${applied} panel-saved value(s) server .env ke upar apply ho gayi`
    );
  }
}

// ----------------------------------------------------------------------------
// CHANGE LISTENERS — server/index.js inhe register karta hai taaki live
// changes par APP_CONFIG / PAYMENT_CONFIG refresh ho aur bot restart ho.
// ----------------------------------------------------------------------------

const changeListeners = [];

export function registerSettingsChangeListener(fn) {
  if (typeof fn === 'function') changeListeners.push(fn);
}

function notifyChangeListeners(payload) {
  for (const fn of changeListeners) {
    try {
      const result = fn(payload);
      // Listener async ho to unhandled rejection na bane.
      if (result && typeof result.catch === 'function') {
        result.catch((err) =>
          console.error('[Settings] change listener failed:', err?.message || err)
        );
      }
    } catch (err) {
      console.error('[Settings] change listener failed:', err?.message || err);
    }
  }
}

// ----------------------------------------------------------------------------
// VALIDATION
// ----------------------------------------------------------------------------

function validateAndNormalize(def, rawValue) {
  const key = def.key;

  if (def.type === 'boolean') {
    if (rawValue === true || rawValue === 'true') return 'true';
    if (rawValue === false || rawValue === 'false') return 'false';
    throw new Error(`${key} must be true or false.`);
  }

  const value = String(rawValue ?? '').trim();

  if (value.length > 4096) {
    throw new Error(`${key} is too long (max 4096 characters).`);
  }

  if (def.type === 'number') {
    if (value === '') return '';
    const num = Number(value);

    if (!Number.isFinite(num)) {
      throw new Error(`${key} must be a valid number.`);
    }

    if (key === 'PORT') {
      if (!Number.isInteger(num) || num < 1 || num > 65535) {
        throw new Error('PORT must be an integer between 1 and 65535.');
      }
    }

    if (key === 'TELEGRAM_REFERRALS_FOR_VIP') {
      if (!Number.isInteger(num) || num < 1 || num > 20) {
        throw new Error('TELEGRAM_REFERRALS_FOR_VIP must be between 1 and 20.');
      }
    }

    if (key === 'VIP_PACK_PRICE') {
      if (num <= 0 || Math.abs(num * 100 - Math.round(num * 100)) > 1e-7) {
        throw new Error(
          'VIP_PACK_PRICE must be a positive amount with maximum two decimal places.'
        );
      }
    }

    return String(num);
  }

  if (def.type === 'select') {
    const match = (def.options || []).find(
      (opt) => opt.toLowerCase() === value.toLowerCase()
    );
    if (!match) {
      throw new Error(
        `${key} must be one of: ${(def.options || []).join(', ')}.`
      );
    }
    return match;
  }

  if (def.type === 'url') {
    if (value === '') return '';

    // Relative path (jaise /assets/qr.png) bhi valid hai.
    if (value.startsWith('/')) return value;

    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('bad protocol');
      }
    } catch {
      throw new Error(`${key} must be a valid http(s) URL.`);
    }

    return value;
  }

  // text / secret — halki validation
  if (key === 'MANUAL_UPI_ID' && value !== '' && /\s/.test(value)) {
    throw new Error('MANUAL_UPI_ID me space nahi ho sakta (jaise yourname@okhdfcbank).');
  }

  if (key === 'VIP_PACK_CURRENCY' && value !== '' && !/^[A-Za-z]{3}$/.test(value)) {
    throw new Error('VIP_PACK_CURRENCY must be a 3-letter code like INR.');
  }

  return value;
}

// ----------------------------------------------------------------------------
// SET VALUES — PUT /api/admin/settings ka core
//
// Semantics (frontend isi contract par bana hai):
// - key absent        → koi change nahi
// - value === null    → panel override clear (server .env fallback wapas)
// - value === ''      → secret: UNCHANGED (blank = purani value rakho)
//                       non-secret: override clear (env fallback)
// - koi aur value     → validate karke save (secret encrypt karke)
// - unknown key       → 400 error (poora request reject)
// ----------------------------------------------------------------------------

export async function setRuntimeValues(inputValues) {
  if (!inputValues || typeof inputValues !== 'object' || Array.isArray(inputValues)) {
    throw new Error('Request body me "values" object bhejein.');
  }

  const keys = Object.keys(inputValues);
  const unknownKeys = keys.filter((k) => !SETTINGS_BY_KEY[k]);

  if (unknownKeys.length > 0) {
    throw new Error(
      `Unknown setting key(s): ${unknownKeys.join(', ')}. Sirf registry wali keys panel se set ho sakti hain.`
    );
  }

  snapshotOriginalEnv();

  const current = loadStore();
  const store = { ...current, values: { ...current.values } };
  const updatedKeys = [];
  const clearedKeys = [];
  const liveAppliedKeys = [];
  const restartRequiredKeys = [];

  for (const key of keys) {
    const def = SETTINGS_BY_KEY[key];
    const raw = inputValues[key];

    // CLEAR override
    if (raw === null) {
      if (key in store.values) {
        delete store.values[key];
        clearedKeys.push(key);
      }
      continue;
    }

    // Blank secret = unchanged (SaaS standard UX)
    if (def.secret && typeof raw === 'string' && raw.trim() === '') {
      continue;
    }

    // Blank non-secret = override clear
    if (!def.secret && typeof raw === 'string' && raw.trim() === '' && def.type !== 'boolean') {
      if (key in store.values) {
        delete store.values[key];
        clearedKeys.push(key);
      }
      continue;
    }

    const normalized = validateAndNormalize(def, raw);

    store.values[key] = def.secret
      ? { value: encryptValue(normalized), encrypted: true }
      : { value: normalized, encrypted: false };

    updatedKeys.push(key);
  }

  if (updatedKeys.length === 0 && clearedKeys.length === 0) {
    return {
      updatedKeys,
      clearedKeys,
      liveAppliedKeys,
      restartRequiredKeys,
      changedKeys: [],
    };
  }

  persistStore(store);
  storeCache = store;

  // Live apply: non-restart keys ko turant process.env me patch karo.
  // Restart-required keys sirf store me rehte hain — boot par apply honge.
  for (const key of [...updatedKeys, ...clearedKeys]) {
    const def = SETTINGS_BY_KEY[key];

    if (def.restartRequired) {
      restartRequiredKeys.push(key);
      continue;
    }

    liveAppliedKeys.push(key);

    if (clearedKeys.includes(key)) {
      const fallback = originalEnvSnapshot[key];
      if (fallback !== undefined) {
        process.env[key] = fallback;
      } else {
        delete process.env[key];
      }
    } else {
      process.env[key] = decodeEntry(store.values[key]) ?? '';
    }
  }

  const changedKeys = [...updatedKeys, ...clearedKeys];

  // Config objects refresh + bot restart listener (index.js me registered)
  notifyChangeListeners({ changedKeys, updatedKeys, clearedKeys });

  return {
    updatedKeys,
    clearedKeys,
    liveAppliedKeys,
    restartRequiredKeys,
    changedKeys,
  };
}

// ----------------------------------------------------------------------------
// ADMIN PAYLOAD — secrets kabhi plaintext nahi jate, sirf masked (last 4)
// ----------------------------------------------------------------------------

function maskSecret(value) {
  if (!value) return '';
  if (value.length <= 4) return '••••';
  return `••••••••${value.slice(-4)}`;
}

export function getSettingsForAdmin() {
  snapshotOriginalEnv();

  const fields = {};

  for (const def of SETTINGS_REGISTRY) {
    const stored = getStoredValue(def.key);
    const hasStored = hasStoredValue(def.key);
    const envValue = getEnvFallbackValue(def.key);

    const effective =
      stored !== null && stored !== '' ? stored : envValue;

    const source = hasStored
      ? 'panel'
      : envValue !== ''
        ? 'env'
        : 'unset';

    fields[def.key] = {
      key: def.key,
      group: def.group,
      label: def.label,
      help: def.help || '',
      type: def.type,
      secret: Boolean(def.secret),
      restartRequired: Boolean(def.restartRequired),
      options: def.options || null,
      placeholder: def.placeholder || '',
      source,
      hasValue: Boolean(effective),
      // Secret ki asal value API response me KABHI nahi jati.
      value: def.secret ? undefined : effective,
      maskedValue: def.secret ? maskSecret(effective) : undefined,
    };
  }

  return {
    fields,
    groups: SETTINGS_GROUPS,
    paymentMethods: PAYMENT_METHODS_META,
    bootstrap: [
      {
        key: 'ADMIN_SECRET_KEY',
        label: 'Admin Secret Key (Panel Login Password)',
        status: process.env.ADMIN_SECRET_KEY ? 'set' : 'not_set',
        help: 'Ye sirf server .env / hosting dashboard se badla ja sakta hai. Panel se change karne par aapka session lock ho jayega aur pehle se saved secrets decrypt nahi honge — isliye ye key jaan-bujh kar locked hai.',
      },
      {
        key: 'SETTINGS_ENCRYPTION_KEY',
        label: 'Settings Encryption Key (Optional)',
        status: process.env.SETTINGS_ENCRYPTION_KEY ? 'set' : 'not_set',
        help: 'Agar set hai to panel me saved saari secret values (bot token, Razorpay secret, Mongo URI...) isi key se encrypt hoti hain. Production me strongly recommended. Ek baar set karke KABHI mat badlein — badla to purani saved secrets dobara daalni padengi. Khaali hai to ADMIN_SECRET_KEY hi encryption ke liye use hoti hai.',
      },
    ],
    storedCount: Object.keys(loadStore().values).length,
    settingsUpdatedAt: loadStore().updatedAt,
  };
}
