/* Alex_bes — адмінка: «Бонуси клієнтів» (GB-54, 17.12.2026).
   Зареєстровані покупці отримують бонуси за кожну покупку (частка від фактично сплаченої суми, округлення вниз; 1 бонус = 1 грн).
   Де зберігається: products/_b-<sha256('alexbes-b:'+uid)> — службовий запис (hidden, JSON у description).
   Пише ЛИШЕ адмінка (правила Firestore: products/* — запис тільки адміну). Клієнт свій баланс змінити не може:
   сайт лише передає в замовленні (_acct) заявку bonusSpend / bonusEarn, а тут вона перевіряється за реальним балансом.
   Як рахується:
     • нове / підтверджене / відправлене замовлення з uid → «очікують» (p): нарахування з total_uah, списання — заявка клієнта;
     • статус «Оплачено» → списання і нарахування проводяться (b, e, історія h, d — оброблені);
     • «Скасовано» → очікування знімається; якщо замовлення вже було проведене — проведення сторнується;
     • ручне коригування з коментарем (коментар бачить клієнт у кабінеті — без персональних даних).
   Замовлення в записі — за хешем id (сам id не пишемо: запис публічний, а за id читається замовлення). */
import { authErr, esc } from './fb-common.js?v=2';

const $ = (s, r) => (r || document).querySelector(s);
const RATE = 2.3; // 18.12.2026 (t1349u): стандартна ставка 3% → 2,3%
const START = Date.UTC(2026, 11, 16, 22, 0, 0); // 17.12.2026 00:00 за Києвом — раніші замовлення бонусів не дають
const PEND = new Set(['new', 'confirmed', 'shipped']);
const TZ = 'Europe/Kyiv';
const dtt = new Intl.DateTimeFormat('uk-UA', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fdt = (t) => (t ? dtt.format(new Date(t)).replace(',', '') : '—');
const nf = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

let fb = null, toast = (m) => console.log(m), adminUid = '';
let ledgers = {}, ledReady = false;           // docId -> запис
let users = null, usersErr = '';              // [{ uid, name, phone, email }]
let orders = [], ordersCb = null, info = {}, infoSig = '';
const docIdCache = {}, keyCache = {};
let syncing = false, syncAgain = false, writeQ = Promise.resolve();
let q = '', sortBy = 'avail';

async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return Array.from(new Uint8Array(b), (x) => ('0' + x.toString(16)).slice(-2)).join('');
}
async function docIdOf(uid) { if (!docIdCache[uid]) docIdCache[uid] = '_b-' + await sha('alexbes-b:' + uid); return docIdCache[uid]; }
async function keyOf(oid) { if (!keyCache[oid]) keyCache[oid] = (await sha('alexbes-o:' + oid)).slice(0, 16); return keyCache[oid]; }
function parseL(d) {
  let L = null; try { L = JSON.parse((d && d.description) || 'null'); } catch (e) { L = null; }
  if (!L || typeof L !== 'object') L = {};
  return { v: 1, b: Math.max(0, L.b | 0), e: Math.max(0, L.e | 0), p: L.p && typeof L.p === 'object' ? L.p : {}, d: L.d && typeof L.d === 'object' ? L.d : {}, h: Array.isArray(L.h) ? L.h : [], t: +L.t || 0 };
}
const emptyL = () => parseL(null);
const clone = (L) => JSON.parse(JSON.stringify(L));
function reserved(L, skipKey) { let r = 0; Object.keys(L.p).forEach((k) => { if (k !== skipKey) r += Math.max(0, L.p[k].s | 0); }); return r; }
function pending(L) { let r = 0; Object.keys(L.p).forEach((k) => { r += Math.max(0, L.p[k].e | 0); }); return r; }
export function bonusState(L) { return { avail: Math.max(0, L.b - reserved(L)), pend: pending(L), total: L.e, t: L.t, bal: L.b }; }

