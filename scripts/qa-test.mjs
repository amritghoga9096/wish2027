/**
 * ============================================================================
 * WISH2027 — SAFE QA TEST SCRIPT (Phase 4)
 * ============================================================================
 * Ye purani qa-test.mjs ki SAFE replacement hai.
 *
 * PURANI SCRIPT ME KYA KHATRA THA (isliye use dobara mat chalana):
 * - Test 9 demo-confirm ki success expect karta tha (ab backend 410 deta hai).
 * - Tests 7/8 production CMS mutate karte the (spin odds / audio badalna) —
 *   agar script beech me ruk jati to live config toota reh jata.
 * - Status check bina token ke bhejta tha (hamesha 404).
 *
 * IS SCRIPT KE SAFETY GUARDS (fail-closed):
 * 1. Default sirf http://127.0.0.1:4000 (local) par chalti hai.
 * 2. Non-localhost URL ke liye ALLOW_NON_LOCAL_QA=true zaroori hai.
 * 3. Production hosts (wish2027.in) HARD-BLOCKED hain — allow flag se bhi nahi chalegi.
 * 4. Ye script CMS ko KABHI nahi badalti (koi PUT /api/admin/cms nahi,
 *    koi audio upload nahi). Sirf read-only admin endpoints use hote hain.
 * 5. Test orders ka naam "QA-TEST ..." hota hai taaki DB me pehchane jayein.
 *    (Delete endpoint nahi hai — local/staging DB me test orders rehne dein,
 *     ya MongoDB me customerName "QA-TEST" se filter karke manually hata dein.)
 *
 * USAGE:
 *   # Pehle local server chalaye (MongoDB connected ke saath):
 *   npm run server
 *
 *   # Dusre terminal me (optional env vars ke saath):
 *   node scripts/qa-test.mjs
 *
 *   # Admin tests ke liye:
 *   QA_ADMIN_KEY=your_local_admin_secret node scripts/qa-test.mjs
 *
 *   # Telegram initData tests ke liye (test bot token — wahi jo server .env me hai):
 *   QA_TELEGRAM_BOT_TOKEN=123456:ABC... node scripts/qa-test.mjs
 *
 *   # Razorpay webhook valid-signature test ke liye (server ke webhook secret se match):
 *   QA_RAZORPAY_WEBHOOK_SECRET=... node scripts/qa-test.mjs
 *
 *   # Razorpay verify valid-HMAC test ke liye (server ke test key secret se match):
 *   QA_RAZORPAY_KEY_SECRET=... node scripts/qa-test.mjs
 *
 *   # Staging (non-local) par chalane ke liye — production par kabhi nahi:
 *   QA_BASE_URL=https://staging.example.com ALLOW_NON_LOCAL_QA=true node scripts/qa-test.mjs
 *
 * Sirf Node.js 18+ chahiye (global fetch built-in hai). Koi dependency nahi.
 * Exit code: 0 = sab pass/skip, 1 = koi FAIL, 2 = safety guard refusal.
 * ============================================================================
 */

import crypto from 'crypto';

// ----------------------------------------------------------------------------
// Config + Safety Guards
// ----------------------------------------------------------------------------

const BASE_URL = (process.env.QA_BASE_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');

const ADMIN_KEY = (process.env.QA_ADMIN_KEY || '').trim();
const TELEGRAM_BOT_TOKEN = (process.env.QA_TELEGRAM_BOT_TOKEN || '').trim();
const RAZORPAY_WEBHOOK_SECRET = (process.env.QA_RAZORPAY_WEBHOOK_SECRET || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.QA_RAZORPAY_KEY_SECRET || '').trim();
const ALLOW_NON_LOCAL = process.env.ALLOW_NON_LOCAL_QA === 'true';

// Production hosts — in par script kabhi nahi chalegi, chahe allow flag ho.
const HARD_BLOCKED_HOSTS = new Set([
  'wish2027.in',
  'www.wish2027.in',
]);

function isLocalHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.local')
  );
}

let parsedBase;
try {
  parsedBase = new URL(BASE_URL);
} catch {
  console.error(`\n⛔ INVALID QA_BASE_URL: "${BASE_URL}"`);
  process.exit(2);
}

if (HARD_BLOCKED_HOSTS.has(parsedBase.hostname)) {
  console.error(
    `\n⛔ REFUSED: "${parsedBase.hostname}" ek production host hai.\n` +
      '   Ye script sirf local (127.0.0.1) ya alag staging DB par chalao.\n' +
      '   Production par kabhi QA mat chalao — test orders asal DB me ban jayenge.'
  );
  process.exit(2);
}

if (!isLocalHost(parsedBase.hostname) && !ALLOW_NON_LOCAL) {
  console.error(
    `\n⛔ REFUSED: "${parsedBase.hostname}" non-local host hai.\n` +
      '   Staging par chalana hai to pehle confirm karein ki staging ka DB production se ALAG hai,\n' +
      '   phir ALLOW_NON_LOCAL_QA=true lagakar chalaye.'
  );
  process.exit(2);
}

