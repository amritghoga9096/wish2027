# Wish2027: Hostinger VPS setup aur future updates — Mac + Windows

Ye guide pehli baar deployment se lekar future code update tak complete command reference hai. **MacBook M4, Intel Mac aur Windows 10/11** se same Ubuntu VPS manage kar sakte hain. Commands ko platform labels ke hisaab se chalayein. Mac M4 ARM hai, lekin project VPS par build hoga, isliye VPS ka CPU Mac jaisa hona zaroori nahi.

> **Production se pehle data warning:** Current `docker-compose.prod.yaml` sirf panel settings ko `settings_data` volume mein persist karta hai. CMS (`server/cmsData.json`) aur uploaded audio container ke andar hain; app container recreate/rebuild par kho sakte hain. Neeche backup aur restore instructions follow karein; long-term reliable use ke liye inke liye persistent storage configure karein aur restore test karein. MongoDB aur panel settings isse alag hain. Existing setup single app instance ke liye hai.

## Contents

1. Requirements aur VPS selection
2. Mac / Windows SSH key aur connection
3. DNS, firewall, Docker
4. MongoDB Atlas
5. Project clone, `.env`, Caddy HTTPS
6. Deploy aur verify
7. Future update: backup, pull, rebuild, restore
8. Daily commands, backup, troubleshooting

## 1. Kya chahiye?

- Hostinger **VPS**, shared web hosting nahi. Ubuntu 24.04 LTS, public IPv4, SSH access. India audience ke liye India region if available. KVM 1 initial low traffic ke liye, KVM 2 zyada RAM/headroom ke liye; prices, tax, term, renewal, backup and availability checkout par verify karein.
- Domain aur DNS access; GitHub repo access: `https://github.com/amritghoga9096/wish2027`.
- MongoDB Atlas account; database aur paid backups/traffic limits VPS plan se alag hain.
- Production payments ke liye provider account aur credentials. Testing ke liye separate test database aur test payment keys use karein.
- Hostinger par VPS create karte waqt SSH public key add karein. Agar server pehle se create hai, Hostinger dashboard/console mein SSH key add karne ka option use karein.
- Deploy se pehle GitHub par saare required changes/PRs **main mein merged** hon. PR kholna merge karne ke barabar nahi.

### Placeholders — commands mein pehle replace karein

| Placeholder | Kya daalna hai |
|---|---|
| `YOUR_VPS_IP` | Hostinger ka actual public IPv4 |
| `YOUR_USER` | VPS dashboard ka SSH user, aksar `root` ya `ubuntu` |
| `YOUR_SSH_PORT` | Hostinger dashboard ka SSH port; default `22` |
| `yourdomain.com` | Aapka actual domain, bina `https://` |

Secrets, passwords, database URI, SSH private key, `.env`, guest order tokens aur Hostinger login kabhi screenshots/chat/GitHub mein share na karein. Commands chalane se pehle samajh kar placeholders badlein. **`YOUR_USER` project ke andar ka user nahi, VPS OS login hai.**

## 2. SSH key banayein — apne computer par

### Mac Terminal (M4 / Intel)

