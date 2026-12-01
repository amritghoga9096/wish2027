/**
 * Wish2027 — Full-Stack Automated QA & Verification Suite
 * Run anytime: node scripts/qa-test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildSweetNewYearMessage } from '../src/utils/whatsappShare.js';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:4000';
const ADMIN_KEY = process.env.ADMIN_SECRET_KEY || 'wish2027_dev_admin';

const results = [];
async function runTest(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - t0, detail: detail || 'OK' });
    console.log(`✅ PASS | ${name} (${Date.now() - t0}ms)${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', ms: Date.now() - t0, detail: err.message });
    console.error(`❌ FAIL | ${name} — ${err.message}`);
  }
}

async function main() {
  console.log(`\n🚀 Running Wish2027 Full Automated QA Suite against ${BASE}\n`);

  // 1. Pages & Studio WebP Assets
  await runTest('1. Frontend Routes (/ & /admin) + WebP Studio Assets', async () => {
    const [home, admin, gift, vip, banner] = await Promise.all([
      fetch(`${BASE}/`),
      fetch(`${BASE}/admin`),
      fetch(`${BASE}/assets/hero-gift-2027.webp`),
      fetch(`${BASE}/assets/vip-gold-badge.webp`),
      fetch(`${BASE}/assets/app-open-banner.webp`),
    ]);
    assert.equal(home.status, 200);
    assert.equal(admin.status, 200);
    assert.equal(gift.status, 200);
    assert.equal(vip.status, 200);
    assert.equal(banner.status, 200);
    const html = await home.text();
    assert.ok(html.includes('id="root"'));
    return 'All 5 routes/assets returned HTTP 200';
  });

  // 2. Zero Secret Leakage Audit in src/ and dist/
  await runTest('2. Security Audit — Zero Default Keys / Secrets in src/ & dist/', async () => {
    const forbidden = ['wish2027_dev_admin', 'Default dev key', 'PAYMENT_MERCHANT_SECRET'];
    const walk = (dir) => {
      let files = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) files = files.concat(walk(full));
        else if (/\.(js|jsx|css|html)$/.test(entry.name)) files.push(full);
      }
      return files;
    };
    const allFiles = [...walk('src'), ...walk('dist')];
    for (const f of allFiles) {
      const content = fs.readFileSync(f, 'utf8');
      for (const word of forbidden) {
        assert.ok(!content.includes(word), `Forbidden secret string "${word}" found in ${f}`);
      }
    }
    return `Scanned ${allFiles.length} frontend/build files — 0 secrets leaked`;
  });

  // 3. Health Check API
  await runTest('3. API Health Check (/api/health)', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    return `db=${data.database}, payment=${data.paymentMode}`;
  });

  // 4. Public Config & CMS Strips Private winChance
  await runTest('4. Public Config & CMS Strips Private winChance Odds', async () => {
    const res = await fetch(`${BASE}/api/config/public`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.cms.spinRewards.length >= 6);
    const leaked = data.cms.spinRewards.some((r) => 'winChance' in r);
    assert.equal(leaked, false, 'winChance leaked in public CMS!');
    return `${data.cms.spinRewards.length} slices loaded, winChance strictly hidden`;
  });

  // 5. Admin Authentication Guard (401 without key)
  await runTest('5. Admin Security Guard (401 Unauthorized without valid key)', async () => {
    const [r1, r2] = await Promise.all([
      fetch(`${BASE}/api/admin/overview`),
      fetch(`${BASE}/api/admin/cms`, { headers: { 'x-admin-key': 'wrong_password' } }),
    ]);
    assert.equal(r1.status, 401);
    assert.equal(r2.status, 401);
    return 'Unauthenticated & wrong-key requests properly rejected with 401';
  });

  // 6. 100-Roll Spin Engine Strict 0% Real Prize Verification
  await runTest('6. Spin Engine — 100 Rolls Strictly Enforce 0% Real Prize Never Wins', async () => {
    let realPrizeWins = 0;
    const dist = {};
    for (let i = 0; i < 100; i++) {
      const resp = await fetch(`${BASE}/api/spin/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: `QA_User_${i}` }),
      });
      const data = await resp.json();
      assert.equal(data.success, true);
      if (data.reward?.isRealPrize) realPrizeWins++;
      dist[data.reward.id] = (dist[data.reward.id] || 0) + 1;
    }
    assert.equal(realPrizeWins, 0, 'A 0% chance real prize won!');
    return `100/100 rolls honest — 0 real prize wins (${JSON.stringify(dist)})`;
  });

  // 7. Real Prize Claim Flow (Temporarily set 100% on real prize -> Verify Claim Code -> Restore!)
  await runTest('7. Real Prize Win -> Verified CLAIM-2027-XXXXXX + Telegram Bot Claim Flow', async () => {
    const orig = (
      await (await fetch(`${BASE}/api/admin/cms`, { headers: { 'x-admin-key': ADMIN_KEY } })).json()
    ).cms;

    const testSlices = orig.spinRewards.map((s) => ({
      ...s,
      winChance: s.isRealPrize && s.id === 'iphone_jackpot' ? 100 : 0,
    }));

    const upd = await fetch(`${BASE}/api/admin/cms`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
      body: JSON.stringify({ spinRewards: testSlices }),
    });
    assert.equal(upd.status, 200);

    const spinRes = await (
      await fetch(`${BASE}/api/spin/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: 'Lucky Winner' }),
      })
    ).json();

    // Immediately restore original spinRewards!
    await fetch(`${BASE}/api/admin/cms`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
      body: JSON.stringify({ spinRewards: orig.spinRewards }),
    });

    assert.equal(spinRes.reward.isRealPrize, true);
    assert.ok(/^CLAIM-2027-[A-Z0-9]+$/.test(spinRes.claimCode), `Bad claim code: ${spinRes.claimCode}`);
    return `Generated verified claimCode=${spinRes.claimCode} & restored original 0% odds`;
  });

  // 8. Admin Custom Audio Upload API
  await runTest('8. Admin Custom Audio Upload API (/api/admin/upload-audio)', async () => {
    const resp = await fetch(`${BASE}/api/admin/upload-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
      body: JSON.stringify({
        dataUrl: 'data:audio/mpeg;base64,SUQzAwAAAAAA',
        fileName: 'qa-test.mp3',
      }),
    });
    const data = await resp.json();
    assert.equal(resp.status, 200);
    assert.equal(data.success, true);
    assert.ok(data.audioUrl?.startsWith('/assets/custom-audio.'));

    // Cleanup test audio reset
    await fetch(`${BASE}/api/admin/cms`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
      body: JSON.stringify({ audio: { enabled: true, url: '', loop: true, volume: 0.45 } }),
    });
    return `Uploaded & persisted at ${data.audioUrl}`;
  });

  // 9. Payment Flow (Create Order + Demo Confirm + VIP Status Verification)
  await runTest('9. Payment Checkout -> Order Creation -> VIP Unlock Verification', async () => {
    const createRes = await (
      await fetch(`${BASE}/api/payment/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerName: 'QA Buyer', customerPhone: '9876543210' }),
      })
    ).json();
    assert.equal(createRes.success, true);
    assert.ok(createRes.orderId);

    const confirmRes = await (
      await fetch(`${BASE}/api/payment/demo-confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: createRes.orderId }),
      })
    ).json();
    assert.equal(confirmRes.success, true);

    const statusRes = await (await fetch(`${BASE}/api/payment/status/${createRes.orderId}`)).json();
    assert.equal(statusRes.vipUnlocked, true);
    return `orderId=${createRes.orderId} confirmed PAID & vipUnlocked=true`;
  });

  // 10. Payment Gateway Signature Diagnostic
  await runTest('10. Payment Gateway MD5/HMAC Signature Diagnostic', async () => {
    const resp = await fetch(`${BASE}/api/admin/payment/test-signature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_KEY },
      body: JSON.stringify({ customerName: 'QA PG Test' }),
    });
    const data = await resp.json();
    assert.equal(resp.status, 200);
    assert.equal(data.success, true);
    assert.ok(data.debug?.signature?.length >= 32);
    return `${data.debug.signType} signature generated (${data.debug.signature.slice(0, 12)}...)`;
  });

  // 11. Monetization Metrics Tracking + Admin Overview
  await runTest('11. Monetization Tracking (Smartlink / Rewarded Ad / Affiliate) + Admin Overview', async () => {
    for (const ev of ['smartlink_click', 'rewarded_ad', 'affiliate_click', 'app_open_ad_view']) {
      const r = await fetch(`${BASE}/api/metrics/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: ev }),
      });
      assert.equal(r.status, 200);
    }
    const ov = await (
      await fetch(`${BASE}/api/admin/overview`, { headers: { 'x-admin-key': ADMIN_KEY } })
    ).json();
    assert.equal(ov.success, true);
    assert.ok(ov.stats.smartlinkClicks >= 1);
    assert.ok(ov.stats.luckySpins >= 100);
    return `smartlink=${ov.stats.smartlinkClicks}, spins=${ov.stats.luckySpins}, paidOrders=${ov.stats.paidOrdersCount}`;
  });

  // 12. Multi-Language Pyaara Share Message + Link Generator (All 8 Languages)
  await runTest('12. Universal Share — All 8 Indian Languages Sweet Msg + Personal Link', async () => {
    const langs = ['hinglish', 'hi', 'en', 'pa', 'mr', 'gu', 'ta', 'te'];
    for (const l of langs) {
      const msg = buildSweetNewYearMessage({
        senderName: 'Rohan',
        lang: l,
        shareUrl: `https://wish2027.in/?n=Rohan&lang=${l}`,
      });
      assert.ok(msg.includes('Rohan'), `Missing sender name for ${l}`);
      assert.ok(msg.includes(`https://wish2027.in/?n=Rohan&lang=${l}`), `Missing link for ${l}`);
    }
    return 'All 8 languages generate heartfelt message + sender name + personal link';
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n========================================`);
  console.log(`📊 QA SUMMARY: ${passed}/${results.length} PASSED | ${failed} FAILED`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

main();
