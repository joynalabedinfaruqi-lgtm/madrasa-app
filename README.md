# মাদ্রাসা ম্যানেজমেন্ট — Madrasa Management App

মাদ্রাসার হাজিরা, মাসিক বেতন, ভর্তি আর রিপোর্টের জন্য একটি সম্পূর্ণ বাংলা ওয়েব অ্যাপ।
যেকোনো Linux সার্ভারে নিজে হোস্ট করা যায়, অথবা Render + Neon-এ সম্পূর্ণ ফ্রি
(কার্ড ছাড়া) চালানো যায়। শুধু Node.js 20+ লাগে।

A complete Bengali madrasa management web app (attendance, monthly fees, admissions,
reports). Self-host it on any Linux VPS, or run it free on Render + Neon (no credit
card). Storage is dual-mode: set `DATABASE_URL` to a PostgreSQL connection string
and all data lives in PostgreSQL (one JSONB document — same data model); leave it
unset and data is stored in a single local JSON file with atomic writes. The only
npm dependency is `pg`, loaded only in PostgreSQL mode.

---

## যা যা আছে / Features

- **লগইন:** মোবাইল নম্বর বা Gmail + পাসওয়ার্ড (scrypt হ্যাশ), ৩০ দিনের সেশন
- **ভূমিকা:** লগইন পর্দা থেকে যেকোনো নতুন মাদ্রাসা নিজের **প্রধান পরিচালক (অ্যাডমিন)** অ্যাকাউন্ট
  খুলতে পারে — প্রতিটি মাদ্রাসা একটি আলাদা টেন্যান্ট, এক মাদ্রাসার তথ্য অন্য মাদ্রাসা দেখতে পায় না।
  সব **শিক্ষক** অ্যাকাউন্ট নিজ নিজ মাদ্রাসার অ্যাডমিন তৈরি করেন, শ্রেণির দায়িত্ব বণ্টন করেন
- **শিক্ষকরা পারেন:** নিজের শ্রেণির শিক্ষার্থী ভর্তি/সম্পাদনা, হাজিরা নেওয়া, বেতন জমা
- **শুধু অ্যাডমিন পারেন:** শ্রেণি তৈরি/মোছা, সেটিংস, মাসের বিল তৈরি, জমা মোছা, শিক্ষক ব্যবস্থাপনা
- **হোম:** এ মাসের বেতন আদায় (মোট বিল / জমা / বকেয়া / %), আজকের হাজিরার অগ্রগতি
- **রিপোর্ট:** শ্রেণিওয়ারি মাসিক আদায় ও উপস্থিতির হার
- **পাসওয়ার্ড রিকভারি:** Gmail SMTP সেট করলে ৬ ডিজিটের কোড ইমেইলে যায়
  (SMTP সেট না থাকলে অ্যাপের পর্দায় স্পষ্ট করে তা বলা হয়)
- **PWA:** ফোনের হোম স্ক্রিনে আইকনসহ "Install app" করা যায়
- **শুরুতে সম্পূর্ণ ফাঁকা** — প্রতিটি মাদ্রাসা নিজের নাম দিয়ে অ্যাকাউন্ট খুললেই ফাঁকা ড্যাশবোর্ড পায়

---

## Render + Neon — সম্পূর্ণ ফ্রি, কার্ড ছাড়া / Free deploy on Render + Neon

কার্ড না থাকলে এই পথটাই সবচেয়ে সহজ: অ্যাপ চলবে **Render**-এর ফ্রি ওয়েব
সার্ভিসে, আর সব তথ্য থাকবে **Neon**-এর ফ্রি PostgreSQL ডেটাবেসে। দুটোতেই
সাইনআপে কোনো কার্ড লাগে না।

> ⚠️ **Render-এর নিজের ফ্রি PostgreSQL ব্যবহার করবেন না** — Render ফ্রি
> ডেটাবেস তৈরির **৩০ দিন পর মুছে দেয়**, তথ্যসহ। Neon-এর ফ্রি প্ল্যানে এমন
> মেয়াদ নেই, তাই ডেটাবেস সবসময় Neon-এই রাখুন।

### ধাপ ১ — Neon-এ ফ্রি ডেটাবেস / Create the free Neon database

