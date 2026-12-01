# 🔑 Wish2027 — Complete `.env` Keys & Monetization Setup Guide

Is guide mein har ek `.env` key ka **exact naam**, **kahan se milegi**, aur **Test vs Live setup** bilkul simple Hindi/English mein diya gaya hai.

> 🔒 **Security Rule:** Apni `.env` file kabhi GitHub par push na karein aur kisi ke saath share na karein. Frontend UI mein koi bhi secret ya default key show nahi hoti.

---

## 1️⃣ Server & Security Keys (REQUIRED)

| Exact `.env` Key | Kya Hai? | Test Value | Live Value |
|---|---|---|---|
| `PORT` | Server port | `4000` | `4000` (Render auto-sets) |
| `PUBLIC_SITE_URL` | Aapki website ka public URL | `http://localhost:4000` | `https://wish2027.in` |
| `ADMIN_SECRET_KEY` | **`/admin` panel kholne ka aapka private password** | Koi bhi strong password daalein | **Minimum 16-char strong password!** |
| `VIP_PACK_PRICE` | VIP Gold Pack ki default price (baad mein `/admin` se bhi live edit hoti hai) | `19` ya `29` | `29` ya `49` |
| `VIP_PACK_CURRENCY` | Currency code | `INR` | `INR` |

---

## 2️⃣ Database Key (Local Test Optional, Live Required!)

