'use strict';
/*
 * মাদ্রাসা ম্যানেজমেন্ট — portable self-hosted server
 * Storage: PostgreSQL (e.g. Neon) when DATABASE_URL is set — the app state is
 * kept as a single JSONB document; otherwise a local JSON file with atomic
 * writes. The only external dependency is `pg`, required lazily and only in
 * PostgreSQL mode, so plain local runs still need no npm packages.
 * Run: node server.js   (PORT from environment or .env, default 8080)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tls = require('node:tls');

// ---------- .env ----------
const ROOT = __dirname;
function loadEnv() {
  const p = path.join(ROOT, '.env');
  const env = {};
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}
const ENV = Object.assign({}, loadEnv(), process.env);
const PORT = parseInt(process.env.PORT || ENV.PORT || '8080', 10);
const DATA_DIR = ENV.DATA_DIR ? path.resolve(ENV.DATA_DIR) : path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

// ---------- database ----------
// Two storage backends with an identical data model and behavior:
//  - DATABASE_URL set   -> PostgreSQL (e.g. Neon free plan). The whole app
//    state lives as a single JSONB document (table `app_state`, one row).
//  - DATABASE_URL unset -> local JSON file (data/db.json), atomic writes.
const DATABASE_URL = ENV.DATABASE_URL || '';
const USE_PG = !!DATABASE_URL;
let pgPool = null;
let pgSaveChain = Promise.resolve();
let pgSaveQueued = false;

function emptyDb() {
  return {
    settings: { name: '', type: '', address: '' }, // legacy single-madrasa settings; kept only so old documents still load — live settings now live on each madrasa record
    madrasas: [],   // {id,name,type,address,createdAt} — one tenant per madrasa; name/type/address are that madrasa's settings
    accounts: [],   // {id,madrasaId,name,identifier,kind:'mobile'|'email',passHash,salt,role:'admin'|'teacher',designation,isActive,createdAt}
    sessions: [],   // {token,accountId,expiresAt}
    classes: [],    // {id,madrasaId,name,section,shift,time,monthlyFee,capacity,teacherAccountId}
    students: [],   // {id,madrasaId,name,guardian,phone,classId,monthlyFeeOverride,isActive,createdAt}
    attendance: [], // {id,madrasaId,classId,date,marks:{studentId:'present'|'absent'|'leave'}}
    bills: [],      // {id,madrasaId,studentId,classId,month,amount}
    payments: [],   // {id,madrasaId,billId,amount,paidAt,byAccountId}
    resets: []      // {id,accountId,codeHash,expiresAt,attempts}
  };
}
let db;
function fillDefaults() {
  const e = emptyDb();
  for (const k of Object.keys(e)) if (db[k] === undefined) db[k] = e[k];
}
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
    catch { db = emptyDb(); }
  } else db = emptyDb();
  fillDefaults();
}
// Queue a write of the current in-memory state to PostgreSQL. Writes are
// serialized on a promise chain and each one snapshots the latest state, so
// bursts of mutations collapse into consistent, in-order saves.
function pgPersist() {
  pgSaveChain = pgSaveChain.then(async () => {
    const doc = JSON.stringify(db);
    await pgPool.query(
      `INSERT INTO app_state (id, doc) VALUES (1, $1::jsonb)
       ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()`,
      [doc]
    );
  }).catch(e => console.error('Postgres save failed:', e.message));
  return pgSaveChain;
}
function pgPersistSoon() {
  if (pgSaveQueued) return;
  pgSaveQueued = true;
  setImmediate(() => { pgSaveQueued = false; pgPersist(); });
}
// Load the state from PostgreSQL into memory (DATABASE_URL mode).
async function initPg() {
  let Pool;
  try { ({ Pool } = require('pg')); }
  catch {
    console.error('DATABASE_URL is set but the "pg" package is not installed. Run: npm install');
    process.exit(1);
  }
  pgPool = new Pool({
    connectionString: DATABASE_URL,
    ssl: /sslmode=disable/.test(DATABASE_URL) ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
    max: 3
  });
  pgPool.on('error', e => console.error('Postgres pool error:', e.message));
  await pgPool.query(`CREATE TABLE IF NOT EXISTS app_state (
    id integer PRIMARY KEY,
    doc jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  const r = await pgPool.query('SELECT doc FROM app_state WHERE id = 1');
  if (r.rows.length && r.rows[0].doc != null) {
    db = typeof r.rows[0].doc === 'string' ? JSON.parse(r.rows[0].doc) : r.rows[0].doc;
  } else {
    db = emptyDb();
    await pgPersist();
  }
  fillDefaults();
}
// Multi-tenant migration: documents written before madrasas existed hold a
// single implicit tenant — the legacy `settings` object and rows with no
// madrasaId. Fold all of them into one default madrasa so existing accounts
// and data keep working unchanged. Idempotent; returns true when it changed
// anything (so the caller can persist).
function migrateTenants() {
  let changed = false;
  const hasLegacyRows = db.accounts.length || db.classes.length || db.students.length ||
    db.attendance.length || db.bills.length || db.payments.length ||
    (db.settings && (db.settings.name || db.settings.type || db.settings.address));
  if (!db.madrasas.length && hasLegacyRows) {
    db.madrasas.push({
      id: id(),
      name: (db.settings && db.settings.name) || '',
      type: (db.settings && db.settings.type) || '',
      address: (db.settings && db.settings.address) || '',
      createdAt: Date.now()
    });
    changed = true;
  }
  const fallback = db.madrasas[0];
  if (fallback) {
    for (const coll of ['accounts', 'classes', 'students', 'attendance', 'bills', 'payments']) {
      for (const row of db[coll]) if (!row.madrasaId) { row.madrasaId = fallback.id; changed = true; }
    }
  }
  return changed;
}
async function initDb() {
  if (USE_PG) await initPg(); else loadDb();
  if (migrateTenants()) {
    if (USE_PG) await pgPersist(); else saveDb();
  }
}
// Lazy, shared database initialization. Standalone mode initializes before
// listening; serverless mode (Vercel) initializes on the first API request,
// so merely importing this module never touches the database or the disk.
let dbInitPromise = null;
function ensureDb() {
  if (!dbInitPromise) dbInitPromise = initDb();
  return dbInitPromise;
}
let saveQueued = false;
function saveDb() {
  if (USE_PG) { pgPersistSoon(); return; }
  // atomic write: tmp file + fsync + rename
  const tmp = DB_FILE + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  fs.writeSync(fd, JSON.stringify(db));
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  fs.renameSync(tmp, DB_FILE);
}
function saveDbSoon() {
  if (saveQueued) return;
  saveQueued = true;
  setImmediate(() => { saveQueued = false; saveDb(); });
}
const id = () => crypto.randomUUID();

// ---------- helpers ----------
function normalizeIdentifier(raw) {
  const s = String(raw || '').trim();
  if (s.includes('@')) return { identifier: s.toLowerCase(), kind: 'email' };
  let d = s.replace(/[\s\-()]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (/^01\d{9}$/.test(d)) d = '880' + d.slice(1);
  return { identifier: '+' + d, kind: 'mobile' };
}
function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}
function newAccountPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, passHash: hashPassword(password, salt) };
}
function checkPassword(account, password) {
  const h = hashPassword(password, account.salt);
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(account.passHash, 'hex'));
}
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function currentSession(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = db.sessions.find(x => x.token === token);
  if (!s || s.expiresAt < Date.now()) return null;
  const account = db.accounts.find(a => a.id === s.accountId);
  if (!account || !account.isActive) return null;
  return { token, account };
}
function send(res, code, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers));
  res.end(body);
}
const err = (res, code, message) => send(res, code, { ok: false, error: message });
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
    req.on('error', reject);
  });
}
function publicAccount(a) {
  return { id: a.id, madrasaId: a.madrasaId || null, name: a.name, identifier: a.identifier, kind: a.kind, role: a.role, designation: a.designation || '', isActive: a.isActive };
}
// Tenant scope always comes from the logged-in account, never from the client.
function myMadrasa(account) {
  return db.madrasas.find(m => m.id === account.madrasaId) || null;
}
function settingsOf(account) {
  const m = myMadrasa(account);
  return m ? { name: m.name || '', type: m.type || '', address: m.address || '' } : { name: '', type: '', address: '' };
}
function teacherClassIds(account) {
  return db.classes.filter(c => c.madrasaId === account.madrasaId && c.teacherAccountId === account.id).map(c => c.id);
}
function canAccessClass(account, classId) {
  const c = db.classes.find(x => x.id === classId);
  if (!c || c.madrasaId !== account.madrasaId) return false;
  if (account.role === 'admin') return true;
  return c.teacherAccountId === account.id;
}
// A teacherAccountId is only honoured when it names a teacher of the same madrasa.
function validTeacherId(account, teacherAccountId) {
  if (!teacherAccountId) return null;
  const t = db.accounts.find(a => a.id === teacherAccountId && a.role === 'teacher' && a.madrasaId === account.madrasaId);
  return t ? t.id : null;
}
function billPaid(billId) {
  return db.payments.filter(p => p.billId === billId).reduce((s, p) => s + p.amount, 0);
}
function monthSummary(month, scopeClassIds, madrasaId) {
  const bills = db.bills.filter(b => b.month === month && b.madrasaId === madrasaId && (!scopeClassIds || scopeClassIds.includes(b.classId)));
  let billed = 0, collected = 0, dueCount = 0;
  for (const b of bills) {
    billed += b.amount;
    const paid = billPaid(b.id);
    collected += paid;
    if (paid < b.amount) dueCount++;
  }
  return { billed, collected, dueAmount: billed - collected, dueCount, invoiceCount: bills.length, percent: billed ? Math.round(collected * 100 / billed) : 0 };
}

// ---------- minimal SMTP sender (Gmail, implicit TLS port 465 or STARTTLS 587) ----------
function smtpSend({ host, port, user, pass, from, to, subject, text }) {
  return new Promise((resolve, reject) => {
    const secure = Number(port) === 465;
    const { connect } = require('node:net');
    let sock, buf = '', stage = 0;
    const lines = [];
    function write(s) { sock.write(s + '\r\n'); }
    function upgrade() {
      sock.removeAllListeners('data');
      sock = tls.connect({ socket: sock, servername: host }, () => {
        sock.on('data', onData);
        stage = 1; // after STARTTLS, server sends nothing; we send EHLO again
        write(`EHLO localhost`);
      });
      sock.on('error', reject);
    }
    function onData(d) {
      buf += d.toString();
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, idx); buf = buf.slice(idx + 2);
        lines.push(line);
        if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) handle(line);
      }
    }
    function handle(line) {
      const code = line.slice(0, 3);
      try {
        if (stage === 0) { // greeting
          if (code !== '220') throw new Error('SMTP greeting: ' + line);
          write(`EHLO localhost`);
          stage = secure ? 2 : 1;
        } else if (stage === 1) { // EHLO done (plain) -> STARTTLS, or post-TLS EHLO done -> auth
          if (!secure && lines.join('\n').includes('STARTTLS') && !handle.tlsDone) {
            handle.tlsDone = true; write('STARTTLS'); stage = 99;
          } else { write('AUTH LOGIN'); stage = 3; }
        } else if (stage === 99) {
          if (code !== '220') throw new Error('STARTTLS: ' + line);
          lines.length = 0; upgrade();
        } else if (stage === 3) { write(Buffer.from(user).toString('base64')); stage = 4; }
        else if (stage === 4) { write(Buffer.from(pass).toString('base64')); stage = 5; }
        else if (stage === 5) {
          if (code !== '235') throw new Error('SMTP auth failed: ' + line);
          write(`MAIL FROM:<${from}>`); stage = 6;
        } else if (stage === 6) { write(`RCPT TO:<${to}>`); stage = 7; }
        else if (stage === 7) { write('DATA'); stage = 8; }
        else if (stage === 8) {
          const msg = `From: ${from}\r\nTo: ${to}\r\nSubject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${text}\r\n.`;
          write(msg); stage = 9;
        } else if (stage === 9) { write('QUIT'); sock.end(); resolve(true); }
      } catch (e) { try { sock.destroy(); } catch {} reject(e); }
    }
    sock = connect(Number(port), host, () => {});
    sock.on('data', onData);
    sock.on('error', reject);
    setTimeout(() => reject(new Error('SMTP timeout')), 20000);
  });
}
function smtpConfigured() {
  return !!(ENV.SMTP_HOST && ENV.SMTP_USER && ENV.SMTP_PASS);
}
async function sendResetEmail(to, code) {
  await smtpSend({
    host: ENV.SMTP_HOST, port: ENV.SMTP_PORT || 465,
    user: ENV.SMTP_USER, pass: ENV.SMTP_PASS,
    from: ENV.SMTP_FROM || ENV.SMTP_USER, to,
    subject: 'মাদ্রাসা ম্যানেজমেন্ট — পাসওয়ার্ড রিকভারি কোড',
    text: `আপনার পাসওয়ার্ড রিকভারি কোড: ${code}\nকোডটি ১০ মিনিট বৈধ থাকবে। আপনি এই কোড না চেয়ে থাকলে বার্তাটি উপেক্ষা করুন।`
  });
}

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname;
  const method = req.method;
  const body = (method === 'POST' || method === 'PUT') ? await readBody(req) : {};
  const sess = currentSession(req);
  const needAuth = () => { if (!sess) { err(res, 401, 'লগইন সেশন শেষ হয়ে গেছে। আবার লগইন করুন।'); return true; } return false; };
  const needAdmin = () => { if (needAuth()) return true; if (sess.account.role !== 'admin') { err(res, 403, 'এই কাজটি শুধু প্রধান পরিচালক করতে পারবেন।'); return true; } return false; };

  // ----- auth -----
  if (p === '/api/auth/state' && method === 'GET') {
    return send(res, 200, { ok: true, hasAccount: db.accounts.length > 0, user: sess ? publicAccount(sess.account) : null, smtpConfigured: smtpConfigured() });
  }
  if (p === '/api/auth/register' && method === 'POST') {
    // Public registration always opens a NEW madrasa and makes the registrant
    // its প্রধান পরিচালক. It never joins an existing madrasa — teacher
    // accounts are still created by each madrasa's own admin only.
    const madrasaName = String(body.madrasaName || '').trim();
    if (!madrasaName) return err(res, 400, 'মাদ্রাসার নাম দিন।');
    const { identifier, kind } = normalizeIdentifier(body.identifier);
    if (!body.name || !identifier || !body.password || String(body.password).length < 6)
      return err(res, 400, 'পরিচালকের নাম, মোবাইল/Gmail এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
    if (db.accounts.some(x => x.identifier === identifier))
      return err(res, 400, 'এই মোবাইল/Gmail দিয়ে আগেই একটি অ্যাকাউন্ট আছে। লগইন করুন, অথবা অন্য মোবাইল/Gmail ব্যবহার করুন।');
    const m = { id: id(), name: madrasaName, type: '', address: '', createdAt: Date.now() };
    db.madrasas.push(m);
    const a = Object.assign({ id: id(), madrasaId: m.id, name: String(body.name).trim(), identifier, kind, role: 'admin', designation: 'প্রধান পরিচালক', isActive: true, createdAt: Date.now() }, newAccountPassword(body.password));
    db.accounts.push(a);
    const token = startSession(a);
    saveDb();
    return send(res, 200, { ok: true, user: publicAccount(a) }, sessionCookie(token));
  }
  if (p === '/api/auth/login' && method === 'POST') {
    const { identifier } = normalizeIdentifier(body.identifier);
    const a = db.accounts.find(x => x.identifier === identifier);
    if (!a || !checkPassword(a, body.password || '')) return err(res, 401, 'মোবাইল/Gmail বা পাসওয়ার্ড মেলেনি।');
    if (!a.isActive) return err(res, 403, 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। প্রধান পরিচালকের সাথে যোগাযোগ করুন।');
    const token = startSession(a);
    saveDb();
    return send(res, 200, { ok: true, user: publicAccount(a) }, sessionCookie(token));
  }
  if (p === '/api/auth/logout' && method === 'POST') {
    if (sess) db.sessions = db.sessions.filter(s => s.token !== sess.token);
    saveDb();
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' });
  }
  if (p === '/api/auth/request-reset' && method === 'POST') {
    const { identifier, kind } = normalizeIdentifier(body.identifier);
    const a = db.accounts.find(x => x.identifier === identifier);
    if (!a) return send(res, 200, { ok: true, status: 'not_found' });
    if (kind === 'mobile') return send(res, 200, { ok: true, status: 'sms_unavailable' });
    if (!smtpConfigured()) return send(res, 200, { ok: true, status: 'smtp_not_configured' });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    db.resets = db.resets.filter(r => r.accountId !== a.id);
    db.resets.push({ id: id(), accountId: a.id, codeHash: sha256(code), expiresAt: Date.now() + 10 * 60 * 1000, attempts: 0 });
    saveDb();
    try { await sendResetEmail(a.identifier, code); }
    catch (e) { return send(res, 200, { ok: true, status: 'send_failed' }); }
    return send(res, 200, { ok: true, status: 'sent' });
  }
  if (p === '/api/auth/reset' && method === 'POST') {
    const { identifier } = normalizeIdentifier(body.identifier);
    const a = db.accounts.find(x => x.identifier === identifier);
    const r = a && db.resets.find(x => x.accountId === a.id);
    if (!a || !r) return err(res, 400, 'আগে রিকভারি কোড চান।');
    if (r.expiresAt < Date.now()) { db.resets = db.resets.filter(x => x.id !== r.id); saveDb(); return err(res, 400, 'কোডের মেয়াদ শেষ হয়ে গেছে। আবার কোড চান।'); }
    if (r.attempts >= 5) return err(res, 400, 'বেশি বার ভুল কোড দেওয়া হয়েছে। আবার কোড চান।');
    if (sha256(String(body.code || '').trim()) !== r.codeHash) {
      r.attempts++; saveDb(); return err(res, 400, 'কোড মেলেনি। আবার চেষ্টা করুন।');
    }
    if (!body.newPassword || String(body.newPassword).length < 6) return err(res, 400, 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    Object.assign(a, newAccountPassword(body.newPassword));
    db.resets = db.resets.filter(x => x.accountId !== a.id);
    db.sessions = db.sessions.filter(s => s.accountId !== a.id);
    const token = startSession(a);
    saveDb();
    return send(res, 200, { ok: true, user: publicAccount(a) }, sessionCookie(token));
  }
  if (p === '/api/auth/change-password' && method === 'POST') {
    if (needAuth()) return;
    const a = sess.account;
    if (!checkPassword(a, body.currentPassword || '')) return err(res, 400, 'বর্তমান পাসওয়ার্ড মেলেনি।');
    if (!body.newPassword || String(body.newPassword).length < 6) return err(res, 400, 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    Object.assign(a, newAccountPassword(body.newPassword));
    db.sessions = db.sessions.filter(s => s.accountId !== a.id || s.token === sess.token);
    saveDb();
    return send(res, 200, { ok: true });
  }

  // everything below needs login
  if (needAuth()) return;
  const me = sess.account;

  // ----- settings (the caller's own madrasa record) -----
  if (p === '/api/settings' && method === 'GET') return send(res, 200, { ok: true, settings: settingsOf(me) });
  if (p === '/api/settings' && method === 'PUT') {
    if (needAdmin()) return;
    const m = myMadrasa(me);
    if (!m) return err(res, 404, 'মাদ্রাসা পাওয়া যায়নি।');
    m.name = String(body.name || ''); m.type = String(body.type || ''); m.address = String(body.address || '');
    saveDb();
    return send(res, 200, { ok: true, settings: settingsOf(me) });
  }

  // ----- teachers (admin) -----
  if (p === '/api/teachers' && method === 'GET') {
    if (needAdmin()) return;
    return send(res, 200, { ok: true, teachers: db.accounts.filter(a => a.role === 'teacher' && a.madrasaId === me.madrasaId).map(publicAccount) });
  }
  if (p === '/api/teachers' && method === 'POST') {
    if (needAdmin()) return;
    const { identifier, kind } = normalizeIdentifier(body.identifier);
    if (!body.name || !identifier || !body.password || String(body.password).length < 6)
      return err(res, 400, 'নাম, মোবাইল/Gmail এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
    if (db.accounts.some(a => a.identifier === identifier)) return err(res, 400, 'এই মোবাইল/Gmail দিয়ে আগেই অ্যাকাউন্ট আছে।');
    const a = Object.assign({ id: id(), madrasaId: me.madrasaId, name: String(body.name).trim(), identifier, kind, role: 'teacher', designation: String(body.designation || 'শিক্ষক'), isActive: true, createdAt: Date.now() }, newAccountPassword(body.password));
    db.accounts.push(a);
    saveDb();
    return send(res, 200, { ok: true, teacher: publicAccount(a) });
  }
  const tm = p.match(/^\/api\/teachers\/([^/]+)(\/active|\/password)?$/);
  if (tm && method !== 'GET') {
    if (needAdmin()) return;
    const a = db.accounts.find(x => x.id === tm[1] && x.role === 'teacher' && x.madrasaId === me.madrasaId);
    if (!a) return err(res, 404, 'শিক্ষক পাওয়া যায়নি।');
    if (tm[2] === '/active' && method === 'POST') {
      a.isActive = !!body.isActive;
      if (!a.isActive) db.sessions = db.sessions.filter(s => s.accountId !== a.id);
    } else if (tm[2] === '/password' && method === 'POST') {
      if (!body.password || String(body.password).length < 6) return err(res, 400, 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      Object.assign(a, newAccountPassword(body.password));
      db.sessions = db.sessions.filter(s => s.accountId !== a.id);
    } else if (!tm[2] && method === 'PUT') {
      if (body.name) a.name = String(body.name).trim();
      if (body.designation !== undefined) a.designation = String(body.designation);
    } else if (!tm[2] && method === 'DELETE') {
      db.accounts = db.accounts.filter(x => x.id !== a.id);
      db.sessions = db.sessions.filter(s => s.accountId !== a.id);
      for (const c of db.classes) if (c.teacherAccountId === a.id) c.teacherAccountId = null;
    } else return err(res, 404, 'পাওয়া যায়নি।');
    saveDb();
    return send(res, 200, { ok: true });
  }

  // ----- classes -----
  if (p === '/api/classes' && method === 'GET') {
    let list = db.classes.filter(c => c.madrasaId === me.madrasaId);
    if (me.role === 'teacher') list = list.filter(c => c.teacherAccountId === me.id);
    const out = list.map(c => Object.assign({}, c, {
      studentCount: db.students.filter(s => s.classId === c.id && s.isActive).length,
      teacherName: c.teacherAccountId ? (db.accounts.find(a => a.id === c.teacherAccountId) || {}).name || '' : ''
    }));
    return send(res, 200, { ok: true, classes: out });
  }
  if (p === '/api/classes' && method === 'POST') {
    if (needAdmin()) return;
    if (!body.name) return err(res, 400, 'শ্রেণির নাম দিন।');
    const c = { id: id(), madrasaId: me.madrasaId, name: String(body.name).trim(), section: String(body.section || ''), shift: String(body.shift || ''), time: String(body.time || ''), monthlyFee: Number(body.monthlyFee) || 0, capacity: Number(body.capacity) || 0, teacherAccountId: validTeacherId(me, body.teacherAccountId) };
    db.classes.push(c);
    saveDb();
    return send(res, 200, { ok: true, class: c });
  }
  const cm = p.match(/^\/api\/classes\/([^/]+)$/);
  if (cm && method === 'PUT') {
    if (needAdmin()) return;
    const c = db.classes.find(x => x.id === cm[1] && x.madrasaId === me.madrasaId);
    if (!c) return err(res, 404, 'শ্রেণি পাওয়া যায়নি।');
    for (const k of ['name', 'section', 'shift', 'time']) if (body[k] !== undefined) c[k] = String(body[k]);
    if (body.monthlyFee !== undefined) c.monthlyFee = Number(body.monthlyFee) || 0;
    if (body.capacity !== undefined) c.capacity = Number(body.capacity) || 0;
    if (body.teacherAccountId !== undefined) c.teacherAccountId = validTeacherId(me, body.teacherAccountId);
    saveDb();
    return send(res, 200, { ok: true, class: c });
  }
  if (cm && method === 'DELETE') {
    if (needAdmin()) return;
    const cid = cm[1];
    if (!db.classes.some(x => x.id === cid && x.madrasaId === me.madrasaId)) return err(res, 404, 'শ্রেণি পাওয়া যায়নি।');
    const studentIds = db.students.filter(s => s.classId === cid).map(s => s.id);
    const billIds = db.bills.filter(b => b.classId === cid).map(b => b.id);
    db.payments = db.payments.filter(x => !billIds.includes(x.billId));
    db.bills = db.bills.filter(b => b.classId !== cid);
    db.attendance = db.attendance.filter(a => a.classId !== cid);
    db.students = db.students.filter(s => s.classId !== cid);
    db.classes = db.classes.filter(c => c.id !== cid);
    void studentIds;
    saveDb();
    return send(res, 200, { ok: true });
  }

  // ----- students -----
  if (p === '/api/students' && method === 'GET') {
    let list = db.students.filter(s => s.madrasaId === me.madrasaId);
    if (url.searchParams.get('classId')) list = list.filter(s => s.classId === url.searchParams.get('classId'));
    if (me.role === 'teacher') { const mine = teacherClassIds(me); list = list.filter(s => mine.includes(s.classId)); }
    return send(res, 200, { ok: true, students: list });
  }
  if (p === '/api/students' && method === 'POST') {
    if (!body.name || !body.classId) return err(res, 400, 'শিক্ষার্থীর নাম ও শ্রেণি দিন।');
    if (!canAccessClass(me, body.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    const s = { id: id(), madrasaId: me.madrasaId, name: String(body.name).trim(), guardian: String(body.guardian || ''), phone: String(body.phone || ''), classId: body.classId, monthlyFeeOverride: body.monthlyFeeOverride === '' || body.monthlyFeeOverride == null ? null : Number(body.monthlyFeeOverride), isActive: true, createdAt: Date.now() };
    db.students.push(s);
    saveDb();
    return send(res, 200, { ok: true, student: s });
  }
  const sm = p.match(/^\/api\/students\/([^/]+)$/);
  if (sm && method === 'PUT') {
    const s = db.students.find(x => x.id === sm[1] && x.madrasaId === me.madrasaId);
    if (!s) return err(res, 404, 'শিক্ষার্থী পাওয়া যায়নি।');
    if (!canAccessClass(me, s.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    if (body.classId && body.classId !== s.classId && !canAccessClass(me, body.classId)) return err(res, 403, 'নতুন শ্রেণিতে আপনার অনুমতি নেই।');
    for (const k of ['name', 'guardian', 'phone', 'classId']) if (body[k] !== undefined) s[k] = String(body[k]);
    if (body.monthlyFeeOverride !== undefined) s.monthlyFeeOverride = body.monthlyFeeOverride === '' || body.monthlyFeeOverride == null ? null : Number(body.monthlyFeeOverride);
    if (body.isActive !== undefined) s.isActive = !!body.isActive;
    saveDb();
    return send(res, 200, { ok: true, student: s });
  }
  if (sm && method === 'DELETE') {
    const s = db.students.find(x => x.id === sm[1] && x.madrasaId === me.madrasaId);
    if (!s) return err(res, 404, 'শিক্ষার্থী পাওয়া যায়নি।');
    if (!canAccessClass(me, s.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    const billIds = db.bills.filter(b => b.studentId === s.id).map(b => b.id);
    db.payments = db.payments.filter(x => !billIds.includes(x.billId));
    db.bills = db.bills.filter(b => b.studentId !== s.id);
    db.students = db.students.filter(x => x.id !== s.id);
    saveDb();
    return send(res, 200, { ok: true });
  }

  // ----- attendance -----
  if (p === '/api/attendance' && method === 'GET') {
    const classId = url.searchParams.get('classId'), date = url.searchParams.get('date');
    if (!canAccessClass(me, classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    const rec = db.attendance.find(a => a.classId === classId && a.date === date);
    const roster = db.students.filter(s => s.classId === classId && s.isActive)
      .map(s => ({ id: s.id, name: s.name, status: rec ? (rec.marks[s.id] || null) : null }));
    return send(res, 200, { ok: true, roster, taken: !!rec });
  }
  if (p === '/api/attendance' && method === 'POST') {
    if (!canAccessClass(me, body.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    if (!body.date || !body.marks) return err(res, 400, 'তারিখ ও হাজিরা দিন।');
    let rec = db.attendance.find(a => a.classId === body.classId && a.date === body.date);
    if (rec) rec.marks = body.marks; else db.attendance.push({ id: id(), madrasaId: me.madrasaId, classId: body.classId, date: body.date, marks: body.marks });
    saveDb();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/attendance/board' && method === 'GET') {
    const date = url.searchParams.get('date');
    let classes = db.classes.filter(c => c.madrasaId === me.madrasaId);
    if (me.role === 'teacher') classes = classes.filter(c => c.teacherAccountId === me.id);
    const board = classes.map(c => {
      const rec = db.attendance.find(a => a.classId === c.id && a.date === date);
      const total = db.students.filter(s => s.classId === c.id && s.isActive).length;
      let present = 0, absent = 0, leave = 0;
      if (rec) for (const v of Object.values(rec.marks)) { if (v === 'present') present++; else if (v === 'absent') absent++; else if (v === 'leave') leave++; }
      return { classId: c.id, name: c.name, taken: !!rec, total, present, absent, leave };
    });
    return send(res, 200, { ok: true, board });
  }

  // ----- bills & payments -----
  if (p === '/api/bills/generate' && method === 'POST') {
    if (needAdmin()) return;
    const month = String(body.month || '');
    if (!/^\d{4}-\d{2}$/.test(month)) return err(res, 400, 'মাস ঠিকমতো দিন (YYYY-MM)।');
    let created = 0;
    for (const s of db.students.filter(x => x.isActive && x.madrasaId === me.madrasaId)) {
      if (db.bills.some(b => b.studentId === s.id && b.month === month)) continue;
      const cls = db.classes.find(c => c.id === s.classId);
      const amount = s.monthlyFeeOverride != null ? s.monthlyFeeOverride : (cls ? cls.monthlyFee : 0);
      db.bills.push({ id: id(), madrasaId: me.madrasaId, studentId: s.id, classId: s.classId, month, amount });
      created++;
    }
    saveDb();
    return send(res, 200, { ok: true, created });
  }
  if (p === '/api/fees' && method === 'GET') {
    const month = url.searchParams.get('month');
    const scope = me.role === 'teacher' ? teacherClassIds(me) : null;
    const summary = monthSummary(month, scope, me.madrasaId);
    const bills = db.bills.filter(b => b.month === month && b.madrasaId === me.madrasaId && (!scope || scope.includes(b.classId))).map(b => {
      const s = db.students.find(x => x.id === b.studentId);
      const c = db.classes.find(x => x.id === b.classId);
      const paid = billPaid(b.id);
      return Object.assign({}, b, { studentName: s ? s.name : '', className: c ? c.name : '', paid, due: b.amount - paid });
    });
    return send(res, 200, { ok: true, summary, bills });
  }
  if (p === '/api/payments' && method === 'POST') {
    const bill = db.bills.find(b => b.id === body.billId);
    if (!bill || bill.madrasaId !== me.madrasaId) return err(res, 404, 'বিল পাওয়া যায়নি।');
    if (!canAccessClass(me, bill.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    const amount = Number(body.amount) || 0;
    if (amount <= 0) return err(res, 400, 'টাকার পরিমাণ দিন।');
    const pay = { id: id(), madrasaId: me.madrasaId, billId: bill.id, amount, paidAt: Date.now(), byAccountId: me.id };
    db.payments.push(pay);
    saveDb();
    const paid = billPaid(bill.id);
    return send(res, 200, { ok: true, payment: pay, paid, due: bill.amount - paid });
  }
  const pm = p.match(/^\/api\/payments\/([^/]+)$/);
  if (pm && method === 'DELETE') {
    if (needAdmin()) return;
    const pay = db.payments.find(x => x.id === pm[1]);
    const bill = pay && db.bills.find(b => b.id === pay.billId);
    if (!pay || !bill || bill.madrasaId !== me.madrasaId) return err(res, 404, 'জমা পাওয়া যায়নি।');
    db.payments = db.payments.filter(x => x.id !== pm[1]);
    saveDb();
    return send(res, 200, { ok: true });
  }

  // ----- dashboard & report -----
  if (p === '/api/dashboard' && method === 'GET') {
    const month = url.searchParams.get('month'), today = url.searchParams.get('today');
    const scope = me.role === 'teacher' ? teacherClassIds(me) : null;
    const classes = db.classes.filter(c => c.madrasaId === me.madrasaId && (!scope || scope.includes(c.id)));
    const att = classes.map(c => !!db.attendance.find(a => a.classId === c.id && a.date === today));
    return send(res, 200, {
      ok: true, settings: settingsOf(me),
      classCount: classes.length,
      studentCount: db.students.filter(s => s.isActive && s.madrasaId === me.madrasaId && (!scope || scope.includes(s.classId))).length,
      fees: monthSummary(month, scope, me.madrasaId),
      attendanceClassesDone: att.filter(Boolean).length,
      attendanceClassesTotal: classes.length
    });
  }
  if (p === '/api/report' && method === 'GET') {
    const month = url.searchParams.get('month');
    const scope = me.role === 'teacher' ? teacherClassIds(me) : null;
    const rows = db.classes.filter(c => c.madrasaId === me.madrasaId && (!scope || scope.includes(c.id))).map(c => {
      const bills = db.bills.filter(b => b.classId === c.id && b.month === month);
      let billed = 0, collected = 0;
      for (const b of bills) { billed += b.amount; collected += billPaid(b.id); }
      let present = 0, absent = 0, leave = 0;
      for (const a of db.attendance.filter(x => x.classId === c.id && x.date.startsWith(month))) {
        for (const v of Object.values(a.marks)) { if (v === 'present') present++; else if (v === 'absent') absent++; else if (v === 'leave') leave++; }
      }
      const total = present + absent + leave;
      return { classId: c.id, name: c.name, students: db.students.filter(s => s.classId === c.id && s.isActive).length, billed, collected, due: billed - collected, present, absent, leave, attendancePercent: total ? Math.round(present * 100 / total) : 0 };
    });
    const totals = rows.reduce((t, r) => ({ billed: t.billed + r.billed, collected: t.collected + r.collected, due: t.due + r.due }), { billed: 0, collected: 0, due: 0 });
    return send(res, 200, { ok: true, rows, totals });
  }
  if (p === '/api/student' && method === 'GET') {
    const s = db.students.find(x => x.id === url.searchParams.get('id'));
    if (!s) return err(res, 404, 'শিক্ষার্থী পাওয়া যায়নি।');
    if (!canAccessClass(me, s.classId)) return err(res, 403, 'এই শ্রেণিতে আপনার অনুমতি নেই।');
    const bills = db.bills.filter(b => b.studentId === s.id).map(b => Object.assign({}, b, { paid: billPaid(b.id) }));
    return send(res, 200, { ok: true, student: s, bills });
  }

  return err(res, 404, 'পাওয়া যায়নি।');
}
function startSession(account) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions = db.sessions.filter(s => s.expiresAt > Date.now());
  db.sessions.push({ token, accountId: account.id, expiresAt: Date.now() + SESSION_MS });
  return token;
}
function sessionCookie(token) {
  return { 'Set-Cookie': `sid=${token}; Path=/; Max-Age=${SESSION_MS / 1000}; HttpOnly; SameSite=Lax` };
}

// ---------- static / PWA ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function serveStatic(req, res, url) {
  let rel = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // SPA fallback
    const idx = path.join(PUBLIC_DIR, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    return res.end(fs.readFileSync(idx));
  }
  const ext = path.extname(file);
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (path.basename(file) === 'sw.js') headers['Cache-Control'] = 'no-cache';
  res.writeHead(200, headers);
  res.end(fs.readFileSync(file));
}

async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      await ensureDb();
      await api(req, res, url);
      if (USE_PG) {
        // Mutations queue their PostgreSQL write via setImmediate; on a
        // serverless platform the instance may freeze as soon as the
        // response ends, so let the queued write land before returning.
        await new Promise(r => setImmediate(r));
        await pgSaveChain;
      }
    } else serveStatic(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) err(res, 500, 'সার্ভারে সমস্যা হয়েছে।');
  }
}

// Serverless entry point: api/index.js re-exports this handler for Vercel.
// Importing this module has no side effects (no port, no database, no disk).
module.exports = handler;

// Standalone mode (`npm start` — Render, VPS, Docker): listen as before.
if (require.main === module) {
  const server = http.createServer(handler);
  ensureDb().then(() => {
    server.listen(PORT, '0.0.0.0', () =>
      console.log(`মাদ্রাসা ম্যানেজমেন্ট চলছে: http://localhost:${PORT}${USE_PG ? ' (PostgreSQL)' : ''}`));
  }).catch(e => {
    console.error('ডেটাবেসে যুক্ত হতে সমস্যা হয়েছে / Could not connect to the database:', e.message);
    process.exit(1);
  });
  // On shutdown (e.g. Render redeploy/sleep), let any queued Postgres write land.
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, () => {
      if (USE_PG) pgSaveChain.then(() => process.exit(0), () => process.exit(0));
      else process.exit(0);
    });
  }
}
