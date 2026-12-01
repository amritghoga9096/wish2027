# Wish2027 — Complete MacBook Setup, Admin Panel & Live Launch Guide 🍎🚀

Ye aapka **A-to-Z Step-by-Step Setup Guide** hai — MacBook local setup se lekar Admin Panel (VIP, Deals, App-Open Ad), Telegram Bot, Payment Gateway aur Live Internet launch tak!

---

## Step 1: MacBook Par Node.js Check & Project Unzip Karein

MacBook par **Spotlight (`Cmd + Space`) → `Terminal`** open karein aur ye exact commands copy-paste karein:

```bash
# 1. Node.js check (agar nahi hai toh Homebrew se automatic install hoga)
node -v || (brew install node@20 && brew link node@20)

# 2. Downloads se project unzip karein
mkdir -p ~/Desktop/wish2027
unzip -o ~/Downloads/wish2027-mac-ready.zip -d ~/Desktop/wish2027
cd ~/Desktop/wish2027

# 3. Packages install karein (3D removed — ultra-light & super fast!)
npm install

# 4. Master .env file banayein (agar pehle se nahi bani)
[ -f .env ] || cp .env.example .env
```

---

## Step 2: Master `.env` File Mein Saari Keys Ek Jagah Daalein 🔑

```bash
nano .env
```

Isme apni details fill karein:

```env
# --- OWNER ADMIN PANEL PASSWORD (/admin login ke liye) ---
ADMIN_SECRET_KEY=apna_strong_password

# --- MONGODB ATLAS (Optional local test ke liye empty chhod sakte hain) ---
MONGODB_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/wish2027

# --- TELEGRAM BOT & FORCE-JOIN CHANNEL ---
TELEGRAM_BOT_TOKEN=123456:ABC_BOTFATHER_TOKEN
TELEGRAM_BOT_USERNAME=YourBotUsername
TELEGRAM_CHANNEL_USERNAME=@YourChannelUsername
TELEGRAM_CHANNEL_ID=-1001234567890
TELEGRAM_ADMIN_IDS=YOUR_NUMERIC_TELEGRAM_ID

# --- PAYMENT GATEWAY (Testing ke liye demo, live ke liye live) ---
PAYMENT_MODE=demo
PAYMENT_API_BASE_URL=https://api.your-gateway.com/v1/pay/create
PAYMENT_MERCHANT_ID=YOUR_MERCHANT_ID
PAYMENT_MERCHANT_KEY=YOUR_API_KEY
PAYMENT_MERCHANT_SECRET=YOUR_SECRET_KEY
PAYMENT_SIGN_TYPE=MD5
PAYMENT_SIGN_CASE=UPPER
PAYMENT_REQUEST_FORMAT=json

# --- AFFILIATE & REWARDED ADS ---
AMAZON_AFFILIATE_TAG=apna_tag-21
VITE_ADSGRAM_BLOCK_ID=
```

Save karne ke liye: **`Control + O` → `Enter` → `Control + X`**

---

## Step 3: MacBook Par Run Karein (1 Command = Website + Admin Panel + Payment API + Bot!)

```bash
npm run build && npm run start
```

Ab Chrome/Safari mein kholein:
1. **Main Mobile App (Gen-Z / Girls / Boys / Family Vibes):** `http://localhost:4000/?n=Rahul&vibe=girls`
2. **Full Owner Admin Panel:** **`http://localhost:4000/admin`**
   * Login Key: jo aapne apni `.env` file mein `ADMIN_SECRET_KEY` set kiya hai.
   * Har ek `.env` key ka full detail guide **`ENV_KEYS_GUIDE.md`** mein diya gaya hai!

---

## Step 4: Admin Panel (`/admin`) Ke 7 Live Tabs 🛠️

Admin Panel mein 7 tabs hain — bina code touch kiye sab live control karein:
1. **Overview:** Live Revenue (₹), Paid Orders, Telegram Users, VIP Users, Lucky Spins, App-Open Ads, Rewarded Ads, Smartlink Clicks, Deal Clicks & Real Prize Claims dekhein.
2. **Spin & Prizes %:** Har slice ka Gift Name, Gift Image URL, Emoji, **Exact Winning % (`0%` = kabhi nahi jeetega!)**, aur **Real Prize (Telegram Bot Claim)** toggle live control karein + Prize Claims Log dekhein!
3. **Audio & Real Ads:** Custom Celebration MP3 upload/URL lagayein + Real Adsterra/Monetag/AdSense `<head>` & Banner HTML scripts + Smartlink URL + Adsgram Block ID + App-Open Custom Ad manage karein!
4. **VIP Pack:** VIP Price (`₹19` / `₹29`), MRP, Title, Free Shares count aur Perks change karke **Save VIP** dabaiye!
5. **Deals:** Amazon/Flipkart/EarnKaro deals add/edit/delete karein — **Mobile App + Telegram Bot `/deals`** dono live sync!
6. **Wishes:** 8 Indian languages mein Featured Wishes add/edit karein (users khud ki wishes bhi likh kar WhatsApp Card bhej sakte hain!).
7. **Orders & PG:** Payment Gateway ka **MD5/HMAC-SHA256 Signature Test** karein aur pending orders ko 1-click approve karein!

---

## Step 5: Live Internet Par Launch (5 Mins — Render.com / Railway) 🌍

```bash
cd ~/Desktop/wish2027
git init
git add .
git commit -m "Launch Wish2027 Mobile App + Admin Panel + Telegram Bot"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/wish2027.git
git push -u origin main
```

1. **Render.com** par repo connect karein (`Build: npm install && npm run build`, `Start: npm run start`).
2. Render ke **Environment Variables** mein `.env` ki saari keys paste karein.
3. Custom `.in` domain + **Cloudflare Free SSL** lagayein.
4. `@BotFather` par `/newapp` se live HTTPS URL link karein aur Payment Gateway dashboard mein webhook `https://yourdomain.in/api/payment/webhook` set karein!
