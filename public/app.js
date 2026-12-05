'use strict';
const $ = sel => document.querySelector(sel);
const app = $('#app');
const BN = '০১২৩৪৫৬৭৮৯';
const bn = n => String(n == null ? '' : n).replace(/\d/g, d => BN[d]);
const money = n => '৳' + bn(Number(n || 0).toLocaleString('en-IN'));
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const monthStr = () => todayStr().slice(0, 7);
const MONTHS_BN = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
const monthLabel = m => { const [y, mo] = m.split('-'); return MONTHS_BN[Number(mo) - 1] + ' ' + bn(y); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
function parseDateStr(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function fmtDateBn(s) {
  const d = parseDateStr(s);
  return {
    pill: bn(d.getDate()) + ' ' + MONTHS_BN[d.getMonth()] + ' ' + bn(d.getFullYear()),
    line: WEEKDAYS_BN[d.getDay()] + ', ' + bn(d.getDate()) + ' ' + MONTHS_BN[d.getMonth()]
  };
}
function shiftDate(s, delta) {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + delta);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ---------------- icons (inline SVG, one stroke style) ----------------
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.8V20a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20V9.8"/><path d="M9.5 21.5v-6h5v6"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>',
  clipboard: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-6"/><path d="M13 17V7"/><path d="M18 17v-9"/>',
  chevl: '<path d="m15 18-6-6 6-6"/>',
  chevr: '<path d="m9 18 6-6-6-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  atSign: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mosque: '<path d="M12 5V3"/><path d="M6 21v-6.2C6 10.6 9 9.2 12 5.8c3 3.4 6 4.8 6 9V21"/><path d="M3 21v-9"/><path d="M21 21v-9"/><path d="M1.8 12h2.4"/><path d="M19.8 12h2.4"/><path d="M10 21v-3.4a2 2 0 0 1 4 0V21"/><path d="M3.5 21h17"/>'
};
const icon = (name, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

let state = { user: null, tab: 'home', classId: null, classTab: 'att', detailFrom: 'classes', attDate: todayStr(), feeMonth: monthStr(), feeFilter: 'due', reportMonth: monthStr() };

const apiCache = new Map();
async function fetchJson(path, opts = {}) {
  const r = await fetch(path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const j = await r.json().catch(() => ({ ok: false, error: 'সার্ভার থেকে উত্তর পাওয়া যায়নি।' }));
  if (!j.ok) throw new Error(j.error || 'সমস্যা হয়েছে।');
  return j;
}
async function api(path, opts = {}) {
  const method = opts.method || 'GET';
  if (method !== 'GET') { apiCache.clear(); return fetchJson(path, opts); }
  if (apiCache.has(path)) {
    // Serve the cached copy instantly so taps respond at once, then
    // revalidate in the background and repaint only if data changed.
    const cached = apiCache.get(path);
    fetchJson(path, opts).then(fresh => {
      if (JSON.stringify(fresh) !== JSON.stringify(cached)) {
        apiCache.set(path, fresh);
        if (state.user && !$('#modal-bg')) renderTab();
      }
    }).catch(() => {});
    return cached;
  }
  const j = await fetchJson(path, opts);
  apiCache.set(path, j);
  return j;
}
function showLoad() {
  let d = $('#loadbar');
  if (!d) { d = document.createElement('div'); d.id = 'loadbar'; document.body.appendChild(d); }
  d.classList.add('on');
}
function hideLoad() { const d = $('#loadbar'); if (d) d.classList.remove('on'); }
function toast(msg, ok = true) {
  const d = document.createElement('div');
  d.className = ok ? 'okmsg' : 'err';
  d.style.cssText = 'position:fixed;left:14px;right:14px;bottom:88px;z-index:99;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.2)';
  d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 3200);
}

// ---------------- auth screens ----------------
function authScreen(mode, data = {}) {
  const hasAccount = data.hasAccount;
  app.innerHTML = `
  <div class="auth-hero">
    <div class="auth-arch"></div>
    <div class="auth-hero-in">
      <div class="auth-brand">
        <div class="logo-tile">${icon('mosque', 30)}</div>
        <div><h1>মাদ্রাসা ম্যানেজমেন্ট</h1><div class="sub">প্রশাসনিক পোর্টাল</div></div>
      </div>
      <div class="auth-tag"><span class="tag-dash"></span>সহজ পরিচালনা, এক জায়গায়</div>
      <div class="auth-head">প্রতিদিনের কাজ<br>এখন আরও সহজ।</div>
      <p class="auth-sub">হাজিরা, বেতন, ভর্তি ও রিপোর্ট—সবকিছু এক ড্যাশবোর্ডে।</p>
    </div>
  </div>
  <div class="auth-page">
  <div class="auth-card">
    ${mode === 'login' ? `
      <div class="card-head"><h2>লগইন করুন</h2><span class="secure-badge">${icon('lock', 15)}নিরাপদ লগইন</span></div>
      <label>মোবাইল নম্বর বা Gmail</label><div class="field"><span class="f-ic">${icon('atSign', 19)}</span><input id="li-id" inputmode="email" placeholder="আপনার নম্বর বা ইমেইল লিখুন"></div>
      <label>পাসওয়ার্ড</label><div class="field"><span class="f-ic">${icon('lock', 19)}</span><input id="li-pass" class="has-toggle" type="password" placeholder="আপনার পাসওয়ার্ড লিখুন"><button type="button" class="f-toggle" id="li-toggle">দেখুন</button></div>
      <p class="forgot-row"><a href="#" id="li-forgot">পাসওয়ার্ড ভুলে গেছেন?</a></p>
      <div id="li-err"></div>
      <button class="btn mt" id="li-btn">লগইন করুন <span class="btn-arrow">→</span></button>
      <div class="auth-divider"><span>অ্যাকাউন্ট সহায়তা</span></div>
      <button class="btn ghost" id="li-help">${icon('help', 19)}লগইন করতে সমস্যা হচ্ছে?</button>
      <p class="center mt muted">নতুন মাদ্রাসা? <a href="#" id="li-reg">নতুন মাদ্রাসার অ্যাকাউন্ট খুলুন</a></p>
    ` : mode === 'register' ? `
      <h2>নতুন মাদ্রাসার অ্যাকাউন্ট খুলুন</h2>
      <p class="muted">আপনার মাদ্রাসার জন্য নতুন অ্যাকাউন্ট খুলুন। আপনিই হবেন এই মাদ্রাসার প্রধান পরিচালক (অ্যাডমিন) — প্রতিটি মাদ্রাসার তথ্য সম্পূর্ণ আলাদা থাকে। শিক্ষকদের অ্যাকাউন্ট পরে আপনি ভেতর থেকে তৈরি করবেন।</p>
      <label>মাদ্রাসার নাম</label><input id="rg-madrasa" placeholder="মাদ্রাসার নাম">
      <label>পরিচালকের নাম</label><input id="rg-name" placeholder="আপনার নাম">
      <label>মোবাইল নম্বর বা Gmail</label><input id="rg-id" placeholder="01XXXXXXXXX বা example@gmail.com">
      <label>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input id="rg-pass" type="password" placeholder="পাসওয়ার্ড">
      <div id="rg-err"></div>
      <button class="btn mt" id="rg-btn">অ্যাকাউন্ট তৈরি করুন</button>
      <p class="center mt"><a href="#" id="rg-back">লগইনে ফিরুন</a></p>
    ` : `
      <h2>পাসওয়ার্ড ফেরত আনুন</h2>
      <label>মোবাইল নম্বর বা Gmail</label><input id="rs-id" placeholder="01XXXXXXXXX বা example@gmail.com">
      <div id="rs-msg"></div>
      <button class="btn mt" id="rs-send">রিকভারি কোড পাঠান</button>
      <div id="rs-step2" style="display:none">
        <label>৬ ডিজিটের কোড</label><input id="rs-code" inputmode="numeric" placeholder="কোড">
        <label>নতুন পাসওয়ার্ড</label><input id="rs-pass" type="password" placeholder="নতুন পাসওয়ার্ড">
        <button class="btn gold mt" id="rs-btn">নতুন পাসওয়ার্ড বসান</button>
      </div>
      <p class="center mt"><a href="#" id="rs-back">লগইনে ফিরুন</a></p>
    `}
  </div>
  <div class="auth-foot">
    <span class="af-status"><span class="af-dot"></span>সিস্টেম সচল</span>
    <span>সহায়তা প্রয়োজন?</span>
    <span class="logo-tile sm">${icon('mosque', 20)}</span>
  </div>
  </div>`;
  const errBox = id => { const e = $(id); return m => { e.innerHTML = `<div class="err">${esc(m)}</div>`; }; };
  if (mode === 'login') {
    $('#li-btn').onclick = async () => {
      try {
        const j = await api('/api/auth/login', { method: 'POST', body: { identifier: $('#li-id').value, password: $('#li-pass').value } });
        state.user = j.user; mainScreen();
      } catch (e) { errBox('#li-err')(e.message); }
    };
    $('#li-forgot').onclick = e => { e.preventDefault(); authScreen('reset', data); };
    $('#li-help').onclick = () => authScreen('reset', data);
    const pwField = $('#li-pass'), pwToggle = $('#li-toggle');
    pwToggle.onclick = () => {
      const show = pwField.type === 'password';
      pwField.type = show ? 'text' : 'password';
      pwToggle.textContent = show ? 'লুকান' : 'দেখুন';
      pwField.focus();
    };
    const reg = $('#li-reg'); if (reg) reg.onclick = e => { e.preventDefault(); authScreen('register', data); };
  } else if (mode === 'register') {
    $('#rg-btn').onclick = async () => {
      try {
        const j = await api('/api/auth/register', { method: 'POST', body: { madrasaName: $('#rg-madrasa').value, name: $('#rg-name').value, identifier: $('#rg-id').value, password: $('#rg-pass').value } });
        state.user = j.user; mainScreen();
      } catch (e) { errBox('#rg-err')(e.message); }
    };
    $('#rg-back').onclick = e => { e.preventDefault(); authScreen('login', data); };
  } else {
    $('#rs-send').onclick = async () => {
      const box = $('#rs-msg');
      try {
        const j = await api('/api/auth/request-reset', { method: 'POST', body: { identifier: $('#rs-id').value } });
        if (j.status === 'sent') { box.innerHTML = '<div class="okmsg">আপনার Gmail-এ ৬ ডিজিটের কোড পাঠানো হয়েছে। ১০ মিনিটের মধ্যে কোডটি বসান।</div>'; $('#rs-step2').style.display = 'block'; }
        else if (j.status === 'sms_unavailable') box.innerHTML = '<div class="err">মোবাইল নম্বরে SMS পাঠানোর ব্যবস্থা এখনো চালু হয়নি — SMS গেটওয়ে যুক্ত হলে এটি চালু হবে। Gmail দিয়ে খোলা অ্যাকাউন্টে ইমেইল কোড পাঠানো যায়।</div>';
        else if (j.status === 'smtp_not_configured') box.innerHTML = '<div class="err">ইমেইল পাঠানোর ব্যবস্থা (SMTP) এখনো সার্ভারে সেট করা হয়নি। সার্ভারের .env ফাইলে Gmail SMTP তথ্য বসালে রিকভারি কোড পাঠানো যাবে।</div>';
        else if (j.status === 'send_failed') box.innerHTML = '<div class="err">ইমেইল পাঠাতে সমস্যা হয়েছে। SMTP তথ্য ঠিক আছে কিনা দেখুন।</div>';
        else box.innerHTML = '<div class="err">এই মোবাইল/Gmail দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।</div>';
      } catch (e) { box.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    };
    $('#rs-btn').onclick = async () => {
      try {
        const j = await api('/api/auth/reset', { method: 'POST', body: { identifier: $('#rs-id').value, code: $('#rs-code').value, newPassword: $('#rs-pass').value } });
        state.user = j.user; toast('নতুন পাসওয়ার্ড বসানো হয়েছে'); mainScreen();
      } catch (e) { $('#rs-msg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    };
    $('#rs-back').onclick = e => { e.preventDefault(); authScreen('login', data); };
  }
}

// ---------------- main layout ----------------
const TABS = [
  ['home', 'home', 'হোম'], ['classes', 'book', 'শ্রেণি'], ['attendance', 'clipboard', 'হাজিরা'], ['fees', 'wallet', 'বেতন'], ['more', 'menu', 'আরও']
];
function mainScreen() {
  renderTab();
  // Warm the cache in the background so later tab taps render instantly.
  api('/api/classes').catch(() => {});
  api(`/api/dashboard?month=${monthStr()}&today=${todayStr()}`).catch(() => {});
}
function shell(content, opts = {}) {
  hideLoad();
  const u = state.user;
  app.innerHTML = `
  ${opts.bare ? '' : `<div class="topbar">
    <h1>${esc(state.settingsName || 'মাদ্রাসা ম্যানেজমেন্ট')}</h1>
    <div class="sub">${esc(u.name)} • ${u.role === 'admin' ? 'প্রধান পরিচালক' : esc(u.designation || 'শিক্ষক')}</div>
  </div>`}
  <div class="${opts.bare ? 'barewrap' : 'wrap'}" id="tab-content">${content}</div>
  <nav class="bottomnav">${TABS.map(([k, ic, label]) => `<button data-tab="${k}" class="${state.tab === k ? 'active' : ''}"><span class="ic">${icon(ic)}</span>${label}</button>`).join('')}</nav>`;
  document.querySelectorAll('.bottomnav button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.bottomnav button').forEach(x => x.classList.toggle('active', x === b));
    state.tab = b.dataset.tab; state.classId = null; renderTab();
  });
}
async function renderTab() {
  showLoad();
  try {
    if (state.tab === 'home') await tabHome();
    else if (state.tab === 'classes') await (state.classId ? tabClassDetail(state.classId) : tabClasses());
    else if (state.tab === 'attendance') await tabAttendance();
    else if (state.tab === 'fees') await tabFees();
    else if (state.tab === 'more') await tabMore();
  } catch (e) {
    hideLoad();
    if (/লগইন সেশন/.test(e.message)) { state.user = null; boot(); }
    else toast(e.message, false);
  }
}

// ---------------- home ----------------
async function tabHome() {
  const j = await api(`/api/dashboard?month=${monthStr()}&today=${todayStr()}`);
  state.settingsName = j.settings.name || '';
  const f = j.fees;
  shell(`
    ${j.settings.name ? '' : '<div class="card"><h3>স্বাগতম!</h3><p class="muted">প্রথমে "আরও" ট্যাবে গিয়ে মাদ্রাসার নাম বসান, তারপর শ্রেণি তৈরি করে শিক্ষার্থী ভর্তি করুন।</p></div>'}
    <div class="card">
      <div class="row"><h3 class="with-ic"><span class="ic-chip gold">${icon('wallet', 20)}</span>এ মাসের বেতন আদায় (${esc(monthLabel(monthStr()))})</h3><span class="chip purple">${bn(f.percent)}%</span></div>
      <div class="big-num">${money(f.collected)}</div>
      <div class="progress"><div style="width:${f.percent}%"></div></div>
      <p class="muted mt">মোট বিল ${money(f.billed)} • বকেয়া ${money(f.dueAmount)} • ${bn(f.dueCount)} জন</p>
    </div>
    <div class="grid2">
      <div class="card center stat"><span class="ic-chip lg">${icon('book', 22)}</span><div class="big-num">${bn(j.classCount)}</div><p class="muted">মোট শ্রেণি</p></div>
      <div class="card center stat"><span class="ic-chip lg gold">${icon('users', 22)}</span><div class="big-num">${bn(j.studentCount)}</div><p class="muted">মোট শিক্ষার্থী</p></div>
    </div>
    <div class="card">
      <div class="row"><h3 class="with-ic"><span class="ic-chip green">${icon('calendar', 20)}</span>আজকের হাজিরা</h3><span class="chip ${j.attendanceClassesDone === j.attendanceClassesTotal && j.attendanceClassesTotal > 0 ? 'green' : 'orange'}">${bn(j.attendanceClassesDone)}/${bn(j.attendanceClassesTotal)} শ্রেণি</span></div>
      <p class="muted">${j.attendanceClassesDone === j.attendanceClassesTotal && j.attendanceClassesTotal > 0 ? 'সব শ্রেণির হাজিরা নেওয়া হয়েছে।' : 'যেসব শ্রেণির হাজিরা বাকি, "হাজিরা" ট্যাব থেকে নিন।'}</p>
    </div>
    <div class="card"><h3>দ্রুত কাজ</h3>
      <div class="grid2 mt">
        <button class="btn ghost" id="q-att">${icon('clipboard', 18)}হাজিরা নিন</button>
        <button class="btn ghost" id="q-admit">${icon('userPlus', 18)}নতুন ভর্তি</button>
      </div>
    </div>`);
  $('#q-att').onclick = () => { state.tab = 'attendance'; renderTab(); };
  $('#q-admit').onclick = () => { state.tab = 'classes'; renderTab(); toast('যে শ্রেণিতে ভর্তি করবেন, সেই শ্রেণিতে ঢুকে "নতুন শিক্ষার্থী" চাপুন।'); };
}

// ---------------- classes ----------------
async function tabClasses() {
  const j = await api('/api/classes');
  const isAdmin = state.user.role === 'admin';
  shell(`
    ${j.classes.length === 0 ? '<div class="card center"><p class="muted">এখনো কোনো শ্রেণি তৈরি হয়নি।</p></div>' : ''}
    ${j.classes.map(c => `
      <div class="card" data-cls="${c.id}" style="cursor:pointer">
        <div class="row"><h3 class="with-ic"><span class="ic-chip sm">${icon('book', 17)}</span>${esc(c.name)}${c.section ? ' — ' + esc(c.section) : ''}</h3><span class="chip purple">${bn(c.studentCount)} শিক্ষার্থী</span></div>
        <p class="muted">${esc(c.shift || '')}${c.time ? ' • ' + esc(c.time) : ''} • মাসিক বেতন ${money(c.monthlyFee)}${c.teacherName ? ' • শিক্ষক: ' + esc(c.teacherName) : ''}</p>
      </div>`).join('')}
    ${isAdmin ? '<button class="fab" id="cls-add">+ নতুন শ্রেণি</button>' : ''}`);
  document.querySelectorAll('[data-cls]').forEach(el => el.onclick = () => openClass(el.dataset.cls, 'students', 'classes'));
  if (isAdmin) $('#cls-add').onclick = () => classForm();
}
async function teacherOptions(selected) {
  if (state.user.role !== 'admin') return '';
  const j = await api('/api/teachers');
  return `<label>দায়িত্বপ্রাপ্ত শিক্ষক</label><select id="cf-teacher"><option value="">— কেউ না —</option>${j.teachers.map(t => `<option value="${t.id}" ${t.id === selected ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;
}
async function classForm(c) {
  const tSel = await teacherOptions(c && c.teacherAccountId);
  openModal(`
    <h3>${c ? 'শ্রেণি সম্পাদনা' : 'নতুন শ্রেণি'}</h3>
    <label>শ্রেণির নাম</label><input id="cf-name" value="${esc(c?.name || '')}" placeholder="যেমন: প্রথম শ্রেণি">
    <label>বিভাগ/শাখা</label><input id="cf-section" value="${esc(c?.section || '')}" placeholder="ঐচ্ছিক">
    <label>শিফট</label><input id="cf-shift" value="${esc(c?.shift || '')}" placeholder="সকাল / দিন">
    <label>সময়</label><input id="cf-time" value="${esc(c?.time || '')}" placeholder="সকাল ৮:০০">
    <label>মাসিক বেতন (টাকা)</label><input id="cf-fee" type="number" value="${c ? c.monthlyFee : ''}" placeholder="২৫০">
    <label>আসন সংখ্যা</label><input id="cf-cap" type="number" value="${c ? c.capacity : ''}" placeholder="ঐচ্ছিক">
    ${tSel}
    <div id="cf-err"></div>
    <button class="btn mt" id="cf-save">${c ? 'সংরক্ষণ করুন' : 'শ্রেণি তৈরি করুন'}</button>
    ${c ? '<button class="btn danger mt" id="cf-del">শ্রেণি মুছে ফেলুন</button>' : ''}
    <button class="btn ghost mt" onclick="closeModal()">বন্ধ করুন</button>`);
  $('#cf-save').onclick = async () => {
    const body = { name: $('#cf-name').value, section: $('#cf-section').value, shift: $('#cf-shift').value, time: $('#cf-time').value, monthlyFee: $('#cf-fee').value, capacity: $('#cf-cap').value, teacherAccountId: $('#cf-teacher') ? $('#cf-teacher').value || null : undefined };
    try {
      if (c) await api('/api/classes/' + c.id, { method: 'PUT', body }); else await api('/api/classes', { method: 'POST', body });
      closeModal(); toast('সংরক্ষণ হয়েছে'); renderTab();
    } catch (e) { $('#cf-err').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  if (c) $('#cf-del').onclick = async () => {
    if (!confirm('এই শ্রেণি মুছলে তার সব শিক্ষার্থী, হাজিরা ও বেতনের তথ্যও মুছে যাবে। নিশ্চিত?')) return;
    await api('/api/classes/' + c.id, { method: 'DELETE' });
    state.classId = null; closeModal(); toast('শ্রেণি মোছা হয়েছে'); renderTab();
  };
}
function openClass(id, tab, from) {
  state.classId = id;
  state.classTab = tab;
  state.detailFrom = from;
  state.tab = 'classes';
  renderTab();
}
async function tabClassDetail(classId) {
  const month = monthStr();
  const [cj, sj, rj, fj] = await Promise.all([
    api('/api/classes'),
    api('/api/students?classId=' + classId),
    api(`/api/attendance?classId=${classId}&date=${state.attDate}`),
    api('/api/fees?month=' + month)
  ]);
  const c = cj.classes.find(x => x.id === classId);
  if (!c) { state.classId = null; return tabClasses(); }
  const isAdmin = state.user.role === 'admin';
  const students = sj.students;
  const paidCount = fj.bills.filter(b => b.classId === classId && b.due <= 0).length;
  const schedParts = [];
  if (c.shift) schedParts.push(esc(c.shift));
  let schedTime = c.time || '';
  if (c.shift && schedTime.startsWith(c.shift)) schedTime = schedTime.slice(c.shift.length).trim();
  if (schedTime) schedParts.push(esc(schedTime));
  else if (c.time && c.time !== c.shift) schedParts.push(esc(c.time));
  const dt = state.classTab || 'att';

  // ----- attendance sub-view -----
  const marks = {};
  rj.roster.forEach(s => { marks[s.id] = s.status || 'present'; });
  const fd = fmtDateBn(state.attDate);
  const attView = `
    <div class="datenav">
      <button class="dn-btn" id="att-prev">${icon('chevl', 20)}</button>
      <label class="date-pill">${icon('calendar', 18)}<span>${fd.pill}</span><input type="date" id="att-date" value="${state.attDate}"></label>
      <button class="dn-btn" id="att-next">${icon('chevr', 20)}</button>
    </div>
    <div class="att-sumline"><b>${fd.line}</b><span id="att-counts"></span></div>
    <p class="muted att-help">সবাইকে উপস্থিত ধরা আছে — যার অবস্থা বদলাতে চান, তার নামের পাশের বোতামে ট্যাপ করুন। প্রতি ট্যাপে অবস্থা বদলাবে: উপস্থিত → অনুপস্থিত → ছুটি। শেষে নিচের বোতামে হাজিরা সংরক্ষণ করুন।</p>
    ${rj.roster.length === 0 ? '<div class="card center"><p class="muted">এই শ্রেণিতে এখনো শিক্ষার্থী নেই।</p></div>' : `
    <div class="card att-list">
      ${rj.roster.map((s, i) => `<div class="att-row"><span class="att-serial">${bn(String(i + 1).padStart(2, '0'))}</span><span class="att-name">${esc(s.name)}</span><button class="status-pill" data-stu="${s.id}"></button></div>`).join('')}
    </div>
    <button class="btn att-save" id="att-save">হাজিরা সংরক্ষণ করুন</button>
    ${rj.taken ? '<p class="center muted mt">এই তারিখের হাজিরা আগেই নেওয়া হয়েছে — বদলে আবার সংরক্ষণ করতে পারেন।</p>' : ''}`}`;

  // ----- fees sub-view -----
  const fjM = state.feeMonth === month ? fj : await api('/api/fees?month=' + state.feeMonth);
  const fb = fjM.bills.filter(b => b.classId === classId);
  const fBilled = fb.reduce((s, b) => s + b.amount, 0);
  const fPaid = fb.reduce((s, b) => s + b.paid, 0);
  const feesView = `
    <div class="card">
      <label style="margin-top:0">মাস</label><input type="month" id="cd-fee-month" value="${state.feeMonth}">
      <p class="muted mt">${esc(monthLabel(state.feeMonth))} — এই শ্রেণির মোট বিল <b>${money(fBilled)}</b> • জমা <b>${money(fPaid)}</b> • বকেয়া <b>${money(fBilled - fPaid)}</b></p>
    </div>
    ${fb.length === 0 ? '<div class="card center"><p class="muted">এই মাসে এই শ্রেণির কোনো বিল নেই। বিল তৈরি করতে "বেতন" ট্যাবে যান।</p></div>' : fb.map(b => `
      <div class="card"><div class="row"><div><b>${esc(b.studentName)}</b><div class="muted">বিল ${money(b.amount)} • জমা ${money(b.paid)}</div></div>
      ${b.due > 0 ? `<span class="chip red">বকেয়া ${money(b.due)}</span>` : '<span class="chip green">পরিশোধ ✓</span>'}</div>
      ${b.due > 0 ? `<div class="row mt"><input type="number" id="cdpay-${b.id}" placeholder="টাকার পরিমাণ" style="flex:1"><button class="btn small" data-cdpay="${b.id}">জমা নিন</button></div>` : ''}
      </div>`).join('')}`;

  // ----- students sub-view -----
  const studentsView = `
    <div class="card">
      <h3>শিক্ষার্থী (${bn(students.length)} জন)</h3>
      ${students.length === 0 ? '<p class="muted mt">এই শ্রেণিতে এখনো শিক্ষার্থী নেই।</p>' : students.map(s => `
        <div class="list-item"><div><b>${esc(s.name)}</b><div class="muted">${esc(s.guardian || '')}${s.phone ? ' • ' + esc(s.phone) : ''} • বেতন ${money(s.monthlyFeeOverride != null ? s.monthlyFeeOverride : c.monthlyFee)}</div></div>
        <button class="btn ghost small" data-stu="${s.id}">বদলান</button></div>`).join('')}
    </div>`;

  shell(`
  <div class="cls-head">
    <div class="cls-head-top">
      <button class="back-sq" id="cd-back" aria-label="ফিরে যান">${icon('chevl', 22)}</button>
      <div class="cls-title">
        <h2>${esc(c.name)}${c.section ? ' — ' + esc(c.section) : ''}</h2>
        <div class="cls-sched">${schedParts.join(' • ')}${c.teacherName ? ' • শিক্ষক: ' + esc(c.teacherName) : ''}</div>
      </div>
      ${isAdmin ? '<button class="btn small ghost-dark" id="cd-edit">সম্পাদনা</button>' : ''}
    </div>
    <div class="cls-stats">
      <div class="cls-stat"><span>শিক্ষার্থী</span><b>${bn(students.length)}${c.capacity ? '/' + bn(c.capacity) : ''}</b></div>
      <div class="cls-stat"><span>মাসিক বেতন</span><b>${money(c.monthlyFee)}</b></div>
      <div class="cls-stat"><span>বেতন দিয়েছে</span><b class="gold-txt">${bn(paidCount)}/${bn(students.length)}</b></div>
    </div>
    <div class="cls-tabs">
      <button data-dt="att" class="${dt === 'att' ? 'active' : ''}">হাজিরা</button>
      <button data-dt="fees" class="${dt === 'fees' ? 'active' : ''}">বেতন</button>
      <button data-dt="students" class="${dt === 'students' ? 'active' : ''}">শিক্ষার্থী</button>
    </div>
  </div>
  <div class="pad">
    ${dt === 'att' ? attView : dt === 'fees' ? feesView : studentsView}
  </div>
  ${dt === 'students' ? '<button class="fab" id="cd-add">+ নতুন শিক্ষার্থী</button>' : ''}`, { bare: true });

  $('#cd-back').onclick = () => { state.classId = null; state.tab = state.detailFrom === 'attendance' ? 'attendance' : 'classes'; renderTab(); };
  if (isAdmin) $('#cd-edit').onclick = () => classForm(c);
  document.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { state.classTab = b.dataset.dt; renderTab(); });

  if (dt === 'att') {
    const STATUS = { present: ['উপস্থিত', 'st-present'], absent: ['অনুপস্থিত', 'st-absent'], leave: ['ছুটি', 'st-leave'] };
    const ORDER = ['present', 'absent', 'leave'];
    const paintCounts = () => {
      let p = 0, a = 0, l = 0;
      Object.values(marks).forEach(v => { if (v === 'present') p++; else if (v === 'absent') a++; else l++; });
      const el = $('#att-counts'); if (el) el.textContent = `${bn(p)} উপস্থিত · ${bn(a)} অনুপস্থিত · ${bn(l)} ছুটি`;
    };
    document.querySelectorAll('.status-pill').forEach(btn => {
      const paint = () => { const v = marks[btn.dataset.stu]; btn.textContent = STATUS[v][0]; btn.className = 'status-pill ' + STATUS[v][1]; };
      paint();
      btn.onclick = () => { const sid = btn.dataset.stu; marks[sid] = ORDER[(ORDER.indexOf(marks[sid]) + 1) % ORDER.length]; paint(); paintCounts(); };
    });
    paintCounts();
    const dp = $('#att-date'); if (dp) dp.onchange = e => { if (e.target.value) { state.attDate = e.target.value; renderTab(); } };
    const pv = $('#att-prev'); if (pv) pv.onclick = () => { state.attDate = shiftDate(state.attDate, -1); renderTab(); };
    const nx = $('#att-next'); if (nx) nx.onclick = () => { state.attDate = shiftDate(state.attDate, 1); renderTab(); };
    const saveBtn = $('#att-save');
    if (saveBtn) saveBtn.onclick = async () => {
      saveBtn.disabled = true;
      try {
        await api('/api/attendance', { method: 'POST', body: { classId, date: state.attDate, marks } });
        toast('হাজিরা সংরক্ষণ হয়েছে');
        renderTab();
      } catch (e) { toast(e.message, false); saveBtn.disabled = false; }
    };
  } else if (dt === 'fees') {
    $('#cd-fee-month').onchange = e => { state.feeMonth = e.target.value; renderTab(); };
    document.querySelectorAll('[data-cdpay]').forEach(b => b.onclick = async () => {
      const amt = $('#cdpay-' + b.dataset.cdpay).value;
      if (!amt) return toast('টাকার পরিমাণ লিখুন', false);
      await api('/api/payments', { method: 'POST', body: { billId: b.dataset.cdpay, amount: amt } });
      toast('বেতন জমা হয়েছে'); renderTab();
    });
  } else {
    $('#cd-add').onclick = () => studentForm(classId);
    document.querySelectorAll('[data-stu]').forEach(b => b.onclick = () => {
      const s = students.find(x => x.id === b.dataset.stu);
      studentForm(classId, s, c);
    });
  }
}

function studentForm(classId, s, cls) {
  openModal(`
    <h3>${s ? 'শিক্ষার্থী সম্পাদনা' : 'নতুন ভর্তি'}</h3>
    <label>শিক্ষার্থীর নাম</label><input id="sf-name" value="${esc(s?.name || '')}" placeholder="নাম">
    <label>অভিভাবকের নাম</label><input id="sf-guardian" value="${esc(s?.guardian || '')}" placeholder="অভিভাবক">
    <label>মোবাইল নম্বর</label><input id="sf-phone" value="${esc(s?.phone || '')}" placeholder="01XXXXXXXXX">
    <label>মাসিক বেতন (খালি রাখলে শ্রেণির বেতন)</label><input id="sf-fee" type="number" value="${s && s.monthlyFeeOverride != null ? s.monthlyFeeOverride : ''}" placeholder="${cls ? cls.monthlyFee : ''}">
    <div id="sf-err"></div>
    <button class="btn mt" id="sf-save">${s ? 'সংরক্ষণ করুন' : 'ভর্তি করুন'}</button>
    ${s ? '<button class="btn danger mt" id="sf-del">শিক্ষার্থী মুছে ফেলুন</button>' : ''}
    <button class="btn ghost mt" onclick="closeModal()">বন্ধ করুন</button>`);
  $('#sf-save').onclick = async () => {
    const body = { name: $('#sf-name').value, guardian: $('#sf-guardian').value, phone: $('#sf-phone').value, classId, monthlyFeeOverride: $('#sf-fee').value };
    try {
      if (s) await api('/api/students/' + s.id, { method: 'PUT', body }); else await api('/api/students', { method: 'POST', body });
      closeModal(); toast('সংরক্ষণ হয়েছে'); renderTab();
    } catch (e) { $('#sf-err').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  if (s) $('#sf-del').onclick = async () => {
    if (!confirm('এই শিক্ষার্থীর সব তথ্য (হাজিরা ও বেতনসহ) মুছে যাবে। নিশ্চিত?')) return;
    await api('/api/students/' + s.id, { method: 'DELETE' });
    closeModal(); toast('মোছা হয়েছে'); renderTab();
  };
}

// ---------------- attendance ----------------
async function tabAttendance() {
  const t = todayStr();
  const [cj, bj] = await Promise.all([api('/api/classes'), api('/api/attendance/board?date=' + t)]);
  const byId = {};
  cj.classes.forEach(c => { byId[c.id] = c; });
  const total = bj.board.length;
  const done = bj.board.filter(b => b.taken).length;
  const left = total - done;
  const pct = total ? Math.round(done * 100 / total) : 0;
  shell(`
  <div class="pad">
    <h2 class="page-title">হাজিরা</h2>
    <p class="page-sub">আজ ${bn(total)}টি শ্রেণি · ${bn(done)}টির হাজিরা নেওয়া হয়েছে</p>
    <div class="att-summary">
      <div class="row">
        <span class="ic-chip gold lg">${icon('clipboard', 24)}</span>
        <div style="flex:1;min-width:0">
          <div class="as-label">আজকের হাজিরা</div>
          <div class="as-big">${bn(total)}টির মধ্যে ${bn(left)}টি বাকি</div>
        </div>
        <span class="pct-pill">${bn(pct)}%</span>
      </div>
      <div class="progress on-dark"><div style="width:${pct}%"></div></div>
    </div>
    <h3 class="sec-label">আজকের শ্রেণি</h3>
    ${total === 0 ? '<div class="card center"><p class="muted">এখনো কোনো শ্রেণি তৈরি হয়নি।</p></div>' : bj.board.map(b => {
      const c = byId[b.classId] || {};
      const shift = c.shift || '';
      let time = c.time || '';
      if (shift && time.startsWith(shift)) time = time.slice(shift.length).trim();
      return `
    <div class="att-class-card">
      <div class="time-chip"><span>${esc(shift || 'সময়')}</span><b>${esc(time || '—')}</b></div>
      <div class="acc-mid">
        <b class="acc-name">${esc(b.name)}</b>
        <div class="muted acc-sub">${icon('users', 14)}<span>${bn(b.total)} জন${b.taken ? ` • উপস্থিত ${bn(b.present)} · অনুপস্থিত ${bn(b.absent)}` : ''}</span></div>
        ${b.taken ? '<span class="chip green">✓ হাজিরা নেওয়া হয়েছে</span>' : ''}
      </div>
      <button class="take-btn ${b.taken ? 'done' : ''}" data-take="${b.classId}">${b.taken ? 'দেখুন' : 'হাজিরা নিন'} <span class="btn-arrow">›</span></button>
    </div>`;
    }).join('')}
  </div>`, { bare: true });
  document.querySelectorAll('[data-take]').forEach(btn => btn.onclick = () => { state.attDate = t; openClass(btn.dataset.take, 'att', 'attendance'); });
}

// ---------------- fees ----------------
async function tabFees() {
  const j = await api('/api/fees?month=' + state.feeMonth);
  const isAdmin = state.user.role === 'admin';
  const f = state.feeFilter;
  const bills = j.bills.filter(b => f === 'all' ? true : f === 'paid' ? b.due <= 0 : b.due > 0);
  const s = j.summary;
  shell(`
    <div class="card">
      <label style="margin-top:0">মাস</label><input type="month" id="fee-month" value="${state.feeMonth}">
      <div class="row mt"><div><div class="big-num">${bn(s.percent)}%</div><p class="muted">আদায় হয়েছে</p></div>
      <div style="text-align:right"><p>মোট বিল <b>${money(s.billed)}</b></p><p class="muted">জমা ${money(s.collected)} • বকেয়া ${money(s.dueAmount)} (${bn(s.dueCount)} জন)</p></div></div>
      <div class="progress"><div style="width:${s.percent}%"></div></div>
      ${isAdmin ? '<button class="btn gold mt" id="fee-gen">এই মাসের বিল তৈরি করুন</button>' : ''}
    </div>
    <div class="seg">
      <button data-ff="due" class="${f === 'due' ? 'active' : ''}">বকেয়া</button>
      <button data-ff="paid" class="${f === 'paid' ? 'active' : ''}">জমা দিয়েছে</button>
      <button data-ff="all" class="${f === 'all' ? 'active' : ''}">সব</button>
    </div>
    ${bills.length === 0 ? '<div class="card center"><p class="muted">এই তালিকায় কেউ নেই।</p></div>' : bills.map(b => `
      <div class="card"><div class="row"><div><b>${esc(b.studentName)}</b><div class="muted">${esc(b.className)} • বিল ${money(b.amount)} • জমা ${money(b.paid)}</div></div>
      ${b.due > 0 ? `<span class="chip red">বকেয়া ${money(b.due)}</span>` : '<span class="chip green">পরিশোধ ✓</span>'}</div>
      ${b.due > 0 ? `<div class="row mt"><input type="number" id="pay-${b.id}" placeholder="টাকার পরিমাণ" style="flex:1"><button class="btn small" data-pay="${b.id}">জমা নিন</button></div>` : ''}
      </div>`).join('')}`);
  $('#fee-month').onchange = e => { state.feeMonth = e.target.value; renderTab(); };
  document.querySelectorAll('[data-ff]').forEach(b => b.onclick = () => { state.feeFilter = b.dataset.ff; renderTab(); });
  const gen = $('#fee-gen');
  if (gen) gen.onclick = async () => { const r = await api('/api/bills/generate', { method: 'POST', body: { month: state.feeMonth } }); toast(bn(r.created) + 'টি নতুন বিল তৈরি হয়েছে'); renderTab(); };
  document.querySelectorAll('[data-pay]').forEach(b => b.onclick = async () => {
    const amt = $('#pay-' + b.dataset.pay).value;
    if (!amt) return toast('টাকার পরিমাণ লিখুন', false);
    await api('/api/payments', { method: 'POST', body: { billId: b.dataset.pay, amount: amt } });
    toast('বেতন জমা হয়েছে'); renderTab();
  });
}

// ---------------- more ----------------
async function tabMore() {
  const u = state.user;
  const isAdmin = u.role === 'admin';
  const sj = await api('/api/settings');
  shell(`
    <div class="card"><div class="row"><div><b>${esc(u.name)}</b><div class="muted">${esc(u.identifier)} • ${u.role === 'admin' ? 'প্রধান পরিচালক' : esc(u.designation || 'শিক্ষক')}</div></div><span class="chip purple">${u.role === 'admin' ? 'অ্যাডমিন' : 'শিক্ষক'}</span></div></div>
    ${isAdmin ? `
    <div class="card"><h3 class="with-ic"><span class="ic-chip">${icon('mosque', 20)}</span>প্রতিষ্ঠানের তথ্য</h3>
      <label>মাদ্রাসার নাম</label><input id="st-name" value="${esc(sj.settings.name)}" placeholder="মাদ্রাসার নাম">
      <label>ধরন</label><input id="st-type" value="${esc(sj.settings.type)}" placeholder="ইবতেদায়ি / দাখিল / হাফেজি">
      <label>ঠিকানা</label><input id="st-address" value="${esc(sj.settings.address)}" placeholder="ঠিকানা">
      <button class="btn mt" id="st-save">সংরক্ষণ করুন</button></div>
    <div class="card"><div class="row"><h3 class="with-ic"><span class="ic-chip">${icon('users', 20)}</span>শিক্ষক ব্যবস্থাপনা</h3><button class="btn small" id="tc-add">+ নতুন শিক্ষক</button></div><div id="tc-list"><p class="muted mt">লোড হচ্ছে…</p></div></div>` : `
    <div class="card"><h3>${esc(sj.settings.name || 'মাদ্রাসা')}</h3><p class="muted">${esc(sj.settings.address || '')}</p></div>`}
    <div class="card"><h3 class="with-ic"><span class="ic-chip">${icon('chart', 20)}</span>মাসিক রিপোর্ট</h3>
      <label>মাস</label><input type="month" id="rp-month" value="${state.reportMonth}">
      <div id="rp-body" class="mt"><p class="muted">লোড হচ্ছে…</p></div></div>
    <div class="card"><h3 class="with-ic"><span class="ic-chip">${icon('lock', 20)}</span>পাসওয়ার্ড বদলান</h3>
      <label>বর্তমান পাসওয়ার্ড</label><input id="cp-cur" type="password">
      <label>নতুন পাসওয়ার্ড</label><input id="cp-new" type="password">
      <div id="cp-err"></div>
      <button class="btn mt" id="cp-btn">পাসওয়ার্ড বদলান</button></div>
    <button class="btn danger" id="logout">লগআউট</button>`);
  $('#logout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); state.user = null; boot(); };
  $('#cp-btn').onclick = async () => {
    try { await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: $('#cp-cur').value, newPassword: $('#cp-new').value } }); toast('পাসওয়ার্ড বদলানো হয়েছে'); $('#cp-cur').value = ''; $('#cp-new').value = ''; }
    catch (e) { $('#cp-err').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  const loadReport = async () => {
    const j = await api('/api/report?month=' + state.reportMonth);
    $('#rp-body').innerHTML = j.rows.length === 0 ? '<p class="muted">কোনো শ্রেণি নেই।</p>' :
      j.rows.map(r => `<div class="list-item"><div><b>${esc(r.name)}</b><div class="muted">শিক্ষার্থী ${bn(r.students)} • উপস্থিতি ${bn(r.attendancePercent)}%</div></div><div style="text-align:right"><div>আদায় ${money(r.collected)}</div><div class="muted">বকেয়া ${money(r.due)}</div></div></div>`).join('') +
      `<div class="list-item"><b>মোট</b><div style="text-align:right"><div>আদায় ${money(j.totals.collected)}</div><div class="muted">বকেয়া ${money(j.totals.due)}</div></div></div>`;
  };
  $('#rp-month').onchange = e => { state.reportMonth = e.target.value; loadReport(); };
  loadReport();
  if (isAdmin) {
    $('#st-save').onclick = async () => { await api('/api/settings', { method: 'PUT', body: { name: $('#st-name').value, type: $('#st-type').value, address: $('#st-address').value } }); toast('সংরক্ষণ হয়েছে'); renderTab(); };
    const loadTeachers = async () => {
      const j = await api('/api/teachers');
      $('#tc-list').innerHTML = j.teachers.length === 0 ? '<p class="muted mt">এখনো কোনো শিক্ষক অ্যাকাউন্ট নেই।</p>' :
        j.teachers.map(t => `<div class="list-item"><div><b>${esc(t.name)}</b> ${t.isActive ? '' : '<span class="chip red">নিষ্ক্রিয়</span>'}<div class="muted">${esc(t.identifier)} • ${esc(t.designation || 'শিক্ষক')}</div></div>
          <button class="btn ghost small" data-tea="${t.id}">ব্যবস্থাপনা</button></div>`).join('');
      document.querySelectorAll('[data-tea]').forEach(b => b.onclick = () => teacherForm(j.teachers.find(t => t.id === b.dataset.tea), loadTeachers));
    };
    loadTeachers();
    $('#tc-add').onclick = () => teacherForm(null, loadTeachers);
  }
}
function teacherForm(t, reload) {
  openModal(`
    <h3>${t ? 'শিক্ষক সম্পাদনা' : 'নতুন শিক্ষক অ্যাকাউন্ট'}</h3>
    <label>শিক্ষকের নাম</label><input id="tf-name" value="${esc(t?.name || '')}" placeholder="নাম">
    ${t ? '' : '<label>মোবাইল নম্বর বা Gmail (লগইনের জন্য)</label><input id="tf-id" placeholder="01XXXXXXXXX বা example@gmail.com">'}
    <label>পদবি</label><input id="tf-desig" value="${esc(t?.designation || '')}" placeholder="শিক্ষক / সহকারী শিক্ষক">
    ${t ? '' : '<label>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input id="tf-pass" type="password" placeholder="পাসওয়ার্ড">'}
    <div id="tf-err"></div>
    <button class="btn mt" id="tf-save">${t ? 'সংরক্ষণ করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</button>
    ${t ? `
    <label>নতুন পাসওয়ার্ড বসান</label><input id="tf-newpass" type="password" placeholder="নতুন পাসওয়ার্ড">
    <button class="btn ghost mt" id="tf-passbtn">পাসওয়ার্ড বদলান</button>
    <button class="btn ${t.isActive ? 'danger' : 'gold'} mt" id="tf-active">${t.isActive ? 'অ্যাকাউন্ট নিষ্ক্রিয় করুন' : 'অ্যাকাউন্ট সক্রিয় করুন'}</button>
    <button class="btn danger mt" id="tf-del">অ্যাকাউন্ট মুছে ফেলুন</button>` : ''}
    <button class="btn ghost mt" onclick="closeModal()">বন্ধ করুন</button>`);
  const fail = e => { $('#tf-err').innerHTML = `<div class="err">${esc(e.message)}</div>`; };
  $('#tf-save').onclick = async () => {
    try {
      if (t) await api('/api/teachers/' + t.id, { method: 'PUT', body: { name: $('#tf-name').value, designation: $('#tf-desig').value } });
      else await api('/api/teachers', { method: 'POST', body: { name: $('#tf-name').value, identifier: $('#tf-id').value, designation: $('#tf-desig').value, password: $('#tf-pass').value } });
      closeModal(); toast('হয়ে গেছে'); reload();
    } catch (e) { fail(e); }
  };
  if (t) {
    $('#tf-passbtn').onclick = async () => { try { await api(`/api/teachers/${t.id}/password`, { method: 'POST', body: { password: $('#tf-newpass').value } }); toast('পাসওয়ার্ড বদলানো হয়েছে'); closeModal(); } catch (e) { fail(e); } };
    $('#tf-active').onclick = async () => { await api(`/api/teachers/${t.id}/active`, { method: 'POST', body: { isActive: !t.isActive } }); toast(t.isActive ? 'নিষ্ক্রিয় করা হয়েছে' : 'সক্রিয় করা হয়েছে'); closeModal(); reload(); };
    $('#tf-del').onclick = async () => { if (!confirm('এই শিক্ষকের অ্যাকাউন্ট মুছে যাবে। নিশ্চিত?')) return; await api('/api/teachers/' + t.id, { method: 'DELETE' }); closeModal(); toast('মোছা হয়েছে'); reload(); };
  }
}

// ---------------- modal ----------------
function openModal(html) {
  closeModal();
  const d = document.createElement('div');
  d.className = 'modal-bg'; d.id = 'modal-bg';
  d.innerHTML = `<div class="modal">${html}</div>`;
  d.onclick = e => { if (e.target === d) closeModal(); };
  document.body.appendChild(d);
}
function closeModal() { const d = $('#modal-bg'); if (d) d.remove(); }

// ---------------- boot ----------------
async function boot() {
  try {
    const j = await api('/api/auth/state');
    if (j.user) { state.user = j.user; mainScreen(); }
    else authScreen('login', { hasAccount: j.hasAccount });
  } catch { authScreen('login', { hasAccount: true }); }
}
boot();