function acctOf(o) { try { const a = JSON.parse(o.items || '[]'); return (Array.isArray(a) ? a : []).find((x) => x && x.id === '_acct') || null; } catch (e) { return null; } }
const msOf = (ts) => (ts && ts.toMillis ? ts.toMillis() : (typeof ts === 'number' ? ts : 0));
const stOf = (o) => (['new', 'confirmed', 'shipped', 'paid', 'cancelled'].includes(o.status) ? o.status : 'new');
const int = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e7 ? v : 0);
// 17.12.2026 (Alex): ставка = персональна знижка клієнта в % (products/_discs, ключ p+телефон), якщо є, інакше стандартна (з 18.12.2026 — 2,3%); на всі товари
let discs = {}, discsOk = false;
function discPctOf(o, uid) {
  const u = (users || []).find((x) => x.uid === uid), out = [];
  [o.phone, u && u.phone].forEach((ph) => { const k = 'p' + normPhone(ph); if (normPhone(ph) && discs[k] >= 1 && discs[k] <= 90) out.push(discs[k] | 0); });
  return out.length ? Math.max.apply(null, out) : RATE;
}
// 17.12.2026 (Alex, 16:46): фарбопульти (розділ guns) з ціною за одиницю від 15 000 грн — максимум стандартна ставка (з 18.12.2026 — 2,3%); решта позицій — за ставкою клієнта.
// Знижка й списані бонуси розподіляються на позиції поза guns (пропорційно). Підсумок масштабується до фактично сплаченої суми (total_uah).
const GUN_MIN = 15000;
const MIN_SPEND = 777;
const CAT = {}; ((window.ALEXBES_DATA && window.ALEXBES_DATA.products) || []).forEach((p) => { CAT[p.id] = p; });
function isGun(id) { const p = CAT[id]; return !!(p && (p.category === 'guns' || (Array.isArray(p.also_cats) && p.also_cats.includes('guns')))); }
// 18.12.2026 (t1349u): клієнт обрав у кошику «Отримати знижку» (_acct.bonusMode = 'disc') → нових бонусів за це замовлення 0 (списання накопичених — як раніше)
export const discMode = (a) => !!(a && a.bonusMode === 'disc');
export function earnOf(o, uid) {
  if (discMode(acctOf(o))) return 0;
  if (!(typeof o.total_uah === 'number' && o.total_uah > 0)) return 0;
  const a = acctOf(o) || {}, rate = discPctOf(o, uid || a.uid), cap = Math.min(rate, RATE);
  let items = []; try { items = (JSON.parse(o.items || '[]') || []).filter((x) => x && typeof x === 'object' && x.id !== '_acct'); } catch (e) { items = []; }
  const rows = items.filter((x) => typeof x.price_uah === 'number' && x.price_uah > 0).map((x) => ({ line: x.price_uah * Math.max(1, parseInt(x.qty, 10) || 1), gun: isGun(x.id), cap: isGun(x.id) && x.price_uah >= GUN_MIN }));
  const sum = rows.reduce((s, r) => s + r.line, 0);
  if (!rows.length || sum <= 0) return Math.floor(o.total_uah * rate / 100);
  const elig = rows.filter((r) => !r.gun).reduce((s, r) => s + r.line, 0), cut = Math.max(0, sum - o.total_uah);
  let pts = 0;
  const onElig = elig > 0 && cut <= elig;
  rows.forEach((r) => { const paid = onElig ? (r.gun ? r.line : r.line - cut * r.line / elig) : (sum > 0 ? r.line - cut * r.line / sum : 0); pts += Math.max(0, paid) * (r.cap ? cap : rate) / 100; });
  return Math.max(0, Math.floor(pts + 1e-9));
}
const normPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '38' + d; if (d.length === 9) d = '380' + d; return d.length >= 9 ? d : ''; };