// ----------------------------------------------------------------------------
// Test harness (koi dependency nahi)
// ----------------------------------------------------------------------------

const results = [];
let skipCounter = 0;

class SkipError extends Error {}

function skip(reason) {
  skipCounter += 1;
  throw new SkipError(reason);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`  ✅ PASS  ${name}`);
  } catch (err) {
    if (err instanceof SkipError) {
      results.push({ name, status: 'SKIP', note: err.message });
      console.log(`  ⏭️  SKIP  ${name} — ${err.message}`);
    } else {
      results.push({ name, status: 'FAIL', note: err.message });
      console.log(`  ❌ FAIL  ${name} — ${err.message}`);
    }
  }
}

// ----------------------------------------------------------------------------
// HTTP helper (10s timeout ke saath)
// ----------------------------------------------------------------------------

async function api(method, path, { body, headers = {}, rawBody } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const finalHeaders = { ...headers };
    let payload;

    if (rawBody !== undefined) {
      payload = rawBody;
      if (!finalHeaders['Content-Type']) finalHeaders['Content-Type'] = 'application/json';
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      finalHeaders['Content-Type'] = 'application/json';
    }

    const resp = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: payload,
      signal: controller.signal,
    });

    const text = await resp.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    return { status: resp.status, json, text };
  } finally {
    clearTimeout(timeout);
  }
}

function guestHeaders(token) {
  return token ? { 'x-guest-order-token': token } : {};
}

function adminHeaders(key = ADMIN_KEY) {
  return { 'x-admin-key': key };
}

// Har run ke liye unique prefix — UTR aur order naam isse pehchane jayenge.
const RUN_ID = `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`.toUpperCase();
let utrCounter = 0;

function uniqueUtr() {
  utrCounter += 1;
  // UPI UTR jaisa format: sirf A-Z, 0-9, underscore, hyphen (server regex ^[A-Z0-9_-]{4,100}$)
  return `QATEST${RUN_ID}${String(utrCounter).padStart(2, '0')}`;
}

function qaName(label) {
  return `QA-TEST ${label} ${RUN_ID}`.slice(0, 60);
}

// ----------------------------------------------------------------------------
// Offline signature self-checks (server call nahi — sirf algorithm verify)
// ----------------------------------------------------------------------------

