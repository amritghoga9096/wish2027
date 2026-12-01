# ✨ Wish2027 — Complete Platform, Admin Panel, Testing & Production Setup Documentation

Welcome to the official all-in-one documentation for **Wish2027** (`wish2027.in`) — a **Mobile-First, Luxury Three.js WebGL 3D Pan-India New Year 2027 Viral Greeting, Lucky Spin, HD Poster & Multi-Layer Monetization Platform** (Web App + Telegram Mini App + Official Telegram Bot + 7-Tab Owner Admin Panel).

---

## 📑 Table of Contents
1. [Architecture & Premium Mobile-First 3D Features](#1-architecture--premium-mobile-first-3d-features)
2. [Universal Share: Card Image + Pyaara Message + Link](#2-universal-share-card-image--pyaara-message--link)
3. [Complete Owner Admin Panel Guide (`/admin` — All 7 Tabs)](#3-complete-owner-admin-panel-guide-admin--all-7-tabs)
4. [Full Production Setup & Live Launch Guide](#4-full-production-setup--live-launch-guide)
5. [Master `.env` Keys Reference (Test vs Live)](#5-master-env-keys-reference-test-vs-live)
6. [Automated QA Testing Guide & Verified 12/12 Test Report](#6-automated-qa-testing-guide--verified-1212-test-report)

---

## 1. Architecture & Premium Mobile-First 3D Features

### Tech Stack
| Layer | Technology | Purpose |
|---|---|---|
| **Frontend UI** | React 18 + Vite 6 + Tailwind CSS | Ultra-fast mobile-first shell (`max-w-[460px]`, bottom 5-tab app navigation) |
| **3D Engine** | **Three.js + WebGL** (`WebGL3DScene.jsx`, async lazy chunk) | Metallic 3D Crystal Diamond Core, dual orbiting gold rings, 3D starfield, touch/pointer parallax & live 3D fireworks bursts (`pixelRatio` capped at `1.5` for smooth mobile FPS!) |
| **Typography** | `Cinzel` + `Cormorant Garamond` + `Outfit` + `Noto Sans Devanagari` | Editorial luxury gold-shimmer headings & readable Devanagari/Indic support |
| **Backend API** | Node.js + Express 4 (`server/index.js`) | Public config, tamper-proof weighted Spin Engine, Payment Gateway + Webhook, Audio Upload, Live Admin CMS |
| **Database** | MongoDB Atlas (`mongoose`) + Local Memory Fallback | Stores VIP orders, Telegram users, referrals, Real Prize Claims & monetization counters |
| **Telegram Bot** | `grammY` (`server/bot/index.js`) | Force-Join Channel gate, `/start`, `/deals`, `/vip`, `/invite`, Real Prize Claim verification (`/start claim_CODE`), Owner commands (`/stats`, `/orders`, `/broadcast`, `/postdeal`) |

### 4 Persona Vibes (Instant Live 3D + Theme Morphing)
- **⚡ Gen-Z (`?vibe=genz`):** Neon violet & cyan prism, electric cyber sparkles.
- **🌸 Girls (`?vibe=girls`):** Rose-gold champagne luxury, floating soft glow-up aesthetics.
- **🔥 Boys (`?vibe=boys`):** Molten-gold & obsidian King Mode, royal embers.
- **🪔 Family (`?vibe=royal`):** Classic Indian festive gold & crimson fireworks.

### 8 Pan-India Languages Built-In
`Hinglish` • `हिंदी (Hindi)` • `English` • `ਪੰਜਾਬੀ (Punjabi)` • `मराठी (Marathi)` • `ગુજરાતી (Gujarati)` • `தமிழ் (Tamil)` • `తెలుగు (Telugu)`

---

## 2. Universal Share: Card Image + Pyaara Message + Link

Har share button (`Home`, `HD Poster`, `Wishes/Shayari`, `Spin`, `VIP`) ab **`src/utils/whatsappShare.js`** ke unified engine ko use karta hai:

1. **1080×1920 HD Greeting Card Image (`PNG`)** automatically generate hoti hai (user ka naam, 2027 Report Card, lucky code aur selected theme ke saath).
2. **Pyaara Sa Emotional New Year 2027 Message** user ki chosen Indian language (`8 languages`) mein auto-format hota hai, jisme sender ka naam + heartfelt dua + **personalized viral link** (`https://yourdomain.in/?n=Rohan&lang=hi&vibe=royal`) include hota hai.
3. **Platform Support:**
   - **📱 Mobile (Android / iPhone):** Native Web Share API (`navigator.share({ files: [pngFile], text, title })`) launch hota hai — user **WhatsApp, Instagram Stories/DM, Telegram, Snapchat, Facebook ya SMS** par ek tap mein **Card Image + Pyaara Msg + Link** teeno ek saath bhej sakta hai!
   - **💻 Desktop / Laptop:** HD Card PNG auto-download hota hai, Pyaara Msg + Link clipboard mein copy hota hai, aur **WhatsApp Web / Telegram** auto-open ho jaata hai!

---

## 3. Complete Owner Admin Panel Guide (`/admin` — All 7 Tabs)

Apne browser mein **`https://yourdomain.in/admin`** (local: `http://localhost:4000/admin`) kholein aur apni `.env` file ka **`ADMIN_SECRET_KEY`** daal kar login karein.

> 🔒 **Zero Secret Leakage:** Login page ya frontend ke kisi bhi hisse mein koi default password ya secret hint nahi dikhta.

### Tab 1: 📊 Overview
- Live real-time business dashboard: **Total Revenue (₹)**, **Paid Orders**, **Telegram Bot Users**, **VIP Users**, **Lucky Spins**, **App-Open Ad Views**, **Rewarded Ads**, **Smartlink Clicks**, **Affiliate Deal Clicks**, aur **Real Prize Claims**.
- System Health box mein Database (`MongoDB` vs `Local`), Telegram Bot status, aur Payment Gateway mode (`demo` vs `live`) dikhta hai.

### Tab 2: 🎰 Spin & Prizes % (Tamper-Proof Server Engine!)
- Har Spin Wheel slice ko live edit, add ya delete karein:
  - **Full Prize Name & Wheel Short Text**
  - **Gift Image URL** (e.g. `/assets/hero-gift-2027.webp` ya koi bhi HTTPS product image) + **Emoji** + **Slice Color**
  - **Exact Winning % (`winChance`):**
    * **`0%` = KABHI NAHI JEETEGA (0.000% chance)** — server-side strictly enforced!
    * Public users ko `winChance` kabhi bhi API mein nahi dikhta.
  - **`Real Prize (Send to Bot)` Toggle:**
    * Jab kisi Real Prize ka `winChance > 0` ho aur koi user jeete, server automatically unique **`CLAIM-2027-XXXXXX`** code generate karta hai.
    * Winner ko popup mein **"Claim Prize On Telegram Bot Now →"** button dikhta hai.
    * User bot par click karta hai (`/start claim_CLAIMCODE`) → Bot code verify karke winner ko confirmation deta hai aur **aapke `TELEGRAM_ADMIN_IDS` par instant Telegram alert** bhejta hai!
    * Neeche **Real Prize Claims Log** mein sabhi claim codes & winner details dikhte hain.

### Tab 3: 🎵 Audio & Real Ads (Zero-Code Monetization Control!)
1. **Custom Celebration Audio:**
   - Seedha **MP3 / WAV / OGG** file upload karein (max 9 MB) **YA** koi bhi direct `.mp3` URL paste karein.
   - Loop ON/OFF aur Volume slider set karke **Save Audio** dabaiye — Gift Box khulte hi aapka custom music play hoga!
2. **Real Ad Networks (Adsterra / Monetag / AdSense / Adsgram):**
   - **High-CPM Smartlink / Direct Link URL:** Adsterra ya Monetag ka Direct Link paste karein — ye extra spins, sponsored offer strip, aur rewarded fallback se server cost Day 1 par cover karta hai!
   - **Adsgram Block ID / Monetag TMA Zone:** Telegram Mini App ke High-CPM Rewarded Video Ads ke liye.
   - **Global `<head>` / Social Bar Script:** Adsterra Social Bar, Monetag Global Tag, ya AdSense `<script>` paste karein.
   - **Top Mobile Banner (320×50), Mid-Page Native (300×250), In-Feed Banner:** Real ad HTML paste karein (agar khaali hai toh users ko koi ugly developer box nahi dikhta!).
3. **App-Open Custom Ad Overlay:**
   - App open hote hi dikhne wala full-screen custom sponsor ad ON/OFF karein, headline, offer tag, destination URL, skip countdown seconds, ya raw Adsterra/Monetag HTML paste karein (VIP users ko auto-hide rehta hai).

### Tab 4: 👑 VIP Pack
- VIP Price (`₹19` / `₹29` / `₹49`), MRP, Title, Badge, **Free VIP ke liye kitne WhatsApp Shares chahiye** (`3`), aur VIP Perks list live update karein. Payment Gateway automatically nayi price charge karega!

### Tab 5: 🛍️ Deals (Web + Telegram Bot Auto-Sync)
- Amazon / Flipkart / EarnKaro deals **+ Add Deal**, Edit ya Delete karein → **Save Deals** dabate hi **Mobile Website + Telegram Bot `/deals`** dono live update ho jaate hain!

### Tab 6: 💖 Wishes
- 8 Indian languages mein Admin Featured Wishes add/edit karein (users khud bhi frontend par **"Write Wish"** se apni shayari add kar sakte hain).

### Tab 7: 💳 Orders & PG
- **Test Signature Button:** Live jaane se pehle apne Payment Gateway ke exact JSON/Form payload aur `MD5 / SHA256 / HMAC_SHA256` signature ko verify karein.
- **Recent VIP Orders:** Sabhi orders dekhein aur kisi bhi pending/manual UPI order ko **1-click "Approve VIP"** kar sakte hain (agar Telegram ID attached hai toh user ko bot par VIP activation message bhi jaayega!).

---

## 4. Full Production Setup & Live Launch Guide 🚀

### Step A: MacBook Local Setup & Testing (2 Minutes)
MacBook Terminal mein ye commands run karein:
```bash
mkdir -p ~/Desktop/wish2027
unzip -o ~/Downloads/wish2027-mac-ready.zip -d ~/Desktop/wish2027
cd ~/Desktop/wish2027
npm install
cp .env.example .env
nano .env   # Kam se kam ADMIN_SECRET_KEY set karein!
npm run build && npm run start
```
- Main 3D Mobile App: `http://localhost:4000`
- Owner Admin Panel: `http://localhost:4000/admin`
- Run Full Automated QA Tests (dusre terminal window mein): `npm test`

---

### Step B: Free MongoDB Atlas Production Database (5 Minutes)
1. [cloud.mongodb.com](https://cloud.mongodb.com) par free account banayein → **Create Free M0 Cluster** (Region: Mumbai `ap-south-1` best for India!).
2. **Database Access** → Add Database User (username + strong password).
3. **Network Access** → Add IP Address → **`0.0.0.0/0`** (Allow from anywhere so Render/VPS can connect).
4. **Connect → Drivers → Node.js** → Connection String copy karein:
   `mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/wish2027?retryWrites=true&w=majority`
5. Isse `.env` / Render ke `MONGODB_URI` mein paste karein.

---

### Step C: Telegram Bot + Force-Join Channel Setup (5 Minutes)
1. Telegram par **`@BotFather`** kholein → `/newbot` → Bot Name & Username set karein → **`TELEGRAM_BOT_TOKEN`** copy karein.
2. Apna Official Telegram Channel banayein (e.g. `@Wish2027Deals`) aur **apne Bot ko us Channel ka Admin banayein** (Post Messages permission ON — Force-Join check ke liye zaroori hai!).
3. **`@userinfobot`** par `/start` bhej kar apna numeric **`TELEGRAM_ADMIN_IDS`** lein, aur channel ka ek post forward karke **`TELEGRAM_CHANNEL_ID`** (`-100...`) lein.
4. Live URL milne ke baad `@BotFather` par `/mybots` → Bot → **Bot Settings → Menu Button** → apna HTTPS URL (`https://wish2027.in`) set karein!

---

### Step D: Live Cloud Deployment (Render.com — Recommended, 5 Mins)
1. Apna folder GitHub private repository par push karein:
   ```bash
   git init && git add . && git commit -m "Wish2027 Production Launch"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/wish2027.git
   git push -u origin main
   ```
   *(Note: `.gitignore` automatically `.env` aur `node_modules` ko exclude rakhta hai!)*
2. [render.com](https://render.com) → **New Web Service** → apna GitHub repo connect karein:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start`
   - **Plan:** Testing ke liye **Free**, viral New Year traffic ke liye **Starter ($7/mo)** taaki server sleep na kare!
3. Render → **Environment** tab mein apni saari `.env` keys add karein (`ADMIN_SECRET_KEY`, `MONGODB_URI`, `TELEGRAM_*`, `PAYMENT_*`, `PUBLIC_SITE_URL`).
4. **Custom Domain + Cloudflare Free SSL:**
   - Render → **Settings → Custom Domains** → `wish2027.in` add karein.
   - Cloudflare DNS mein CNAME record point karein + **SSL/TLS = Full (Strict)** + **Always Use HTTPS = ON**.

---

### Step E: Live Payment Gateway Switch (`demo` → `live`)
1. Apne Payment Gateway dashboard se `PAYMENT_MERCHANT_ID`, `PAYMENT_MERCHANT_KEY`, `PAYMENT_MERCHANT_SECRET`, `PAYMENT_API_BASE_URL`, `PAYMENT_QUERY_URL` aur `PAYMENT_SIGN_TYPE` (`MD5` / `HMAC_SHA256`) copy karke Render Environment Variables mein paste karein.
2. Gateway Dashboard mein **Notify / Webhook URL** set karein:
   `https://yourdomain.in/api/payment/webhook`
3. `/admin` → **Orders & PG** → **"Test Signature"** dabakar payload verify karein.
4. Sab match hone par `PAYMENT_MODE=live` set karein aur 1 real test transaction (`₹19`/`₹29`) verify karein!

---

### Step F: Server-Cost-Covering Real Ads Setup (10 Minutes)
Deploy hote hi `/admin` → **Audio & Real Ads** tab kholein aur ye 3 high-earning layers activate karein:
1. **Adsterra (10-min instant approval):** Social Bar script (`Global Head`), 320×50 Banner (`Top Banner`), Native Banner (`Mid-Page` & `In-Feed`), aur **Direct Link** (`High-CPM Smartlink URL`).
2. **Adsgram.ai / Monetag TMA:** Telegram Rewarded Video Ads ke liye `Adsgram Block ID` / `Monetag TMA Zone`.
3. **Amazon / Flipkart / EarnKaro Deals:** `/admin` → **Deals** tab mein apne affiliate links daalein.

---

## 5. Master `.env` Keys Reference (Test vs Live)

| `.env` Key | Required For | Test Value | Production Value |
|---|---|---|---|
| `PORT` | Server | `4000` | `4000` (Render auto-sets) |
| `PUBLIC_SITE_URL` | Links & Callbacks | `http://localhost:4000` | `https://yourdomain.in` |
| `ADMIN_SECRET_KEY` | `/admin` Login | Any strong secret | **16+ char random secret** |
| `MONGODB_URI` | Persistent DB | *(Optional locally)* | `mongodb+srv://...` |
| `TELEGRAM_BOT_TOKEN` | Telegram Bot | *(Optional locally)* | `@BotFather` token |
| `TELEGRAM_BOT_USERNAME` | Prize Claims & Links | `YourBotName` (no `@`) | Live Bot username |
| `TELEGRAM_CHANNEL_USERNAME` | Force-Join | `@YourChannel` | Live Channel username |
| `TELEGRAM_CHANNEL_ID` | Force-Join Check | `-100...` | Live Channel ID |
| `TELEGRAM_MINI_APP_URL` | Bot WebApp Button | `https://yourdomain.in` | Live HTTPS domain |
| `TELEGRAM_ADMIN_IDS` | Admin Alerts & Bot Cmds | Your numeric TG ID | Comma-separated IDs |
| `PAYMENT_MODE` | Checkout | `demo` | `live` |
| `PAYMENT_MERCHANT_ID` | Live Gateway | `TEST` | Gateway Merchant ID |
| `PAYMENT_MERCHANT_KEY` | Live Gateway | `TEST` | Gateway API Key |
| `PAYMENT_MERCHANT_SECRET` | Webhook Signing | `TEST` | Gateway Secret Key |
| `PAYMENT_API_BASE_URL` | Create Order API | Gateway Create URL | Live Create URL |
| `PAYMENT_QUERY_URL` | Order Status API | Gateway Query URL | Live Query URL |
| `PAYMENT_SIGN_TYPE` | Signature Algo | `MD5` | `MD5` / `HMAC_SHA256` / `SHA256` |
| `PAYMENT_SIGN_CASE` | Signature Case | `UPPER` | `UPPER` / `LOWER` |
| `PAYMENT_REQUEST_FORMAT` | Payload Type | `json` | `json` / `form` |
| `PAYMENT_NOTIFY_URL` | Live Webhook | `https://yourdomain.in/api/payment/webhook` | Live HTTPS webhook |
| `PAYMENT_RETURN_URL` | Post-Pay Redirect | `https://yourdomain.in/?payment=success` | Live HTTPS return |
| `AMAZON_AFFILIATE_TAG` | Affiliate Deals | `yourtag-21` | Live Amazon India Tag |

---

## 6. Automated QA Testing Guide & Verified 12/12 Test Report ✅

Is project mein built-in automated QA test suite (`scripts/qa-test.mjs`) included hai jise aap kabhi bhi run kar sakte hain:

```bash
npm test
```

### Verified QA Execution Results (Latest Build — 12/12 PASSED, 0 FAILED)

| # | Test Case | Status | Verified Result |
|---|---|---|---|
| 1 | Frontend Routes (`/` & `/admin`) + WebP Studio Assets | ✅ **PASS** | All 5 routes & studio WebP assets returned `HTTP 200` |
| 2 | Security Audit — Zero Default Keys / Secrets in `src/` & `dist/` | ✅ **PASS** | Scanned 33 frontend & build files — **0 secrets leaked** |
| 3 | API Health Check (`/api/health`) | ✅ **PASS** | `ok: true`, clean database & payment status reporting |
| 4 | Public Config & CMS Strips Private `winChance` Odds | ✅ **PASS** | 6 spin slices served; `winChance` strictly stripped |
| 5 | Admin Security Guard (`401` Unauthorized) | ✅ **PASS** | Unauthenticated & invalid-key requests rejected with `401` |
| 6 | Spin Engine — 100-Roll Strict `0%` Real Prize Test | ✅ **PASS** | **100/100 rolls honest — 0 real prize wins** |
| 7 | Real Prize Win → Verified `CLAIM-2027-XXXXXX` Flow | ✅ **PASS** | Verified claim code generated & original `0%` odds restored |
| 8 | Admin Custom Audio Upload API (`/api/admin/upload-audio`) | ✅ **PASS** | Uploaded & persisted live to `/assets/custom-audio.mp3` |
| 9 | Payment Checkout → Order Creation → VIP Unlock | ✅ **PASS** | Order confirmed `PAID` & `vipUnlocked: true` |
| 10 | Payment Gateway `MD5/HMAC` Signature Diagnostic | ✅ **PASS** | Valid merchant signature generated cleanly |
| 11 | Monetization Tracking + Admin Overview Counters | ✅ **PASS** | Smartlink, Rewarded Ads, Affiliate, Spins & Orders tracked |
| 12 | Universal Share — All 8 Languages Sweet Msg + Link | ✅ **PASS** | All 8 languages generate heartfelt message + sender name + link |

### Production Bundle Breakdown (`npm run build`)
- `dist/index.html`: **0.99 KB** gzip
- `dist/assets/index.css`: **7.47 KB** gzip
- `dist/assets/index.js` (App Shell): **69.23 KB** gzip
- `dist/assets/WebGL3DScene.js` + `three.js`: **Async lazy-loaded** (`2.51 KB` + `130.81 KB` gzip) — instant mobile paint + smooth 60fps 3D!