/* ---------- вхідні дані ---------- */
export function initBonus(f, t, u) { fb = f; toast = t || toast; adminUid = u && u.uid ? u.uid : ''; loadUsers(); }
export function setLedgers(svc) {
  let dm = {}; try { dm = JSON.parse((svc._discs && svc._discs.description) || '{}') || {}; } catch (e) { dm = {}; }
  const nd = {}; if (dm && typeof dm === 'object') Object.keys(dm).forEach((k) => { const v = dm[k] | 0; if (k && v >= 1 && v <= 90) nd[k] = v; });
  const changed = JSON.stringify(nd) !== JSON.stringify(discs) || !discsOk; discs = nd; discsOk = true;
  const next = {};
  Object.keys(svc || {}).forEach((id) => { if (id.startsWith('_b-')) next[id] = parseL(svc[id]); });
  ledgers = next; ledReady = true;
  if (changed) syncRun();
  if (curTab() === 'bonus') renderBonus();
}
async function loadUsers() {
  if (!fb) return;
  try {
    const qs = await fb.F.getDocs(fb.F.collection(fb.db, 'users'));
    users = []; qs.forEach((d) => { if (d.id === adminUid) return; const x = d.data() || {}; users.push({ uid: d.id, name: typeof x.name === 'string' ? x.name : '', phone: typeof x.phone === 'string' ? x.phone : '', email: typeof x.email === 'string' ? x.email : '', city: typeof x.city === 'string' ? x.city : '', np: typeof x.np === 'string' ? x.np : '' }); });
    usersErr = '';
    await Promise.all(users.map((u) => docIdOf(u.uid)));
  } catch (e) { usersErr = authErr(e); users = users || []; }
  syncRun();
  if (curTab() === 'bonus') renderBonus();
}
// викликає admin-orders.js при кожному оновленні замовлень
export function bonusSync(list, cb) { orders = list || []; ordersCb = cb || ordersCb; syncRun();
  // uid → запис бонусів і для акаунтів без профілю (щоб показати дані з їхніх замовлень)
  Promise.all(orders.map((o) => { const a = acctOf(o); return a && typeof a.uid === 'string' && a.uid ? docIdOf(a.uid) : null; })).then(() => { if (curTab() === 'bonus') renderBonus(); }).catch(() => {}); }
const curTab = () => (location.hash || '').slice(1);