Spotlight (`Command + Space`) → Terminal open karein:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/wish2027_vps -C "wish2027-vps"
cat ~/.ssh/wish2027_vps.pub
```

Passphrase recommended hai. Agar key already exist karti hai, **overwrite na karein**; existing key use karein ya different filename choose karein. Public key clipboard mein copy karne ke liye:

```bash
pbcopy < ~/.ssh/wish2027_vps.pub
```

### Windows PowerShell

Windows Terminal ya PowerShell kholein, Git Bash nahi:

```powershell
ssh-keygen -t ed25519 -f "$HOME\.ssh\wish2027_vps" -C "wish2027-vps"
Get-Content "$HOME\.ssh\wish2027_vps.pub"
```

Public key clipboard ke liye:

```powershell
Get-Content "$HOME\.ssh\wish2027_vps.pub" | Set-Clipboard
```

Agar `ssh` ya `ssh-keygen` nahi milta, Windows Settings → Optional features mein OpenSSH Client enable/install karein. Sirf `.pub` ka text Hostinger ko dein; private key `wish2027_vps` kisi ko na dein.

### Hostinger aur first login

Hostinger dashboard mein VPS ki **SSH key** setting mein public key add karein. VPS details se IP, SSH user aur port note karein. Login:

**Mac Terminal:**

```bash
ssh -i ~/.ssh/wish2027_vps -p YOUR_SSH_PORT YOUR_USER@YOUR_VPS_IP
```

**Windows PowerShell:**

```powershell
ssh -i "$HOME\.ssh\wish2027_vps" -p YOUR_SSH_PORT YOUR_USER@YOUR_VPS_IP
```

First connection ka host fingerprint Hostinger console/dashboard se verify karke hi `yes` accept karein. Prompt `root@...`/`ubuntu@...` dikhne par ab aap **VPS ke Linux terminal** mein hain. Neeche VPS commands dono Mac aur Windows se same hain. Disconnect: `exit`.

> VPS ke Linux shell mein `$HOME` VPS ka home hai; PowerShell/Mac par local home. Dono mein files alag hoti hain. Neeche `~/wish2027` VPS par repository directory hai.

## 3. Domain aur firewall

Domain ke DNS panel par `@` ke liye A record VPS ke public IPv4 par set karein. `www` chahiye to CNAME `www` → `yourdomain.com` add karein. Purane conflicting A/AAAA records check karein; SSL issue hone se pehle DNS propagate hona chahiye.

Computer se check:

```bash
# Mac Terminal
dig +short yourdomain.com
```

```powershell
# Windows PowerShell
Resolve-DnsName yourdomain.com -Type A
```

Output mein correct VPS IP aana chahiye. Hostinger firewall mein TCP SSH (preferably sirf apne IP se), TCP 80, TCP 443 aur optional UDP 443 allow karein. Port 4000 aur MongoDB 27017 internet par expose na karein.

**VPS terminal:** `YOUR_SSH_PORT` ko actual SSH port se replace karein **before enabling firewall**, warna lockout ho sakta hai. Provider console access ready rakhein.

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates ufw openssl
sudo ufw allow YOUR_SSH_PORT/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
sudo ufw status verbose
```