function basePaySignatureSpec(params, secret) {
  // Documented BasePay algorithm (docs ke 3 examples se pehle verify kiya gaya tha):
  // sorted keys, non-empty values, sign/sign_type/signType exclude, &key=secret, MD5 lowercase.
  const filtered = Object.entries(params)
    .filter(
      ([key, value]) =>
        key !== 'sign' &&
        key !== 'sign_type' &&
        key !== 'signType' &&
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ''
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const baseQuery = filtered.map(([k, v]) => `${k}=${v}`).join('&');
  return crypto.createHash('md5').update(`${baseQuery}&key=${secret}`).digest('hex').toLowerCase();
}

function buildTelegramInitData({ botToken, userId, authDateOffsetSeconds = 0, tamperHash = false }) {
  // Official Telegram WebApp verification process (server bhi yahi karta hai).
  const user = { id: userId, first_name: 'QA Test', username: 'qa_test_2027' };
  const authDate = Math.floor(Date.now() / 1000) + authDateOffsetSeconds;

  const params = new URLSearchParams({
    user: JSON.stringify(user),
    auth_date: String(authDate),
  });

  const dataCheckString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  let hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (tamperHash) {
    hash = (hash[0] === 'a' ? 'b' : 'a') + hash.slice(1);
  }

  params.set('hash', hash);
  return params.toString();
}

// ----------------------------------------------------------------------------
// Shared state (guest flow tests ek dusre par nirbhar hain — sequential)
// ----------------------------------------------------------------------------

const state = {
  config: null,
  vipPrice: null,
  order1: null, // approve flow
  order2: null, // reject flow
  order3: null, // approve-without-UTR flow
  adminKeyValid: false,
  razorpayOrder: null,
};

// ----------------------------------------------------------------------------
// Tests
// ----------------------------------------------------------------------------

async function main() {
  console.log('\n============================================================');
  console.log('  WISH2027 — SAFE QA TESTS (Phase 4)');
  console.log('============================================================');
  console.log(`  Base URL        : ${BASE_URL}`);
  console.log(`  Run ID          : ${RUN_ID}`);
  console.log(`  Admin key       : ${ADMIN_KEY ? 'provided' : 'NOT provided (admin tests skip honge)'}`);
  console.log(`  Telegram token  : ${TELEGRAM_BOT_TOKEN ? 'provided' : 'NOT provided (initData tests skip honge)'}`);
  console.log(`  Razorpay secrets: webhook=${RAZORPAY_WEBHOOK_SECRET ? 'yes' : 'no'}, key=${RAZORPAY_KEY_SECRET ? 'yes' : 'no'}`);
  console.log('  CMS mutation    : NONE (ye script CMS kabhi nahi badalti)');
  console.log('============================================================\n');

  // ---- 1. Health + public config -------------------------------------------

  await test('Health endpoint 200 + koi stats/revenue leak nahi', async () => {
    const r = await api('GET', '/api/health');
    assert(r.status === 200, `status ${r.status} mila, 200 chahiye tha`);
    assert(r.json?.ok === true, 'ok:true nahi mila');
    assert(!('stats' in (r.json || {})), 'health me stats leak ho raha hai!');
    assert(!('totalRevenue' in (r.json || {})), 'health me revenue leak ho raha hai!');
  });

  await test('Public config milta hai (paymentMethods ke saath)', async () => {
    const r = await api('GET', '/api/config/public');
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
    assert(r.json.paymentMethods, 'paymentMethods missing hai');
    state.config = r.json;
    state.vipPrice = Number(r.json.vipPack?.price);
    assert(Number.isFinite(state.vipPrice) && state.vipPrice > 0, 'VIP price galat hai');
  });

  await test('Unknown API route par 404 milta hai', async () => {
    const r = await api('GET', `/api/qa-does-not-exist-${RUN_ID}`);
    assert(r.status === 404, `status ${r.status} mila, 404 chahiye tha`);
  });

  // ---- 2. Guest Manual UPI flow --------------------------------------------
  // NOTE: Agar server par Manual UPI disabled hai ya DB connected nahi hai,
  // to ye tests SKIP ho jayenge (FAIL nahi) — wajah saaf likhi aayegi.

  await test('Guest order create (manual_upi) + token + UPI intent milta hai', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: {
        customerName: qaName('Guest Approve Flow'),
        paymentMethod: 'manual_upi',
        plan: 'vip_gold_2027',
      },
    });

    if (r.status === 503) skip('server par DB connected nahi (503) — MongoDB setup karke dobara chalaye');
    if (r.status === 400) skip(`manual UPI server par enabled nahi lagta: ${r.json?.error || r.status}`);

    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
    assert(r.json.orderId, 'orderId nahi mila');
    assert(r.json.guestAccessToken, 'guestAccessToken nahi mila (browser flow tootega)');
    assert(Number(r.json.amount) === state.vipPrice, `amount ${r.json.amount} != config price ${state.vipPrice}`);
    assert(r.json.upiIntentUrl?.includes(r.json.orderId), 'upiIntentUrl me orderId (tr) nahi hai');
    assert(r.json.upiId, 'upiId response me nahi hai');

    state.order1 = { orderId: r.json.orderId, token: r.json.guestAccessToken };
  });

  await test('Status sahi token se milta hai (PENDING, vipUnlocked=false)', async () => {
    if (!state.order1) skip('order1 create nahi hua (pichla test dekhein)');
    const r = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders(state.order1.token),
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
    assert(r.json.status === 'PENDING', `order status ${r.json.status} hai, PENDING chahiye tha`);
    assert(r.json.vipUnlocked === false, 'PENDING order par vipUnlocked true aa gaya!');
  });

  await test('Status bina token ke 404 deta hai', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('GET', `/api/payment/status/${state.order1.orderId}`);
    assert(r.status === 404, `status ${r.status} mila, 404 chahiye tha (token ke bina access band hona chahiye)`);
  });

  await test('Status galat token se 404 deta hai', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders('qa-wrong-token-' + RUN_ID),
    });
    assert(r.status === 404, `status ${r.status} mila, 404 chahiye tha`);
  });

  await test('UTR invalid format par 400 deta hai', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order1.token),
      body: { orderId: state.order1.orderId, utr: 'ab!' },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('UTR galat token se submit nahi hota (400)', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders('qa-wrong-token-' + RUN_ID),
      body: { orderId: state.order1.orderId, utr: uniqueUtr() },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('UTR submit hota hai — lekin VIP tab bhi unlock NAHI hota', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const utr = uniqueUtr();
    state.order1.utr = utr;

    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order1.token),
      body: { orderId: state.order1.orderId, utr },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
    assert(r.json.utrStatus === 'PENDING', `utrStatus ${r.json.utrStatus} hai`);

    // KEY SECURITY CHECK: UTR submit karne se VIP nahi khulna chahiye.
    const s = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders(state.order1.token),
    });
    assert(s.json?.status === 'PENDING', `UTR ke baad status ${s.json?.status} ho gaya (PENDING rehna chahiye tha)`);
    assert(s.json?.vipUnlocked === false, 'UTR submit par hi VIP unlock ho gaya — YE BUG HAI!');
  });

  await test('Ek hi order par dusra UTR submit 400 deta hai (double-submit band)', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order1.token),
      body: { orderId: state.order1.orderId, utr: uniqueUtr() },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('Dusra order banta hai (reject flow ke liye)', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: {
        customerName: qaName('Guest Reject Flow'),
        paymentMethod: 'manual_upi',
        plan: 'vip_gold_2027',
      },
    });
    if (r.status === 503 || r.status === 400) skip(`order create nahi hua (status ${r.status})`);
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
    state.order2 = { orderId: r.json.orderId, token: r.json.guestAccessToken };
  });

  await test('Ek hi UTR dusre order par bhi submit 400 deta hai (duplicate UTR band)', async () => {
    if (!state.order1?.utr) skip('order1 ka UTR pehle record nahi hua');
    if (!state.order2) skip('order2 create nahi hua');
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order2.token),
      body: { orderId: state.order2.orderId, utr: state.order1.utr },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha (duplicate UTR accept ho gaya!)`);
  });

  await test('Dusre order ka token pehle order ka status nahi dekh sakta (404)', async () => {
    if (!state.order1 || !state.order2) skip('order1/order2 create nahi hue');
    const r = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders(state.order2.token),
    });
    assert(r.status === 404, `status ${r.status} mila, 404 chahiye tha`);
  });

  await test('Teesra order banta hai (approve-without-UTR test ke liye)', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: {
        customerName: qaName('No UTR Approve Flow'),
        paymentMethod: 'manual_upi',
        plan: 'vip_gold_2027',
      },
    });
    if (r.status === 503 || r.status === 400) skip(`order create nahi hua (status ${r.status})`);
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
    state.order3 = { orderId: r.json.orderId, token: r.json.guestAccessToken };
  });

  // ---- 3. Validation tests --------------------------------------------------

  await test('Galat plan par 400 milta hai', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: { customerName: qaName('Invalid Plan'), paymentMethod: 'manual_upi', plan: 'hacked_plan' },
    });
    if (r.status === 503) skip('DB connected nahi (503)');
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('Galat payment method par 400 milta hai', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: { customerName: qaName('Invalid Method'), paymentMethod: 'free_vip', plan: 'vip_gold_2027' },
    });
    if (r.status === 503) skip('DB connected nahi (503)');
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('Demo-confirm hamesha 410 deta hai (demo se VIP kabhi nahi)', async () => {
    const r = await api('POST', '/api/payment/demo-confirm', {
      body: { orderId: state.order1?.orderId || 'W27_QA_FAKE' },
    });
    assert(r.status === 410, `status ${r.status} mila, 410 chahiye tha`);
    assert(r.json?.success === false, 'demo-confirm success:true nahi dena chahiye');
  });

  await test('BasePay ₹19 par 400 deta hai (minimum ₹100, BasePay disabled)', async () => {
    if (state.vipPrice !== null && state.vipPrice >= 100) {
      skip(`VIP price ₹${state.vipPrice} hai (>=100) — ye test sirf ₹19 setup par valid hai`);
    }
    const r = await api('POST', '/api/payment/create-order', {
      body: { customerName: qaName('BasePay Block'), paymentMethod: 'basepay', plan: 'vip_gold_2027' },
    });
    if (r.status === 503) skip('DB connected nahi (503)');
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
    assert(
      String(r.json?.error || '').includes('100'),
      `error message me minimum amount ka zikr nahi: "${r.json?.error}"`
    );
  });

  await test('BasePay webhook galat signature par 400 deta hai', async () => {
    const form = new URLSearchParams({
      mchId: 'QA_FAKE_MERCHANT',
      mchOrderNo: 'W27_QA_FAKE',
      tradeResult: '1',
      oriAmount: '19.00',
      amount: '19.00',
      sign: '0'.repeat(32),
      signType: 'MD5',
    });
    const r = await api('POST', '/api/payment/webhook', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      rawBody: form.toString(),
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha (galat sign accept ho gaya!)`);
  });

  await test('BasePay signature algorithm self-check (offline, documented rules)', async () => {
    const secret = 'qa-test-secret-not-real';
    const params = {
      version: '1.0',
      mch_id: '10001',
      mch_order_no: 'W27_QA_001',
      trade_amount: '19.00',
      goods_name: 'Wish2027 VIP',
      sign_type: 'MD5',
      sign: 'should-be-excluded',
      empty_field: '',
    };

    const sig1 = basePaySignatureSpec(params, secret);
    const sig2 = basePaySignatureSpec({ ...params }, secret);

    assert(/^[a-f0-9]{32}$/.test(sig1), 'signature 32-char lowercase hex nahi hai');
    assert(sig1 === sig2, 'signature deterministic nahi hai (har baar alag aa raha hai)');

    // sign / sign_type / khaali field badalne se signature NAHI badalna chahiye (exclude rules).
    const sig3 = basePaySignatureSpec(
      { ...params, sign: 'totally-different', empty_field: '   ' },
      secret
    );
    assert(sig1 === sig3, 'excluded fields (sign/empty) se signature badal gaya — algorithm galat hai');

    // Asal data badalne se signature BADALNA chahiye (tamper detection).
    const sig4 = basePaySignatureSpec({ ...params, trade_amount: '1.00' }, secret);
    assert(sig1 !== sig4, 'amount badalne par bhi signature wahi hai — tamper pakda nahi jayega!');
  });

  // ---- 4. Admin auth + approve/reject ---------------------------------------
  // NOTE: Ye tests sirf tab chalte hain jab QA_ADMIN_KEY diya ho.
  // CMS kabhi mutate nahi hota — sirf overview (GET) aur order approve/reject.

  await test('Admin bina key ke 401 deta hai', async () => {
    const r = await api('GET', '/api/admin/overview');
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha`);
  });

  await test('Admin galat key se 401 deta hai', async () => {
    const r = await api('GET', '/api/admin/overview', {
      headers: adminHeaders('qa-wrong-admin-key-' + RUN_ID),
    });
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha`);
  });

  await test('Admin query-string (?key=) accept NAHI karta — sirf header', async () => {
    if (!ADMIN_KEY) skip('QA_ADMIN_KEY diya hi nahi gaya');
    const r = await api('GET', `/api/admin/overview?key=${encodeURIComponent(ADMIN_KEY)}`);
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha (?key= leak rokna zaroori hai)`);
  });

  await test('Admin sahi key se overview milta hai (aur secrets strip hote hain)', async () => {
    if (!ADMIN_KEY) skip('QA_ADMIN_KEY diya hi nahi gaya');
    const r = await api('GET', '/api/admin/overview', { headers: adminHeaders() });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
    state.adminKeyValid = true;

    const allOrders = [...(r.json.recentOrders || []), ...(r.json.pendingOrders || [])];
    for (const o of allOrders) {
      assert(!('guestAccessTokenHash' in o), `order ${o.orderId} me guestAccessTokenHash leak ho raha hai!`);
    }
  });

  await test('Approve bina UTR ke FAIL hota hai (400) — UTR zaroori hai', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi (pichle tests dekhein)');
    if (!state.order3) skip('order3 create nahi hua');

    const r = await api('POST', `/api/admin/orders/${state.order3.orderId}/approve`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test' },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha (bina UTR approve ho gaya!)`);

    // Aur order abhi bhi PENDING hi hona chahiye.
    const s = await api('GET', `/api/payment/status/${state.order3.orderId}`, {
      headers: guestHeaders(state.order3.token),
    });
    assert(s.json?.status === 'PENDING' && s.json?.vipUnlocked === false, 'bina UTR wala order PENDING nahi raha!');
  });

  await test('Approve sahi UTR wale order ko PAID karta hai + VIP unlock', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi');
    if (!state.order1) skip('order1 create nahi hua');

    const r = await api('POST', `/api/admin/orders/${state.order1.orderId}/approve`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test' },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);

    const s = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders(state.order1.token),
    });
    assert(s.json?.status === 'PAID', `status ${s.json?.status} hai, PAID chahiye tha`);
    assert(s.json?.vipUnlocked === true, 'PAID order par vipUnlocked true nahi hai');
  });

  await test('Double-approve idempotent hai (dubara approve par bhi PAID hi rehta hai)', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi');
    if (!state.order1) skip('order1 create nahi hua');

    const r = await api('POST', `/api/admin/orders/${state.order1.orderId}/approve`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test' },
    });
    assert(r.status === 200, `status ${r.status} mila — server retry-approve ko 200 dena chahiye (idempotent)`);

    const s = await api('GET', `/api/payment/status/${state.order1.orderId}`, {
      headers: guestHeaders(state.order1.token),
    });
    assert(s.json?.status === 'PAID' && s.json?.vipUnlocked === true, 'double-approve ke baad order PAID nahi raha!');
  });

  await test('PAID order ka UTR dobara submit 400 deta hai', async () => {
    if (!state.order1) skip('order1 create nahi hua');
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order1.token),
      body: { orderId: state.order1.orderId, utr: uniqueUtr() },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('Reject flow: pehle order2 par UTR submit hota hai', async () => {
    if (!state.order2) skip('order2 create nahi hua');
    const utr = uniqueUtr();
    state.order2.utr = utr;
    const r = await api('POST', '/api/payment/submit-utr', {
      headers: guestHeaders(state.order2.token),
      body: { orderId: state.order2.orderId, utr },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
  });

  await test('Reject bina/short reason ke 400 deta hai', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi');
    if (!state.order2) skip('order2 create nahi hua');
    const r = await api('POST', `/api/admin/orders/${state.order2.orderId}/reject`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test', reason: 'x' },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  await test('Reject sahi reason se REJECTED karta hai — VIP nahi khulta', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi');
    if (!state.order2) skip('order2 create nahi hua');

    const reason = 'QA-TEST: UTR verification failed (test)';
    const r = await api('POST', `/api/admin/orders/${state.order2.orderId}/reject`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test', reason },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);

    const s = await api('GET', `/api/payment/status/${state.order2.orderId}`, {
      headers: guestHeaders(state.order2.token),
    });
    assert(s.json?.status === 'REJECTED', `status ${s.json?.status} hai, REJECTED chahiye tha`);
    assert(s.json?.vipUnlocked === false, 'REJECTED order par VIP unlock ho gaya!');
    assert(s.json?.rejectionReason === reason, 'rejectionReason status me wapas nahi aaya');
  });

  await test('REJECTED order approve nahi hota (400)', async () => {
    if (!state.adminKeyValid) skip('admin key valid nahi');
    if (!state.order2) skip('order2 create nahi hua');
    const r = await api('POST', `/api/admin/orders/${state.order2.orderId}/approve`, {
      headers: adminHeaders(),
      body: { reviewedBy: 'qa-test' },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha`);
  });

  // ---- 5. Spin tests (CMS read-only check ke saath) --------------------------
  // Purani script CMS badalti thi — ye script SIRF padhti hai.
  // Admin CMS se 0% wale slices pehchante hain, phir spins karke dekhte hain
  // ki 0% wali slice kabhi pick nahi hoti. winChance public me strip hota hai,
  // isliye 0% list admin CMS se hi mil sakti hai.

  await test('Spin basic kaam karta hai + winChance public me leak nahi hota', async () => {
    const r = await api('POST', '/api/spin/play', {
      body: { playerName: qaName('Spin') },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
    assert(Number.isInteger(r.json.pickedIndex) && r.json.pickedIndex >= 0, 'pickedIndex galat hai');
    assert(r.json.reward, 'reward object nahi mila');
    assert(!('winChance' in r.json.reward), 'spin response me winChance leak ho raha hai!');
  });

  await test('Spin: 0% wali slice kabhi nahi jeet ti (12 spins)', async () => {
    if (!state.adminKeyValid) {
      skip('0% slices dekhne ke liye admin CMS chahiye (QA_ADMIN_KEY dein) — CMS mutate kiye bina yehi sahi tareeka hai');
    }

    const cmsResp = await api('GET', '/api/admin/cms', { headers: adminHeaders() });
    assert(cmsResp.status === 200 && cmsResp.json?.success, `CMS status ${cmsResp.status}`);

    const rewards = cmsResp.json.cms?.spinRewards || [];
    const zeroWeightIds = new Set(
      rewards.filter((s) => !(Number(s.winChance) > 0)).map((s) => s.id)
    );
    const totalWeight = rewards.reduce((sum, s) => sum + Math.max(0, Number(s.winChance) || 0), 0);

    if (zeroWeightIds.size === 0) skip('CMS me koi 0% slice configured nahi hai');
    if (totalWeight <= 0) {
      skip('SAARI slices 0% hain — server ka fallback pehli non-real slice deta hai (owner ko CMS check karna chahiye)');
    }

    for (let i = 0; i < 12; i += 1) {
      const r = await api('POST', '/api/spin/play', { body: { playerName: qaName('Spin Zero Check') } });
      assert(r.status === 200 && r.json?.success, `spin #${i + 1} fail: status ${r.status}`);
      assert(
        !zeroWeightIds.has(r.json.reward?.id),
        `spin #${i + 1} me 0% wali slice jeet gayi: ${r.json.reward?.id} (${r.json.reward?.label}) — YE BUG HAI!`
      );
    }
  });

  await test('Spin: body wala telegramId spoof response ko farq nahi deta', async () => {
    // Server body telegramId IGNORE karta hai (sirf verified initData maanta hai).
    // Yahan sirf itna check karte hain ki spoofed body ke saath bhi response
    // normal guest spin jaisa aata hai (koi identity leak/echo nahi).
    const r = await api('POST', '/api/spin/play', {
      body: { playerName: qaName('Spin Spoof'), telegramId: '999000111' },
    });
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
    assert(!('telegramId' in r.json), 'spin response me telegramId echo ho raha hai');
  });

  // ---- 6. Telegram initData tests -------------------------------------------
  // QA_TELEGRAM_BOT_TOKEN wahi test-bot token hona chahiye jo server .env me hai.
  // Galat token doge to "valid" test FAIL hoga — sahi token doge to sab pass.

  const TG_TEST_USER_ID = '999000111';

  await test('Telegram user endpoint bina initData ke 401 deta hai', async () => {
    const r = await api('GET', `/api/telegram/user/${TG_TEST_USER_ID}`);
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha`);
  });

  await test('Telegram valid initData se apna status milta hai (200)', async () => {
    if (!TELEGRAM_BOT_TOKEN) skip('QA_TELEGRAM_BOT_TOKEN diya hi nahi gaya');
    const initData = buildTelegramInitData({ botToken: TELEGRAM_BOT_TOKEN, userId: TG_TEST_USER_ID });
    const r = await api('GET', `/api/telegram/user/${TG_TEST_USER_ID}`, {
      headers: { 'x-telegram-init-data': initData },
    });
    assert(r.status === 200, `status ${r.status} — bot token server se match nahi kar raha hoga`);
    assert('isVip' in r.json, 'response me isVip field nahi hai');
  });

  await test('Telegram valid initData dusre user ka status NAHI de sakta (401)', async () => {
    if (!TELEGRAM_BOT_TOKEN) skip('QA_TELEGRAM_BOT_TOKEN diya hi nahi gaya');
    const initData = buildTelegramInitData({ botToken: TELEGRAM_BOT_TOKEN, userId: TG_TEST_USER_ID });
    const r = await api('GET', '/api/telegram/user/888000222', {
      headers: { 'x-telegram-init-data': initData },
    });
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha (dusre ka status leak ho gaya!)`);
  });

  await test('Telegram tampered hash 401 deta hai', async () => {
    if (!TELEGRAM_BOT_TOKEN) skip('QA_TELEGRAM_BOT_TOKEN diya hi nahi gaya');
    const initData = buildTelegramInitData({
      botToken: TELEGRAM_BOT_TOKEN,
      userId: TG_TEST_USER_ID,
      tamperHash: true,
    });
    const r = await api('GET', `/api/telegram/user/${TG_TEST_USER_ID}`, {
      headers: { 'x-telegram-init-data': initData },
    });
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha (tampered hash accept ho gaya!)`);
  });

  await test('Telegram expired initData (25 ghante purana) 401 deta hai', async () => {
    if (!TELEGRAM_BOT_TOKEN) skip('QA_TELEGRAM_BOT_TOKEN diya hi nahi gaya');
    const initData = buildTelegramInitData({
      botToken: TELEGRAM_BOT_TOKEN,
      userId: TG_TEST_USER_ID,
      authDateOffsetSeconds: -(25 * 60 * 60), // 25 ghante pehle — 24h limit cross
    });
    const r = await api('GET', `/api/telegram/user/${TG_TEST_USER_ID}`, {
      headers: { 'x-telegram-init-data': initData },
    });
    assert(r.status === 401, `status ${r.status} mila, 401 chahiye tha (expired initData accept ho gaya!)`);
  });

  // ---- 7. Razorpay tests -----------------------------------------------------
  // Ye tests sirf tab meaningful hain jab server par Razorpay TEST keys configured hon.
  // Server 503 de to SKIP (FAIL nahi). Live keys wale server par ye script mat chalao —
  // upar production guard hai, lekin staging par bhi hamesha test keys use karein.

  await test('Razorpay order create hota hai (ya 503 par SKIP)', async () => {
    const r = await api('POST', '/api/payment/create-order', {
      body: {
        customerName: qaName('Razorpay Test'),
        paymentMethod: 'razorpay',
        plan: 'vip_gold_2027',
      },
    });
    if (r.status === 503) skip('server par Razorpay configured nahi hai (503)');
    if (r.status === 400) skip(`Razorpay order nahi bana: ${r.json?.error || r.status}`);
    assert(r.status === 200 && r.json?.success, `status ${r.status}: ${r.json?.error || ''}`);
    assert(r.json.razorpayOrderId, 'razorpayOrderId nahi mila');
    assert(r.json.keyId, 'keyId response me nahi hai (checkout nahi khulega)');
    assert(!('keySecret' in r.json), 'keySecret LEAK ho raha hai response me!');
    state.razorpayOrder = {
      orderId: r.json.orderId,
      razorpayOrderId: r.json.razorpayOrderId,
      token: r.json.guestAccessToken,
    };
  });

  await test('Razorpay verify galat signature par 400 deta hai (VIP nahi khulta)', async () => {
    if (!state.razorpayOrder) skip('Razorpay order create nahi hua (pichla test dekhein)');
    const r = await api('POST', '/api/payment/razorpay/verify', {
      headers: guestHeaders(state.razorpayOrder.token),
      body: {
        orderId: state.razorpayOrder.orderId,
        razorpay_order_id: state.razorpayOrder.razorpayOrderId,
        razorpay_payment_id: 'pay_QATESTFAKE',
        razorpay_signature: '0'.repeat(64),
      },
    });
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha (galat signature accept ho gaya!)`);

    const s = await api('GET', `/api/payment/status/${state.razorpayOrder.orderId}`, {
      headers: guestHeaders(state.razorpayOrder.token),
    });
    assert(s.json?.vipUnlocked === false, 'galat signature ke baad VIP unlock ho gaya!');
  });

  await test('Razorpay verify sahi-HMAC lekin nakli payment par PAID NAHI karta', async () => {
    if (!state.razorpayOrder) skip('Razorpay order create nahi hua');
    if (!RAZORPAY_KEY_SECRET) {
      skip('QA_RAZORPAY_KEY_SECRET diya hi nahi gaya (server ke test key secret se match karna chahiye)');
    }

    const paymentId = 'pay_QATESTFAKE';
    const signature = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${state.razorpayOrder.razorpayOrderId}|${paymentId}`)
      .digest('hex');

    const r = await api('POST', '/api/payment/razorpay/verify', {
      headers: guestHeaders(state.razorpayOrder.token),
      body: {
        orderId: state.razorpayOrder.orderId,
        razorpay_order_id: state.razorpayOrder.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      },
    });

    // Nakli payment_id ka fetch Razorpay fail karega -> server 502 dega aur PENDING rakhega.
    // Agar 400 signature-fail aaye to matlab QA_RAZORPAY_KEY_SECRET server se match nahi karta.
    assert(
      r.status === 502,
      `status ${r.status} mila, 502 chahiye tha (ya secret mismatch hai, ya — sabse khatarnak — nakli payment PAID ho gaya)`
    );

    const s = await api('GET', `/api/payment/status/${state.razorpayOrder.orderId}`, {
      headers: guestHeaders(state.razorpayOrder.token),
    });
    assert(s.json?.status === 'PENDING' && s.json?.vipUnlocked === false, 'nakli payment se order PAID ho gaya!');
  });

  await test('Razorpay webhook galat signature par 400 deta hai', async () => {
    const rawBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_QATESTFAKE',
            order_id: 'order_QATESTFAKE',
            amount: 1900,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    });

    const r = await api('POST', '/api/payment/razorpay/webhook', {
      headers: { 'x-razorpay-signature': '0'.repeat(64) },
      rawBody,
    });

    if (r.status === 503) skip('server par Razorpay/webhook configured nahi hai (503)');
    assert(r.status === 400, `status ${r.status} mila, 400 chahiye tha (galat webhook signature accept ho gaya!)`);
  });

  await test('Razorpay webhook sahi signature + nakli order par 404 (signature pass, order nahi mila)', async () => {
    if (!RAZORPAY_WEBHOOK_SECRET) skip('QA_RAZORPAY_WEBHOOK_SECRET diya hi nahi gaya');
    if (!state.razorpayOrder) skip('pehle Razorpay order wala test dekhein (503 par webhook bhi skip hoga)');

    const rawBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_QATESTFAKE',
            order_id: 'order_QATESTFAKE_NOMATCH',
            amount: 1900,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    });

    const signature = crypto
      .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    const r = await api('POST', '/api/payment/razorpay/webhook', {
      headers: { 'x-razorpay-signature': signature },
      rawBody,
    });

    if (r.status === 503) skip('server par Razorpay configured nahi hai (503)');
    assert(
      r.status === 404,
      `status ${r.status} mila, 404 chahiye tha — agar 400 aaya to QA_RAZORPAY_WEBHOOK_SECRET server se match nahi karta`
    );
  });

  // ---- 8. Metrics (harmless) --------------------------------------------------

  await test('Metrics event accept hota hai', async () => {
    const r = await api('POST', '/api/metrics/event', { body: { type: 'rewarded_ad' } });
    assert(r.status === 200 && r.json?.success, `status ${r.status}`);
  });

  // ---- Summary ----------------------------------------------------------------

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL');
  const skipped = results.filter((r) => r.status === 'SKIP').length;

  console.log('\n============================================================');
  console.log(`  RESULT: ${passed} PASS | ${failed.length} FAIL | ${skipped} SKIP`);
  console.log('============================================================');

  if (failed.length > 0) {
    console.log('\n❌ FAIL hue tests:');
    for (const f of failed) {
      console.log(`   - ${f.name}\n     ${f.note}`);
    }
  }

  if (skipped > 0) {
    console.log('\n⏭️  SKIP hue tests (env vars dene se ye bhi chalenge — upar header dekhein):');
    for (const s of results.filter((r) => r.status === 'SKIP')) {
      console.log(`   - ${s.name} — ${s.note}`);
    }
  }

  console.log('\n📌 Dhyaan dein:');
  console.log('   - Is run ke test orders DB me "QA-TEST" naam se milenge (Run ID: ' + RUN_ID + ')');
  console.log('   - Ye script CMS ko bilkul nahi badalti — spin odds/audio sab safe hain.');
  console.log('   - Production par ye script kabhi mat chalana (guard ise rokega).');
  console.log('');

  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('\n⛔ Script unexpected error se ruki:', err?.message || err);
  console.log('   Server chal raha hai? (npm run server) — aur Base URL sahi hai? ' + BASE_URL);
  process.exit(1);
});
