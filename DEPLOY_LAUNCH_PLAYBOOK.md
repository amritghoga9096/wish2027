# Wish2027 — Phase 6 Live Deploy & India Viral Launch Playbook 🚀🇮🇳

Ab aapka complete **3D WebGL + Telegram Bot + Mini App + App-Open Custom Ad + Rewarded Ads + Affiliate + Payment Gateway** platform 100% ready hai!

---

## Step 1: MacBook Se GitHub Par Push Karein (2 Mins)

MacBook Terminal mein ye commands run karein:

```bash
cd ~/Desktop/wish2027
git init
git add .
git commit -m "Launch Wish2027 3D WebGL + Telegram Bot + Monetization Platform"
git branch -M main
# Apni GitHub repo URL lagayein:
git remote add origin https://github.com/YOUR_USERNAME/wish2027.git
git push -u origin main
```

*(Note: `.gitignore` mein `.env` already excluded hai, toh aapki secret keys kabhi GitHub par leak nahi hongi!)*

---

## Step 2: 5 Minute Mein Live Deploy Karein (Render.com / Railway.app)

### Option A: Render.com (Included `render.yaml` Blueprint)
1. [Render.com](https://render.com) par login karein → **New → Web Service** (ya **Blueprint**).
2. Apna GitHub repo `wish2027` select karein.
   * **Build Command:** `npm install && npm run build`
   * **Start Command:** `npm run start`
   * **Health Check Path:** `/api/health`
3. **Environment** tab mein apni `.env` file ki saari keys paste kar dein.
4. **Deploy** par click karein → 3 minute mein live HTTPS URL mil jayega!

### Option B: Custom Domain (`wish2027.in`) + Cloudflare (FREE Unlimited CDN & DDoS Shield)
1. GoDaddy / Hostinger / Cloudflare par `.in` domain buy karein (~₹600/year).
2. Domain ko **Cloudflare (Free Plan)** par add karein → Nameservers update karein.
3. Render dashboard → **Settings → Custom Domains** → `wish2027.in` add karein aur Cloudflare DNS mein CNAME record set karein (**Orange Cloud ON** = Free SSL + Fast India CDN!).

---

## Step 3: Live Telegram Mini App & Payment Webhook Connect Karein 🤖💳

1. **Telegram Mini App Connect (`@BotFather`):**
   * `@BotFather` par bhejein: `/newapp` → Apna bot select karein → Web App URL dalein: **`https://wish2027.in`**
   * `.env` / Render Environment mein update karein:
     ```env
     PUBLIC_SITE_URL=https://wish2027.in
     TELEGRAM_MINI_APP_URL=https://wish2027.in
     PAYMENT_NOTIFY_URL=https://wish2027.in/api/payment/webhook
     PAYMENT_RETURN_URL=https://wish2027.in/?payment=success
     ```
2. **Payment Gateway Dashboard:**
   * Callback / Notify URL mein paste karein: **`https://wish2027.in/api/payment/webhook`**
   * `https://wish2027.in/?admin=1` open karke **Test Signature** click karein aur ek ₹19 test order verify karein!
3. **App-Open Custom Ad Customize Karein (`src/config/monetization.js`):**
   * `APP_OPEN_AD_CONFIG` mein apna custom sponsor banner, affiliate offer, ya direct Adsterra/Monetag HTML daal sakte hain!

---

## Step 4: 33-Day Pan-India Viral Launch Calendar (Nov 30 → Jan 1) 📈🔥

| Dates | Focus | Exact Action |
| :--- | :--- | :--- |
| **1–5 Dec** | **Live Check & Approval** | Site + Bot live test karein, Adsterra/Monetag + Adsgram + Amazon Associates live codes dalein, Google AdSense apply kar dein. |
| **6–20 Dec** | **Reels, Shorts & Regional Seeding** | Roz 2 screen-recording Reels/Shorts (*3D Gift Box khulte hue + 2027 Fortune Poster*) → Bio mein link! **ShareChat, Moj, Facebook Hindi/Punjabi/Marathi groups** mein post karein. |
| **21–27 Dec** | **Affiliate Gift Peak Week** | Telegram Channel par `/postdeal` se roz 5–8 genuine New Year Gift & Party Deals post karein (Amazon/Flipkart 3–5 din delivery ke karan ye week highest commission deta hai!). |
| **28–31 Dec** | **WhatsApp & Telegram Tsunami (70% Revenue!)** | 2–4 chhote meme/status Instagram pages par story shoutout + 30 WhatsApp groups mein personalized 3D Gift link spark karein. Telegram `/broadcast` se 31 Dec shaam 7 PM par **Final 2027 Countdown + Special Deal** bhejein! |
| **Jan 2027+** | **Long-Term Asset** | Jo 20k–1 Lakh+ subscribers aapke Telegram Channel par aaye hain, unse pure 2027 mein **Republic Day Sale, Holi, IPL, Amazon Prime Day, Diwali & Paid Sponsorships** se continuous earning karein! |