/* ---------- синхронізація: очікування, проведення, скасування ---------- */
async function syncRun() {
  if (!fb || !ledReady || !discsOk || !orders.length) return; // без products/_discs не рахуємо — інакше персональна ставка могла б стати 3%
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  try {
    do { syncAgain = false; await syncOnce(); } while (syncAgain);
  } catch (e) { try { console.warn('bonus sync', e); } catch (x) {} }
  syncing = false;
}
async function syncOnce() {
  const byUid = {}, newInfo = {};
  let oldest = Infinity;
  for (const o of orders) {
    const c = msOf(o.createdAt); if (c) oldest = Math.min(oldest, c);
    const a = acctOf(o); if (!a || typeof a.uid !== 'string' || !a.uid || a.uid.length > 128) continue;
    if (c && c < START) continue;
    const k = await keyOf(o.id);
    (byUid[a.uid] = byUid[a.uid] || []).push({ o, a, k, c, st: stOf(o), e: earnOf(o, a.uid), s: int(a.bonusSpend), claimE: int(a.bonusEarn) });
  }
  for (const uid of Object.keys(byUid)) {
    const id = await docIdOf(uid), L0 = ledgers[id] || emptyL(), L = clone(L0);
    const now = Date.now(), keys = new Set();
    const rows = byUid[uid].sort((x, y) => (x.c || 0) - (y.c || 0));
    for (const r of rows) {
      const { o, k, st } = r, no = String(o.id).slice(-6); keys.add(k);
      const done = L.d[k];
      if (done && done[2] !== 'c' && st !== 'paid') { // проведене замовлення скасували / повернули в роботу — сторно
        const back = (done[1] | 0) - (done[0] | 0);
        L.b = Math.max(0, L.b + back); L.e = Math.max(0, L.e - (done[0] | 0));
        L.h.push([now, no, back, 'r', '']); delete L.d[k]; L.t = now;
      }
      if (L.d[k] && L.d[k][2] === 'c' && st !== 'cancelled') delete L.d[k];
      if (st === 'cancelled') { if (L.p[k]) delete L.p[k]; if (!L.d[k]) { L.d[k] = [0, 0, 'c']; } continue; }
      if (st === 'paid') {
        if (L.d[k]) continue;
        const lowBal = r.s > 0 && L.b < MIN_SPEND; // 17.12.2026 (Alex): списання лише від 777 бонусів на балансі
        const sEff = lowBal ? 0 : Math.min(r.s, L.b), e = r.e;
        L.b = L.b - sEff + e; L.e += e;
        if (sEff) L.h.push([now, no, -sEff, 's', '']);
        if (e) L.h.push([now, no, e, 'e', '']);
        L.d[k] = [e, sEff, '']; delete L.p[k]; L.t = now;
        if (lowBal) toast('Замовлення №' + no + ': заявлено списання ' + r.s + ' бонусів, але на балансі ' + L.b + ' (менше ' + MIN_SPEND + ') — не списано');
        else if (sEff < r.s) toast('Замовлення №' + no + ': заявлено списання ' + r.s + ' бонусів, на балансі було ' + sEff + ' — списано ' + sEff);
        continue;
      }
      if (!r.e && !r.s) { if (L.p[k]) delete L.p[k]; continue; }
      const want = { e: r.e, s: L.b < MIN_SPEND ? 0 : r.s, t: r.c || now, n: no }; // баланс < 777 — списання не резервуємо
      const cur = L.p[k];
      if (!cur || cur.e !== want.e || cur.s !== want.s || cur.n !== no) L.p[k] = want;
    }
    // очікування для замовлень, яких більше немає (видалені), — знімаємо (лише в межах завантаженого вікна)
    Object.keys(L.p).forEach((k) => { if (!keys.has(k) && (L.p[k].t || 0) >= oldest) delete L.p[k]; });
    // перевірка заявок: списання не більше доступного (у порядку оформлення)
    let left = L.b;
    for (const r of rows) {
      const w = [];
      if (PEND.has(r.st) && r.s && L.b < MIN_SPEND) w.push('списання ' + r.s + ' при балансі ' + L.b + ' — менше ' + MIN_SPEND + ', не списувати');
      if (PEND.has(r.st) && r.s) { if (r.s > left) w.push('заявлено списання ' + r.s + ', доступно ' + Math.max(0, left)); left -= Math.min(r.s, Math.max(0, left)); }
      if (r.claimE && r.claimE > r.e + 1) w.push('сайт показав нарахування +' + r.claimE + ', за сумою замовлення +' + r.e);
      const u = (users || []).find((x) => x.uid === uid);
      if (u && u.phone && r.o.phone && normPhone(u.phone) && normPhone(r.o.phone) && normPhone(u.phone) !== normPhone(r.o.phone) && r.s) w.push('телефон у замовленні не збігається з профілем акаунта (' + u.phone + ')');
      if (users && !u && r.s) w.push('акаунт не знайдено серед зареєстрованих');
      newInfo[r.o.id] = { uid, s: r.s, e: r.e, st: r.st, done: L.d[r.k] || null, w };
    }
    if (JSON.stringify(L) !== JSON.stringify(L0)) await writeL(id, L);
  }
  info = newInfo;
  const sig = JSON.stringify(info);
  if (sig !== infoSig) { infoSig = sig; if (ordersCb) ordersCb(); }
}
function trimL(L) {
  let json = JSON.stringify(L);
  while (json.length > 5800) {
    if (L.h.length > 20) L.h.shift();
    else { const dk = Object.keys(L.d); if (dk.length > 10) delete L.d[dk[0]]; else if (L.h.length > 1) L.h.shift(); else break; }
    json = JSON.stringify(L);
  }
  if (L.h.length > 60) L.h = L.h.slice(-60);
  return JSON.stringify(L);
}
function writeL(id, L) {
  const json = trimL(L);
  ledgers[id] = parseL({ description: json });
  writeQ = writeQ.then(() => fb.F.setDoc(fb.F.doc(fb.db, 'products', id),
    { name: 'Бонуси клієнта (службовий запис адмінки)', category: '', description: json, hidden: true, custom: true, createdAt: Date.now(), updatedAt: Date.now() }))
    .catch((e) => { toast('Не вдалося зберегти бонуси: ' + authErr(e)); });
  return writeQ;
}

