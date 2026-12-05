# Wish2027 VPS hosting — Mac se complete setup

Ye guide Ubuntu 24.04 LTS VPS + Docker Compose + Caddy HTTPS + MongoDB Atlas ke liye hai. Commands **Mac Terminal** ya **VPS SSH terminal** ke label ke hisaab se chalayein. VPS unmanaged hai: updates, security, monitoring aur backups aapki responsibility hain. Sab VPS companies ki complete documentation cover karna possible nahi; neeche common providers ke official docs aur ek provider-independent setup hai.

## 1. Kaunsa VPS? (prices 5 Dec 2026 ko checked, badal sakti hain)

India audience ke liye India/nearby region aur IPv4 dekhein. Small production app ke liye **2 vCPU, 4 GB RAM, 40 GB disk** practical starting point hai; traffic/build ke hisaab se upgrade karein. 1 GB par Docker build out-of-memory ho sakta hai. MongoDB Atlas alag service/cost hai. GST/VAT, IP, domain, backups, bandwidth overage aur renewal checkout par verify karein.

| Provider | Recommendation / example | Official pricing & docs |
|---|---|---|
| Hostinger | India location ke liye KVM 1: 1 vCPU, 4 GB; site par ₹599/month equivalent, 24 months upfront, renewal ₹999/month listed. Checkout verify karein. | [Plans](https://www.hostinger.com/in/vps-hosting) · [VPS guides](https://www.hostinger.com/tutorials/vps) |
| Hetzner | Budget ke liye CX23: 2 vCPU, 4 GB, from €5.99/month excl. VAT; availability/IPv4/location check karein. India latency Europe se zyada ho sakti hai. | [Pricing](https://www.hetzner.com/cloud/cost-optimized/) · [Cloud docs](https://docs.hetzner.com/cloud/) |
| DigitalOcean | Easy docs aur flexible billing; Basic 2 GB $12/month, 4 GB $24/month listed. 4 GB build ke liye safer starting point. | [Pricing](https://www.digitalocean.com/pricing/droplets) · [Droplet docs](https://docs.digitalocean.com/products/droplets/) |
| Vultr | Cloud Compute; region aur 2–4 GB plan ka current price checkout par dekhein. | [Pricing](https://www.vultr.com/pricing/) · [Docs](https://docs.vultr.com/product-overviews/cloud-compute) |
| Akamai / Linode | Shared CPU; current regional 2–4 GB plan compare karein. | [Plans](https://www.linode.com/products/essential-compute/) · [Docs](https://linode.com/docs/products/compute/compute-instances/plans/shared-cpu) |
| AWS Lightsail | Simpler AWS VM option; bundled plan, region aur renewal price compare karein. | [Pricing](https://aws.amazon.com/lightsail/pricing/) · [Docs](https://docs.aws.amazon.com/lightsail/) |

**My pick:** low India latency aur prepaid term acceptable ho to Hostinger India KVM 1; monthly billing chahiye aur European latency acceptable ho to Hetzner CX23 if available; easy onboarding ke liye DigitalOcean 4 GB. Ye estimates hain, availability guarantee nahi. Payment gateway, domain, Atlas aur backups ka separate cost ho sakta hai.

## 2. Pehle taiyar karein

- Apna domain aur DNS control; GitHub repository access; MongoDB Atlas account; VPS with public IPv4; Mac internet.
- Ek **dedicated MongoDB database** banayein: app ka clear button users/orders ko permanently hata deta hai. Production se alag test database use karein. Payments aur webhooks test mode mein pehle check karein.
- GitHub se latest merged code deploy karein. Private repository ke liye VPS par read-only deploy key configure karein; GitHub password/PAT command, URL, shell history ya chat me na daalein. [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys).

## 3. Mac se SSH key aur VPS

Mac par Terminal open karein:

```bash
ssh-keygen -t ed25519 -C "wish2027-vps"
cat ~/.ssh/id_ed25519.pub
```

Agar default key pehle se hai to overwrite na karein; `ssh-keygen -f ~/.ssh/wish2027_vps` use karein, aur neeche `ssh -i ~/.ssh/wish2027_vps ...` use karein. **Sirf `.pub` key** VPS provider dashboard mein add karein; private key kabhi share na karein. VPS par Ubuntu 24.04 LTS, public IPv4 aur SSH key select karein. Provider console se server IP aur login user (aksar `root`, kabhi `ubuntu`) dekhein.

Mac Terminal:

```bash
ssh USER@VPS_PUBLIC_IP
```

First connection par host fingerprint provider console se verify karein. Neeche commands VPS par hain. `sudo` unavailable ho aur aap root hon to `sudo` hata sakte hain. Normal sudo user recommended; SSH key access verify karne se pehle password/root access disable na karein.

## 4. DNS and firewall

Domain DNS panel mein `@` ka **A record** VPS public IPv4 par set karein. Agar `www` use karna hai to alag A/CNAME bhi lagayein aur Caddyfile mein hostname add karein. DNS propagation wait karein. Provider firewall par inbound TCP 22 (preferably sirf apna IP), TCP 80/443, optional UDP 443 allow karein; app 4000 aur MongoDB 27017 public expose na karein. VPS par:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ufw git ca-certificates curl
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status
```

SSH ka actual port agar 22 nahi hai to usko pehle allow karein; warna lockout ho sakta hai. Docker published ports UFW rules bypass kar sakte hain: [Docker firewall notes](https://docs.docker.com/engine/install/ubuntu/). Compose sirf Caddy ports publish karta hai.

## 5. Docker install — VPS terminal

Official Docker Ubuntu instructions follow karein: [Docker install](https://docs.docker.com/engine/install/ubuntu/). Fresh Ubuntu par official repository method:

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker compose version
```

Docker group root-equivalent access deta hai; guide `sudo docker` use karti hai.

## 6. MongoDB Atlas

Atlas mein cluster aur database user banayein; database user ko sirf required `wish2027` database ki permissions dein. Network Access mein **VPS public IPv4/32** allow karein, `0.0.0.0/0` avoid karein. Atlas Connect → Drivers se connection string lein; `wish2027` database name set karein aur username/password ke special characters URI-percent-encode karein. Network access: [Atlas docs](https://www.mongodb.com/docs/atlas/security/ip-access-list/). Atlas outbound connection, DNS aur TLS allow honi chahiye. URI secret hai; chat, Git, screenshot aur logs mein expose na karein. Backup/restore plan aur Atlas costs verify karein.

## 7. Repo, `.env` aur domain — VPS terminal

```bash
cd ~
git clone https://github.com/amritghoga9096/wish2027.git
cd wish2027
cp .env.production.example .env
chmod 600 .env
nano .env
```

Private repo ke liye read-only SSH deploy key ke saath `git clone git@github.com:amritghoga9096/wish2027.git` use karein. `nano`: edit, Ctrl+O then Enter save, Ctrl+X exit. `.env` ko kabhi commit ya share na karein. `openssl rand -hex 32` **do baar alag** run karein; output private rakhein aur `.env` mein `ADMIN_SECRET_KEY` aur `SETTINGS_ENCRYPTION_KEY` set karein. Pehle se `SETTINGS_ENCRYPTION_KEY` configured hai to use change na karein; old encrypted settings warna unreadable hongi. Backup secure password manager mein rakhein.

`.env` mein kam se kam:

```dotenv
NODE_ENV=production
PORT=4000
PUBLIC_SITE_URL=https://YOUR_DOMAIN
ADMIN_SECRET_KEY=YOUR_FIRST_RANDOM_SECRET
SETTINGS_ENCRYPTION_KEY=YOUR_SECOND_RANDOM_SECRET
MONGODB_URI=YOUR_ATLAS_URI_WITH_DATABASE_NAME
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_CHANNEL_USERNAME=
TELEGRAM_CHANNEL_ID=
TELEGRAM_MINI_APP_URL=https://YOUR_DOMAIN
MANUAL_UPI_ENABLED=false
RAZORPAY_ENABLED=false
RAZORPAY_LINK_ENABLED=false
BASEPAY_ENABLED=false
PAYMENT_MODE=demo
```

Ye placeholders hain, literal values nahi. Template ke remaining keys review karein: unused `REPLACE_...` values remove/blank karein, especially bot token and Razorpay keys, aur `PAYMENT_NOTIFY_URL` / `PAYMENT_RETURN_URL` apne domain par set karein. Enabled payment method ki real values admin Settings se bhi securely set kar sakte hain. Admin and encryption bootstrap secrets hosting environment mein hi rehte hain. Mongo change settings se save karne ke baad restart required hai. VIP price/ads ke CMS values env defaults ko override kar sakte hain.

Caddy domain edit:

```bash
nano Caddyfile
```

`wish2027.in` ko apne actual domain se replace karein; `reverse_proxy app:4000` rakhein. Caddy public DNS aur 80/443 reachability se certificate automatically issue karega. TLS ke liye DNS correct aur ports open hon.

## 8. Start, verify, update

```bash
sudo docker compose -f docker-compose.prod.yaml up -d --build
sudo docker compose -f docker-compose.prod.yaml ps
sudo docker compose -f docker-compose.prod.yaml logs --tail=100 app caddy
curl -fsS https://YOUR_DOMAIN/api/health
```

Browser se `https://YOUR_DOMAIN/admin` par admin key se login → Settings → payment credentials set → method enable/save → readiness check. Manual UPI mein UTR manually verify karna hota hai. Razorpay test keys + provider test mode se checkout/webhook pehle verify karein; live keys later, aur webhook URL `https://YOUR_DOMAIN/api/payment/razorpay/webhook` dashboard par set karein. BasePay ₹100 minimum; provider config bhi required. Real transactions se pehle end-to-end test karein. Admin key kisi ko share na karein.

Mongo URI/port jaise restart-required values ke liye `sudo docker compose -f docker-compose.prod.yaml restart app`. Naya merged code deploy:

```bash
cd ~/wish2027
git pull --ff-only origin main
sudo docker compose -f docker-compose.prod.yaml up -d --build
```

Do **not** use `docker compose down -v`: ye named volumes aur saved settings delete karta hai. Updating `.env` requires `up -d` to recreate app, not only `restart`. Panel overrides `.env` se higher priority hain; Settings mein reset karke env fallback par laut sakte hain.

## 9. Data and backups — very important

- MongoDB Atlas backups / exports schedule karein and restore test karein. Ye orders aur VIP users hain. Provider volume snapshot database-consistent Mongo backup ka substitute nahi hai.
- Compose `settings_data` volume ke `/data/runtimeSettings.json` mein encrypted panel settings hain. `.env` aur stable encryption key ka separate secure backup rakhein; backup copy ko private/encrypted rakhein. Docker volume ka backup/restore: [Docker volumes](https://docs.docker.com/engine/storage/volumes/). Encryption key badalne par saved secrets dobara enter karne padenge.
- **Current Compose CMS aur uploaded custom audio persist nahi karta:** `server/cmsData.json`, `public/assets/custom-audio.*`, `dist/assets/custom-audio.*` container filesystem par hain; rebuild/recreate par changes lose ho sakte hain. Deploy se pehle inka external backup aur persistent storage strategy zaroor banayein; simply settings volume inhe protect nahi karta. CMS values aur audio restore test karein. CMS editable content bhi sensitive ho sakta hai.
- Admin → Settings → Danger Zone se sirf app ke MongoDB users/orders + is process ke in-memory claims/metrics clear hote hain; other collections, indexes, CMS files and settings safe rehte hain. Ye irreversible hai, payments/VIP lose honge. Traffic pause karein, backup verify karein; clear transactional nahi hai, failure par partially delete ho sakta hai.
- Multiple app instances ke liye file-backed settings/CMS shared consistency guarantee nahi dete; abhi single instance rakhein.

## 10. Troubleshooting

- `502` / certificate failure: DNS A record, firewall 80/443, `Caddyfile` hostname, `logs caddy` check karein.
- Payments unavailable: `logs app` se MongoDB connected hai ya nahi, Atlas IP allowlist aur URI check karein. Health sirf service availability batata hai, complete payment verification nahi.
- Payment method missing: admin Settings mein enabled + credentials + readiness; BasePay amount minimum ₹100. CMS VIP price current value hai.
- Bot not responding: token aur channel admin permissions check, same token ek aur polling instance par simultaneously na chalayein.
- Build memory issue: larger VPS use karein; inspect disk (`df -h`) and memory (`free -h`).
- `.env` / payment key leak ho jaye to provider dashboard se rotate karein. Settings encryption key rotate karne se stored encrypted values unreadable hongi, pehle backup and re-entry plan banayein.