Agar root user aur `sudo` installed nahi hai, commands se `sudo` hataayein. Docker ke published ports UFW bypass kar sakte hain; compose sirf Caddy ports publish karta hai. [Docker firewall notes](https://docs.docker.com/engine/install/ubuntu/).

## 4. Docker install — VPS terminal

Fresh Ubuntu 24.04 ke liye official Docker repository method. Existing Docker packages ya conflicting install ho to pehle [official installation instructions](https://docs.docker.com/engine/install/ubuntu/) padhein.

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
sudo docker --version
sudo docker compose version
```

Guide `sudo docker` use karti hai; Docker group ka access root-equivalent hota hai.

## 5. MongoDB Atlas setup — browser par

1. MongoDB Atlas mein cluster aur **dedicated `wish2027` database** banayein. Pehle test ke liye alag database rakhein.
2. Database Access mein database user create karein; required database tak access restrict karein. Strong password secure manager mein rakhein.
3. Network Access mein VPS public IP `/32` add karein, jaise `YOUR_VPS_IP/32`; `0.0.0.0/0` avoid karein. [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/).
4. Connect → Drivers se connection URI copy karein. URI mein database name `wish2027` set karein. Username/password ke URI special characters percent-encode karein.
5. URI sirf VPS `.env` mein daalein; screenshots/chat mein nahi. Atlas outbound connectivity aur cluster limits verify karein. Free tier production backup solution nahi: MongoDB backup and restore plan separately rakhein.

## 6. Project clone — VPS terminal

```bash
cd ~
git clone https://github.com/amritghoga9096/wish2027.git
cd ~/wish2027
git status -sb
```

Private repo ke liye GitHub read-only deploy key [official instructions](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) se set karke SSH clone `git clone git@github.com:amritghoga9096/wish2027.git` use karein. GitHub password/token command ya URL mein na likhein. Commands assume karti hain ki merged production branch `main` hai.

## 7. `.env` setup — VPS terminal

```bash
cd ~/wish2027
cp .env.production.example .env
chmod 600 .env
```

**Sirf first setup par** ye `cp` chalayein; existing `.env` overwrite mat karein. Do independent random secrets banayein:

```bash
openssl rand -hex 32
openssl rand -hex 32
```

Output private password manager mein save karein. Pehla admin key aur doosra stable settings encryption key hai. **Secrets share na karein.** Edit:

```bash
nano .env
```

Existing file mein in settings ko actual values se update karein; duplicate keys mat banayein. Example placeholders, actual values nahi:

```dotenv
NODE_ENV=production
PORT=4000
PUBLIC_SITE_URL=https://yourdomain.com
ADMIN_SECRET_KEY=FIRST_RANDOM_SECRET
SETTINGS_ENCRYPTION_KEY=SECOND_RANDOM_SECRET
MONGODB_URI=YOUR_ATLAS_CONNECTION_STRING
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_CHANNEL_USERNAME=
TELEGRAM_CHANNEL_ID=
TELEGRAM_MINI_APP_URL=https://yourdomain.com
MANUAL_UPI_ENABLED=false
MANUAL_UPI_ID=
MANUAL_UPI_NAME=Wish2027
RAZORPAY_ENABLED=false
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_LINK_ENABLED=false
RAZORPAY_PAYMENT_LINK=
BASEPAY_ENABLED=false
PAYMENT_MODE=demo
PAYMENT_NOTIFY_URL=https://yourdomain.com/api/payment/webhook
PAYMENT_RETURN_URL=https://yourdomain.com/?payment=success
```

`SETTINGS_ENCRYPTION_KEY` template mein na ho to add karein. Baaki template review karein; unused `REPLACE_...` especially token/payment keys blank karein. Nano save: **Ctrl+O**, Enter; exit **Ctrl+X**. Mac par bhi Control key hai, Command nahi. `.env` GitHub par commit/share na karein.

Panel values `.env` se higher priority par hain; blank secret field ka matlab unchanged. `ADMIN_SECRET_KEY` aur `SETTINGS_ENCRYPTION_KEY` panel se change nahi hote. Encryption key kho/change hone par pehle saved encrypted secrets ko dobara enter karna padega. Mongo/port jaise settings restart-required hain; Compose port 4000 fixed hai, ise bina reverse proxy/compose samjhe change na karein. CMS VIP price/env defaults ko override kar sakta hai.

## 8. Caddy domain / HTTPS — VPS terminal

Pehle DNS A record verify karein. VPS par:

```bash
cd ~/wish2027
nano Caddyfile
```

`wish2027.in` ko apne domain se replace karein. Example:

```caddy
yourdomain.com {
    reverse_proxy app:4000
}
```

`www` chahiye aur DNS configured hai to first line `yourdomain.com, www.yourdomain.com {` bana sakte hain. Save: Ctrl+O, Enter, Ctrl+X. Caddy automatically TLS certificate ke liye TCP 80/443 tak public reachability chahta hai. **Caddyfile tracked hai**, isliye future `git pull` par local domain edit conflict kar sakta hai; update section ka backup procedure follow karein.

## 9. First deploy aur tests — VPS terminal

```bash
cd ~/wish2027
sudo docker compose -f docker-compose.prod.yaml up -d --build
sudo docker compose -f docker-compose.prod.yaml ps
sudo docker compose -f docker-compose.prod.yaml logs --tail=100 app caddy
```

DNS propagation/certificate issuance mein time lag sakta hai. `yourdomain.com` replace karke check:

```bash
curl -fsS https://yourdomain.com/api/health
```

Mac/Windows browser mein `https://yourdomain.com`, aur admin `https://yourdomain.com/admin` open karein. Admin key `.env` wala secret hai. Logs mein MongoDB connection check karein; health endpoint alone end-to-end payment verify nahi karta.

Admin → Settings mein payment method enable + required credentials save karein. Pehle provider test mode mein order, webhook aur verification test karein. Razorpay webhook: `https://yourdomain.com/api/payment/razorpay/webhook`; dashboard wala webhook secret panel mein set karein. Manual UPI requires manual UTR verification/approval. BasePay has ₹100 minimum. Telegram bot token set karte waqt same bot ki doosri polling instance stop karein.

## 10. Future code update — IMPORTANT: backup first

Ye section **har deploy/update** par follow karein. Update se pehle confirm karein naya code GitHub `main` mein merged hai. App rebuild se container recreate ho sakta hai. `git pull` `.env` ko update nahi karta, aur tracked `Caddyfile` mein local domain edit conflict kar sakta hai.

### 10A. VPS se connect

**Mac:**

```bash
ssh -i ~/.ssh/wish2027_vps -p YOUR_SSH_PORT YOUR_USER@YOUR_VPS_IP
```

**Windows PowerShell:**

```powershell
ssh -i "$HOME\.ssh\wish2027_vps" -p YOUR_SSH_PORT YOUR_USER@YOUR_VPS_IP
```

### 10B. Backup: database, settings, CMS, audio, Caddyfile

1. **MongoDB Atlas ka separate backup/export** lein aur restore verify karein. Hostinger VPS backup se Atlas database automatically backed up nahi hota. Real payment/VIP data ke liye free M0 tier mein built-in backup assume na karein.
2. `.env` aur stable encryption key ka separate encrypted/offsite backup rakhein. Neeche VPS-local file backup offsite disaster backup ka substitute nahi hai.
3. **VPS terminal**, project directory se (app currently running honi chahiye):

```bash
cd ~/wish2027
BACKUP_DIR="$HOME/wish2027-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
printf 'Backup folder: %s\n' "$BACKUP_DIR"
cp -p Caddyfile "$BACKUP_DIR/Caddyfile"
sudo docker compose -f docker-compose.prod.yaml cp app:/app/server/cmsData.json "$BACKUP_DIR/cmsData.json"
sudo docker compose -f docker-compose.prod.yaml cp app:/data/runtimeSettings.json "$BACKUP_DIR/runtimeSettings.json"
```

Agar `runtimeSettings.json` abhi create nahi hua, settings kabhi panel se save nahi hui ho sakti hain; verify karein. **Kisi unexpected backup error par update stop karein**, pehle reason check karein. Backup mein credentials/secrets ho sakte hain; permission restrict karein, encrypt karein aur secure offsite copy rakhein.

Audio ko sirf agar aapne upload kiya hai tab backup karein (VPS terminal):

```bash
mkdir -p "$BACKUP_DIR/audio"
sudo docker compose -f docker-compose.prod.yaml exec -T app sh -c 'cd /app/public/assets && set -- custom-audio.*; [ -f "$1" ] || exit 0; tar -cf - "$@"' > "$BACKUP_DIR/audio.tar"
```

Agar multiple custom audio extensions hain, archive mein sab files verify karein; bina uploaded audio ke empty file aa sakti hai. More reliable option: Hostinger console se container `/app/public/assets/custom-audio.*` separately secure location mein copy karein. **Backup listing aur restore test karke hi** aage badhein. `$BACKUP_DIR` current SSH shell mein hi set hai; disconnect hone par correct saved directory path dobara set karein.

### 10C. Git pull safely — VPS terminal

```bash
cd ~/wish2027
git status -sb
```

Agar `Caddyfile` ke alawa unexpected local changes hain, **stop karein** aur samajhkar backup/resolve karein; blindly discard na karein. Caddyfile ka verified backup 10B mein hai. Agar `git status` mein **sirf Caddyfile modified** hai, tracked version temporary restore karke pull karein:

```bash
git restore -- Caddyfile
git pull --ff-only origin main
```

Agar pull fail ho, aage na badhein. Caddyfile wapas laayein:

```bash
cp "$BACKUP_DIR/Caddyfile" Caddyfile
```

Pull succeed hone par bhi above `cp` run karein taaki aapka domain wapas rahe. Agar nayi release ne `Caddyfile` change kiya hai, backup blindly overwrite karne ke bajaye new changes aur aapka domain manually merge karein. `git status` par Caddyfile modified rehna expected hai.

### 10D. Rebuild and restore CMS/audio

```bash
sudo docker compose -f docker-compose.prod.yaml up -d --build
sudo docker compose -f docker-compose.prod.yaml ps
```

CMS file restore **before app restart**, kyunki CMS memory mein cached hota hai:

```bash
sudo docker compose -f docker-compose.prod.yaml cp "$BACKUP_DIR/cmsData.json" app:/app/server/cmsData.json
sudo docker compose -f docker-compose.prod.yaml restart app
```

Custom audio agar backup kiya tha, app container mein `public/assets` **aur** `dist/assets` dono mein restore karein, exact `custom-audio.mp3` / `.wav` / `.ogg` / `.m4a` filename ke saath. Example sirf MP3 ke liye, jab verified individual backup file exist karti ho:

```bash
sudo docker compose -f docker-compose.prod.yaml cp "$BACKUP_DIR/custom-audio.mp3" app:/app/public/assets/custom-audio.mp3
sudo docker compose -f docker-compose.prod.yaml cp "$BACKUP_DIR/custom-audio.mp3" app:/app/dist/assets/custom-audio.mp3
```

10B ka `audio.tar` local backup mein hai. MP3 nikalne se pehle archive list check karein: `tar -tf "$BACKUP_DIR/audio.tar"`. Agar usmein `custom-audio.mp3` hai: `tar -xf "$BACKUP_DIR/audio.tar" -C "$BACKUP_DIR" custom-audio.mp3`, phir upar copy commands chalayein. Agar upload nahi hai, audio steps skip karein. File formats aur actual file names verify karein. Audio and CMS ke persistent volume ka replacement nahi hai ye manual procedure.

Settings named volume normally rebuild se survive karta hai; backup file ko automatically overwrite/restore **mat** karein. Agar volume loss ho, restore karne se pehle app stop karein, correct encryption key ensure karein aur operator-led restore test karein. Never run `docker compose down -v` unless intentionally destroying volumes with verified backups.

Verify:

```bash
sudo docker compose -f docker-compose.prod.yaml logs --tail=100 app caddy
curl -fsS https://yourdomain.com/api/health
```

Browser se CMS changes/audio, admin Settings, payment configuration aur Telegram bot check karein. Real payment test provider ke appropriate test mode se karein. Updates ke baad rollback/recovery ke liye pehle se tested backup aur previous release procedure rakhein.

## 11. `.env` ya admin settings update

**VPS terminal:**

```bash
cd ~/wish2027
nano .env
sudo docker compose -f docker-compose.prod.yaml up -d
sudo docker compose -f docker-compose.prod.yaml ps
```

`.env` edit karne par container environment reload ke liye recreate chahiye; `restart app` alone environment refresh nahi karta. Recreate CMS/audio loss kar sakta hai — **section 10B backup aur 10D restore first**. Panel Settings se saved overrides `.env` se higher priority par hain. Restart-required settings ke liye panel instructions follow karein, aur CMS/audio backup rakhein. Stable encryption key change na karein.

## 12. Daily operations — VPS terminal

Project directory mein pehle `cd ~/wish2027`:

```bash
# Services status
sudo docker compose -f docker-compose.prod.yaml ps
# Recent logs (secrets ko screenshots mein redact karein)
sudo docker compose -f docker-compose.prod.yaml logs --tail=100 app caddy
# Live logs se bahar: Ctrl+C
sudo docker compose -f docker-compose.prod.yaml logs -f app
# Disk aur memory
df -h
free -h
# App restart: existing env reuses, CMS disk par saved hona chahiye
sudo docker compose -f docker-compose.prod.yaml restart app
# Services stop/start; volumes delete na karein
sudo docker compose -f docker-compose.prod.yaml stop
sudo docker compose -f docker-compose.prod.yaml start
```

**Database clear:** Admin → Settings → Danger Zone app users/orders aur in-memory claims/metrics permanently delete karta hai; unrelated collections, CMS, settings nahi. Pehle verified Mongo backup aur paused payment/bot traffic chahiye; failure par partial deletion possible hai.

## 13. Troubleshooting

- **SSH fail:** correct IP/user/port/key; Hostinger console se firewall aur public key verify. Password/private key kisi ko na bhejein.
- **SSL/502:** DNS A record, Caddyfile domain, TCP 80/443, Hostinger firewall; `logs --tail=100 app caddy`.
- **Mongo disconnected/payment unavailable:** Atlas IP allowlist, database user, URI encoding, egress aur app logs check karein. Credentials redact karein.
- **Payment method missing:** Settings toggle + credentials + readiness; CMS VIP price, BasePay ₹100 minimum. Test provider integration.
- **Bot conflict:** ek hi bot token ki sirf ek active polling instance; saved token test aur logs check karein.
- **Build out of memory:** `free -h`, `df -h`; VPS upgrade consider karein. Capacity ko traffic se pehle load test karein.
- **Caddyfile git pull error:** section 10C follow karein; uncommitted changes blindly discard na karein.
- **Settings lost:** volume aur `SETTINGS_ENCRYPTION_KEY` backup verify karein; encryption key badalna old encrypted values unreadable karega.

## References

- [Hostinger VPS tutorials](https://www.hostinger.com/tutorials/vps)
- [Docker Ubuntu install](https://docs.docker.com/engine/install/ubuntu/)
- [MongoDB Atlas access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
- Repo documents: `VPS_HOSTING_GUIDE_HINGLISH.md`, `ADMIN_SETTINGS.md`, `ENV_KEYS_GUIDE.md`.