/* ---------- картка замовлення (вкладка «Замовлення») ---------- */
export function bonusOrderHTML(o) {
  const x = info[o.id];
  if (!x) { const a = acctOf(o); if (!a || !a.uid || !(a.bonusSpend || a.bonusEarn)) return ''; return '<div class="ocard__disc ocard__disc--n">Бонуси: перевірка…</div>'; }
  const parts = [];
  if (x.done && x.done[2] !== 'c') parts.push((x.done[1] ? 'списано ' + x.done[1] + ' · ' : '') + 'нараховано +' + x.done[0] + ' (проведено)');
  else if (x.st === 'cancelled') parts.push('замовлення скасовано — бонуси не нараховуються' + (x.s ? ', списання ' + x.s + ' повернуто' : ''));
  else parts.push((x.s ? 'списання ' + x.s + ' · ' : '') + 'нарахування +' + x.e + ' після статусу «Оплачено»');
  const am = acctOf(o);
  if (discMode(am)) parts.push(' · клієнт обрав «Отримати знижку» — бонуси за це замовлення не нараховуються');
  else if (am && am.bonusMode === 'earn') parts.push(' · клієнт обрав «Зібрати бонуси»');
  return '<div class="ocard__disc ocard__bon">Бонуси: ' + esc(parts.join('')) + '</div>' +
    x.w.map((w) => '<div class="ocard__disc ocard__bonw">Увага: ' + esc(w) + '</div>').join('');
}
// для картки клієнта в «Клієнти» (admin-crm.js): баланс за uid з його замовлень
export async function bonusForUids(uids) {
  const out = { avail: 0, pend: 0, total: 0, n: 0 };
  for (const uid of uids || []) { const L = ledgers[await docIdOf(uid)]; if (!L) continue; const s = bonusState(L); out.avail += s.avail; out.pend += s.pend; out.total += s.total; out.n++; }
  return out.n ? out : null;
}

/* ---------- вкладка «Бонуси клієнтів» ---------- */
function rowsNow() {
  const byId = {};
  (users || []).forEach((u) => { const id = docIdCache[u.uid]; if (id) byId[id] = { id, uid: u.uid, name: u.name, phone: u.phone, email: u.email, city: u.city || '', np: u.np || '' }; });
  // ім'я / телефон із замовлень, якщо профіль порожній
  orders.forEach((o) => { const a = acctOf(o); if (!a || !a.uid) return; const id = docIdCache[a.uid]; if (!id) return; const r = byId[id] || (byId[id] = { id, uid: a.uid, name: '', phone: '', email: '', city: '', np: '' }); if (!r.name && o.name) r.name = o.name; if (!r.phone && o.phone) r.phone = o.phone; });
  Object.keys(ledgers).forEach((id) => { if (!byId[id]) byId[id] = { id, uid: '', name: '', phone: '', email: '', city: '', np: '', unknown: true }; });
  const rows = Object.values(byId).map((r) => { const L = ledgers[r.id] || emptyL(); return Object.assign(r, bonusState(L), { L }); })
    .filter((r) => !(r.unknown && !r.bal && !r.pend && !r.total && !r.L.h.length)); // порожній запис без профілю (напр. видалене тестове замовлення) — не показуємо
  { const known = new Set((users || []).map((u) => u.uid)); rows.forEach((r) => { if (!r.uid || !known.has(r.uid)) r.unknown = true; }); } // акаунт без профілю — і той, що є лише в замовленнях
  rows.forEach(fillFromOrders);
  return rows;
}
/* 17.12.2026 (Alex: «вказуй повну інформацію клієнта. Телефон місто відділення нп»):
   профіль users/{uid} (name, phone, city, np) — основне джерело; чого там немає — з останнього замовлення цього акаунта
   (за uid; якщо профіль без телефону — далі ще й замовлення з тим самим телефоном). У замовленні одне поле city = «місто, відділення НП». */