1. [neon.tech](https://neon.tech)-এ Google/GitHub দিয়ে সাইনআপ করুন (কার্ড লাগে না)।
2. New Project তৈরি করুন (নাম যেকোনো, যেমন `madrasa`)।
3. Dashboard থেকে **Connection string** কপি করুন
   (`postgres://...@....neon.tech/...?sslmode=require` আকারে থাকবে)।

### ধাপ ২ — Render-এ অ্যাপ তোলা / Deploy the app on Render

1. এই ফোল্ডারটা আপনার GitHub-এ একটি repo হিসেবে push করুন।
2. [render.com](https://render.com)-এ GitHub দিয়ে সাইনআপ করুন (কার্ড লাগে না)।
3. **New + → Blueprint** → repo-টা বেছে নিন। এই ফোল্ডারের `render.yaml`
   দেখে Render নিজে থেকেই ফ্রি ওয়েব সার্ভিস বানিয়ে দেবে
   (build: `npm install`, start: `npm start`, PORT Render নিজে বসায়)।
4. Render dashboard → আপনার সার্ভিস → **Environment**-এ বসান:
   - `DATABASE_URL` = ধাপ ১-এর Neon connection string
   - চাইলে `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` (Gmail app password) —
     ইমেইল দিয়ে পাসওয়ার্ড রিকভারির জন্য।
5. Deploy শেষ হলে Render-এর দেওয়া `https://....onrender.com` ঠিকানায়
   অ্যাপ খুলবে — প্রথমবার প্রধান পরিচালকের অ্যাকাউন্ট তৈরি করুন।
   Android Chrome-এ "Install app" দিয়ে হোম স্ক্রিনে আইকন বসানো যাবে।

### জেনে রাখুন / Good to know

- Render ফ্রি ওয়েব সার্ভিস ~১৫ মিনিট কেউ না ঢুকলে **ঘুমিয়ে যায়**; পরের
  বার খুললে জাগতে প্রায় ১ মিনিট লাগতে পারে। এটা ফ্রি প্ল্যানের নিয়ম।
- তথ্য Neon-এ একটাই JSONB ডকুমেন্ট হিসেবে থাকে (`app_state` টেবিল) —
  অ্যাপের আচরণ লোকাল সংস্করণের সঙ্গে হুবহু এক।
- `DATABASE_URL` না বসালে অ্যাপ লোকাল JSON ফাইলে ফিরে যায় — তাই Render-এ
  ওটা বসানো হয়েছে কিনা নিশ্চিত হোন, নইলে Render-এর ফাইল সিস্টেমে রাখা
  তথ্য redeploy-এ মুছে যাবে।

---

## Oracle Cloud (Always Free) Ubuntu VM-এ চালানো / Deploy on Oracle Cloud Ubuntu

### ধাপ ১ — সার্ভার তৈরি / Create the free server

1. [cloud.oracle.com](https://cloud.oracle.com)-এ Always Free অ্যাকাউন্ট খুলুন
   (সাইনআপে ব্যাংক কার্ড লাগে শুধু পরিচয় যাচাইয়ের জন্য)।
2. Home region হিসেবে **Singapore** বা **Mumbai** বেছে নিন (পরে বদলানো যায় না)।
3. Compute → Create instance:
   - Image: **Ubuntu 22.04 / 24.04**
   - Shape: **VM.Standard.A1.Flex** (ARM) — 2 OCPU, 12 GB RAM (Always Free সীমা)
   - Public IP চালু রাখুন, SSH key জোড়া ডাউনলোড করে সাবধানে রাখুন।
4. Networking → Security List-এ **80** ও **443** পোর্ট খুলুন
   (Source `0.0.0.0/0`, TCP)। সার্ভারের ভেতরের ফায়ারওয়ালের জন্যও নিচে ধাপ আছে।

### ধাপ ২ — ডোমেইন / Point your domain

আপনার ডোমেইনের DNS-এ একটি **A record** বসান → সার্ভারের public IP।
(HTTPS ও PWA ইনস্টলের জন্য ডোমেইন লাগবেই।)

### ধাপ ৩ — সার্ভারে লগইন ও Docker বসানো / Install Docker

```bash
ssh -i your-key.key ubuntu@YOUR_SERVER_IP

# Oracle-এর Ubuntu image-এ ডিফল্ট ফায়ারওয়াল খুলুন
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save

# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# একবার logout করে আবার login করুন
```

### ধাপ ৪ — অ্যাপ আপলোড ও চালু / Upload and run

আপনার কম্পিউটার/ফোন থেকে এই ফোল্ডারটা সার্ভারে পাঠান:

```bash
scp -i your-key.key -r madrasa-app ubuntu@YOUR_SERVER_IP:~/
```

সার্ভারে:

```bash
cd ~/madrasa-app
cp .env.example .env
nano .env        # Gmail SMTP তথ্য বসান (পাসওয়ার্ড রিকভারির জন্য; না চাইলে খালি রাখুন)
docker compose up -d --build
docker compose logs -f   # "মাদ্রাসা ম্যানেজমেন্ট চলছে" দেখলে ঠিক আছে
```

### ধাপ ৫ — nginx + HTTPS (Let's Encrypt)

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/madrasa` ফাইলে:

```nginx
server {
    listen 80;
    server_name your-domain.com;
    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/madrasa /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.com   # ফ্রি HTTPS; অটো-রিনিউ হয়ে যায়
```

ব্যস! এখন `https://your-domain.com` খুললেই অ্যাপ আসবে — প্রথমবার প্রধান পরিচালকের
অ্যাকাউন্ট তৈরি করুন। Android Chrome-এ খুললে "Install app / হোম স্ক্রিনে যোগ করুন"
দিয়ে আইকনসহ ইনস্টল করা যাবে।

### Docker ছাড়া সরাসরি Node দিয়ে / Without Docker (alternative)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
cd ~/madrasa-app && cp .env.example .env
nohup node server.js > app.log 2>&1 &
```

(সার্ভার রিস্টার্টে অটো-চালুর জন্য systemd service বানিয়ে নেওয়া ভালো।)

---

## ডেটা ও ব্যাকআপ / Data & backup

- **PostgreSQL মোডে** (`DATABASE_URL` বসানো থাকলে): সব তথ্য থাকে Neon/Postgres-এর
  `app_state` টেবিলে একটাই JSONB ডকুমেন্ট হিসেবে। ব্যাকআপ: Neon Console থেকে,
  অথবা `pg_dump` দিয়ে। Neon ফ্রি প্ল্যানে ডেটা মেয়াদোত্তীর্ণ হয় না।
- **লোকাল মোডে**: সব তথ্য থাকে একটাই ফাইলে: Docker ব্যবহার করলে `madrasa-data` volume-এর ভেতরে `db.json`;
  সরাসরি Node দিয়ে চালালে `madrasa-app/data/db.json`।
- লেখার সময় atomic write (fsync + rename) হয় — হঠাৎ সার্ভার বন্ধ হলেও ফাইল নষ্ট হয় না।
- **নিয়মিত ব্যাকআপ রাখুন** — সপ্তাহে একবার ফাইলটা কপি করে রাখলেই যথেষ্ট:

```bash
# Docker হলে:
docker cp madrasa-app:/app/data/db.json ~/db-backup-$(date +%F).json
# সরাসরি Node হলে:
cp ~/madrasa-app/data/db.json ~/db-backup-$(date +%F).json
```

## Gmail SMTP সেট করা / Enable email recovery

1. প্রধান পরিচালকের Google অ্যাকাউন্টে **2-Step Verification** চালু করুন।
2. Google Account → Security → **App passwords** থেকে ১৬ ডিজিটের app password তৈরি করুন।
3. `.env` ফাইলে `SMTP_USER`, `SMTP_PASS` (app password), `SMTP_FROM` বসিয়ে
   `docker compose up -d` দিয়ে রিস্টার্ট করুন।
4. SMS রিকভারি এখন নেই — মোবাইল অ্যাকাউন্টের জন্য শিক্ষকের পাসওয়ার্ড
   অ্যাডমিন প্যানেল থেকে বদলে দেওয়া যায়।

## নিরাপত্তা নোট / Security notes

- সবসময় **HTTPS** দিয়ে ব্যবহার করুন (উপরের certbot ধাপ)।
- `.env` ফাইল কারও সাথে শেয়ার করবেন না; app password কখনো মূল Gmail পাসওয়ার্ড নয়।
- সার্ভারের SSH key সাবধানে রাখুন, পাসওয়ার্ড-লগইন বন্ধ রাখুন।