| Exact `.env` Key | Kahan Se Milegi? | Test vs Live |
|---|---|---|
| `MONGODB_URI` | [cloud.mongodb.com](https://cloud.mongodb.com) → Free M0 Cluster → **Connect → Drivers → Node.js** → Connection String copy karein (`mongodb+srv://user:pass@cluster.mongodb.net/wish2027`) | **Test:** Khaali chhod sakte hain (in-memory fallback chalega). **Live:** Zaroor lagayein taaki orders, users aur Real Prize claims restart par save rahein! |

---

## 3️⃣ Telegram Bot & Official Channel Keys

| Exact `.env` Key | Kahan Se Milegi? | Example Value |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Telegram par `@BotFather` open karein → `/newbot` → Token copy karein | `1234567890:AAHxxxx...` |
| `TELEGRAM_BOT_USERNAME` | Bot ka username **bina `@` ke** | `Wish2027IndiaBot` |
| `TELEGRAM_CHANNEL_USERNAME` | Official Channel username **`@` ke saath** | `@Wish2027Deals` |
| `TELEGRAM_CHANNEL_ID` | Official Channel numeric ID (`@userinfobot` par channel ka ek post forward karke nikaalein) — **Bot ko Channel ka Admin banayein!** | `-1001234567890` |
| `TELEGRAM_MINI_APP_URL` | Deployed HTTPS website URL (Bot ke Menu button mein khulegi) | `https://wish2027.in` |
| `TELEGRAM_REFERRALS_FOR_VIP` | Kitne invites par user ko Free VIP milega | `3` |
| `TELEGRAM_ADMIN_IDS` | `@userinfobot` par `/start` bhej kar apni numeric ID nikaalein (multiple admins comma-separated) | `123456789` |

> 🎁 **Real Prize Claims Flow:** Jab koi user Spin Wheel par koi **Real Prize** jeetega (jiska `winChance > 0%` aur `Real Prize` ON hai), usko ek verified `CLAIM-2027-XXXXXX` code milega + **"Claim Prize On Telegram Bot"** button. Jaise hi user bot ko click karega (`/start claim_CLAIMCODE`), Bot verify karke **`TELEGRAM_ADMIN_IDS` par aapko instant alert** bhej dega!

---

## 4️⃣ Chinese / Custom Payment Gateway Keys (Centralized!)

| Exact `.env` Key | Kya Hai? | Test vs Live |
|---|---|---|
| `PAYMENT_MODE` | `demo` = Test mode (instant verify), `live` = Real Payment Gateway API | **Test:** `demo` \| **Live:** `live` |
| `PAYMENT_API_BASE_URL` | Gateway ka Create Order API URL | `https://api.your-gateway.com/v1/pay/create` |
| `PAYMENT_QUERY_URL` | Gateway ka Order Status Check API URL | `https://api.your-gateway.com/v1/pay/query` |
| `PAYMENT_MERCHANT_ID` | Gateway dashboard se mila Merchant ID (`mchId`) | Live dashboard se paste karein |
| `PAYMENT_MERCHANT_KEY` | Gateway API Key | Live dashboard se paste karein |
| `PAYMENT_MERCHANT_SECRET` | Gateway Secret Key (MD5/HMAC signing ke liye) | Live dashboard se paste karein |
| `PAYMENT_CHANNEL_CODE` | UPI / INR channel code | `UPI` ya gateway code (e.g. `101`) |
| `PAYMENT_SIGN_TYPE` | Signature algorithm | `MD5` / `HMAC_SHA256` / `SHA256` |
| `PAYMENT_SIGN_CASE` | Signature case | `UPPER` ya `LOWER` |
| `PAYMENT_REQUEST_FORMAT` | API payload format | `json` ya `form` |
| `PAYMENT_NOTIFY_URL` | Webhook URL jahan gateway payment success bhejega | `https://wish2027.in/api/payment/webhook` |
| `PAYMENT_RETURN_URL` | Payment complete hone ke baad user return link | `https://wish2027.in/?payment=success` |

> 🧪 **Live Tester:** `/admin` → **Orders & PG** tab mein **"Test Signature"** button dabakar live jaane se pehle exact payload & signature verify kar sakte hain!

---

## 5️⃣ Real Ads & Multi-Layer Monetization (Manage Live From `/admin` — No Code Edit!)

Server cost cover karne aur accha profit earn karne ke liye **`/admin` → Audio & Real Ads** tab mein ye real ad networks lagayein:

1. **Adsterra (Fastest 10-Min Approval — Best for Viral Traffic!)**
   - [adsterra.com](https://adsterra.com) par account banayein.
   - **Social Bar** script → `/admin` → **Global Head / Social Bar Script** mein paste karein.
   - **320×50 Mobile Banner** → **Top Mobile Banner HTML** mein paste karein.
   - **Native Banner / 300×250** → **Mid-Page HTML** & **In-Feed HTML** mein paste karein.
   - **Direct Link (Smartlink)** → **High-CPM Smartlink URL** box mein paste karein! (Ye extra spins aur sponsored offer strip se high CPM earning deta hai!).

2. **Monetag (High-CPM Direct Link + Telegram Mini App Ads)**
   - [monetag.com](https://monetag.com) → Direct Link paste karein Smartlink field mein, ya TMA Zone ID daalein `Monetag TMA Zone` box mein.

3. **Adsgram.ai (Official Telegram Rewarded Video Ads — $2 to $6 CPM!)**
   - [adsgram.ai](https://adsgram.ai) → Bot register karke Block ID lein → `/admin` → **Adsgram Block ID** mein paste karein (ya `.env` mein `VITE_ADSGRAM_BLOCK_ID`).

4. **Amazon / Flipkart / EarnKaro Affiliate Deals**
   - `.env` mein `AMAZON_AFFILIATE_TAG=apna_tag-21` lagayein aur `/admin` → **Deals** tab mein apni high-commission deals add karein — Website aur Telegram Bot `/deals` dono auto-sync hote hain!

5. **App-Open Custom Ad**
   - `/admin` → **Audio & Real Ads** tab mein Sponsor Banner, Direct Offer Link ya Raw Adsterra HTML daalein!

---

## 💰 Server Cost vs Profit Estimate

- **Hosting Cost:** Render Free Tier (`₹0`) for testing → Render Starter (`~₹600/month`) + MongoDB Free M0 (`₹0`) for viral launch!
- **25,000 Viral New Year Visitors Revenue Estimate:**
  - Adsterra Banners + Social Bar + Smartlink: **₹4,000 – ₹10,000**
  - Rewarded Video Ads (Extra Spins + Free VIP): **₹3,000 – ₹7,000**
  - Affiliate Gift Deals: **₹3,000 – ₹8,000**
  - Direct VIP Gold Pack (₹29 × 100–300 buyers): **₹2,900 – ₹8,700**
  - **Net Result:** Server cost Day 1 par hi cover ho jaati hai + strong net profit! 🚀