function splitOrderCity(s) {
  s = String(s || '').trim();
  const i = s.indexOf(',');
  return i < 0 ? { city: s.slice(0, 120), np: '' } : { city: s.slice(0, i).trim().slice(0, 120), np: s.slice(i + 1).trim().slice(0, 120) };
}
const isConsult = (o) => { try { return JSON.parse(o.items || '[]').some((x) => x && x.consult); } catch (e) { return false; } };
function fillFromOrders(r) {
  const uidOfDoc = {}; Object.keys(docIdCache).forEach((u) => { uidOfDoc[docIdCache[u]] = u; });
  const uid = r.uid || uidOfDoc[r.id] || '';
  const newest = (a, b) => msOf(b.createdAt) - msOf(a.createdAt);
  let list = uid ? orders.filter((o) => { const a = acctOf(o); return a && a.uid === uid; }) : [];
  const ph0 = normPhone(r.phone) || normPhone((list.find((o) => o.phone) || {}).phone);
  if (ph0) { const extra = orders.filter((o) => o.phone && normPhone(o.phone) === ph0 && !list.includes(o)); list = list.concat(extra); }
  list = list.filter((o) => !isConsult(o)).sort(newest);
  for (const o of list) {
    if (!r.name && o.name) r.name = o.name;
    if (!r.phone && o.phone) r.phone = o.phone;
    if (!r.email && typeof o.email === 'string' && o.email) r.email = o.email;
    if ((!r.city || !r.np) && typeof o.city === 'string' && o.city.trim()) {
      const c = splitOrderCity(o.city);
      if (!r.city && c.city) r.city = c.city;
      if (!r.np && c.np) r.np = c.np;
    }
    if (r.city && r.np && r.name && r.phone) break;
  }
}
function telHref(p) { const d = String(p || '').replace(/[^\d+]/g, ''); if (!d) return ''; return 'tel:' + (d[0] === '+' ? d : (d.length === 10 && d[0] === '0' ? '+38' + d : (d.length === 12 ? '+' + d : d))); }
function whoHTML(r) {
  const dash = '<span class="bon-na">—</span>';
  const th = telHref(r.phone);
  return '<span class="bon-who"><b>' + esc(r.name || (r.unknown ? 'Акаунт без профілю' : 'Без імені')) + '</b>' +
    '<small class="bon-ci"><span class="bon-ci__l">Тел.</span>' + (r.phone ? (th ? '<a href="' + esc(th) + '">' + esc(r.phone) + '</a>' : esc(r.phone)) : dash) + '</small>' +
    '<small class="bon-ci"><span class="bon-ci__l">Email</span>' + (r.email ? esc(r.email) : dash) + '</small>' +
    '<small class="bon-ci"><span class="bon-ci__l">Місто</span>' + (r.city ? esc(r.city) : dash) + '</small>' +
    '<small class="bon-ci"><span class="bon-ci__l">НП</span>' + (r.np ? esc(r.np) : dash) + '</small></span>';
}
export function renderBonus() {
  const box = $('#bon-box'); if (!box) return;
  if (!ledReady || !users) { box.innerHTML = '<h2 class="crm-h">Бонуси клієнтів</h2><p class="muted">Завантаження…</p>'; return; }
  const ql = q.trim().toLowerCase();
  let rows = rowsNow().filter((r) => !ql || [r.name, r.phone, r.email, normPhone(r.phone), r.city, r.np].join(' ').toLowerCase().includes(ql));
  const S = { avail: (a, b) => b.avail - a.avail || b.pend - a.pend, pend: (a, b) => b.pend - a.pend, total: (a, b) => b.total - a.total, last: (a, b) => (b.t || 0) - (a.t || 0), name: (a, b) => (a.name || a.email || '').localeCompare(b.name || b.email || '', 'uk') };
  rows.sort(S[sortBy] || S.avail);
  const sum = rows.reduce((s, r) => s + r.avail, 0), sp = rows.reduce((s, r) => s + r.pend, 0);
  box.innerHTML = '<h2 class="crm-h">Бонуси клієнтів</h2>' +
    '<p class="muted small">Кожна покупка зареєстрованого клієнта приносить бонуси за всі товари: ' + RATE + '% від сплаченої суми; якщо в клієнта є персональна знижка — стільки ж % у бонусах замість ' + RATE + '% (після знижки й списаних бонусів), 1 бонус = 1 грн. ' +
      'Нараховуються, коли статус замовлення «Оплачено»; «Скасовано» — знімає. Клієнт бачить баланс у кабінеті й може списати бонуси в кошику (крім фарбопультів). Змінювати баланс може лише адмінка.</p>' +
    (usersErr ? '<p class="ed__msg">Профілі клієнтів не прочитано: ' + esc(usersErr) + '</p>' : '') +
    '<div class="cl-tools"><label class="cl-q"><input id="bon-q" type="search" placeholder="Пошук: ім’я, телефон, email, місто, відділення НП" value="' + esc(q) + '"></label>' +
    '<label class="bon-sort">Сортувати <select id="bon-sort">' + [['avail', 'за балансом'], ['pend', 'за очікуваними'], ['total', 'за нарахованим усього'], ['last', 'за останньою зміною'], ['name', 'за ім’ям']].map((x) => '<option value="' + x[0] + '"' + (x[0] === sortBy ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label></div>' +
    '<p class="adm-stats">' + rows.length + ' клієнтів · доступно разом: <b>' + nf(sum) + '</b> · очікують: <b>' + nf(sp) + '</b></p>' +
    '<div class="bon-tbl"><div class="bon-tr bon-th"><span>Клієнт</span><span>Доступно</span><span>Очікують</span><span>Усього нараховано</span><span>Остання зміна</span><span></span></div>' +
    rows.map((r) => '<div class="bon-tr">' + whoHTML(r) +
      '<span data-l="Доступно"><b class="bon-av">' + nf(r.avail) + '</b></span><span data-l="Очікують">' + nf(r.pend) + '</span><span data-l="Усього">' + nf(r.total) + '</span><span data-l="Зміна">' + esc(fdt(r.t)) + '</span>' +
      '<span><details class="bon-adj"><summary>Змінити</summary><div class="bon-adj__f">' +
        '<input type="number" step="1" inputmode="numeric" placeholder="+100 або −50" data-badj-n="' + esc(r.id) + '">' +
        '<input type="text" maxlength="80" placeholder="Коментар (бачить клієнт)" data-badj-c="' + esc(r.id) + '">' +
        '<button class="btn btn--y adm-sm" type="button" data-badj="' + esc(r.id) + '">Зберегти</button></div>' +
        (r.L.h.length ? '<ul class="bon-hist">' + r.L.h.slice(-8).reverse().map((h) => '<li><span>' + esc(fdt(h[0])) + '</span><span>' + esc(h[3] === 'a' ? (h[4] || 'Коригування') : ({ e: 'Нараховано', s: 'Списано', r: 'Сторно' }[h[3]] || '') + (h[1] ? ' №' + h[1] : '')) + '</span><b>' + ((h[2] | 0) > 0 ? '+' : '') + (h[2] | 0) + '</b></li>').join('') + '</ul>' : '') +
      '</details></span></div>').join('') +
    (rows.length ? '' : '<p class="muted">Ще немає клієнтів' + (ql ? ' за цим запитом' : '') + '.</p>') + '</div>';
}
export function bonusInput(t) { if (t.id === 'bon-q') { q = t.value; renderBonus(); const i = $('#bon-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return true; } return false; }
export function bonusChange(t) { if (t.id === 'bon-sort') { sortBy = t.value; renderBonus(); return true; } return false; }
export function bonusClick(t) {
  const id = t.getAttribute && t.getAttribute('data-badj'); if (!id) return false;
  const nEl = document.querySelector('[data-badj-n="' + id + '"]'), cEl = document.querySelector('[data-badj-c="' + id + '"]');
  const n = parseInt(String(nEl && nEl.value || '').replace(/[−–]/g, '-'), 10), c = String(cEl && cEl.value || '').trim().slice(0, 80);
  if (!n || Math.abs(n) > 1000000) { toast('Вкажіть ціле число бонусів, напр. 100 або -50'); return true; }
  const L = clone(ledgers[id] || emptyL()), now = Date.now();
  const d = n < 0 ? -Math.min(-n, L.b) : n;
  if (!d) { toast('На балансі 0 — нічого списувати'); return true; }
  if (!confirm((d > 0 ? 'Додати ' : 'Списати ') + Math.abs(d) + ' бонусів' + (c ? ' («' + c + '»)' : '') + '?')) return true;
  L.b += d; if (d > 0) L.e += d; L.h.push([now, '', d, 'a', c || (d > 0 ? 'Нараховано вручну' : 'Списано вручну')]); L.t = now;
  t.disabled = true;
  writeL(id, L).then(() => { toast('Баланс змінено: ' + (d > 0 ? '+' : '') + d); renderBonus(); });
  return true;
}
