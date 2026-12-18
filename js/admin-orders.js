/* Alex_bes — адмінка: «Замовлення» (orders/{id}) і «Статистика» (stats/{YYYY-MM-DD} + cart_events/{id} — що додають у кошик). Підключає js/admin.js. */
import { authErr, esc, ADMIN_EMAIL } from './fb-common.js?v=2';
import { bonusSync, bonusOrderHTML } from './admin-bonus.js?v=7'; // 17.12.2026 (GB-54): бонуси

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const TZ = 'Europe/Kyiv';
export const STATUSES = [
  { id: 'new', label: '🆕 Нове' },
  { id: 'confirmed', label: '✅ Підтверджено' },
  { id: 'shipped', label: '📦 Відправлено' },
  { id: 'paid', label: '💰 Оплачено' },
  { id: 'cancelled', label: '❌ Скасовано' }
];
const ST = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
const stOf = (o) => (ST[o.status] ? o.status : 'new'); // без поля status = нове
const MAX_ORDERS = 500;
const grn = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0грн';
const dtf = new Intl.DateTimeFormat('uk-UA', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtTs = (ts) => { try { const d = ts && ts.toDate ? ts.toDate() : null; return d ? dtf.format(d) : '—'; } catch (e) { return '—'; } };
// "067 111 22 33" -> "+380671112233" (для tel:); інше — лише цифри і "+"
function telHref(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (/^0\d{9}$/.test(d)) d = '+38' + d;
  else if (/^380\d{9}$/.test(d)) d = '+' + d;
  return d.replace(/(?!^)\+/g, '');
}
function parseAll(s) {
  try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []; } catch (e) { return null; }
}
// 16.10.2026: службовий елемент {id:'_acct', uid, discountPct, discountAmount, totalBeforeDiscount, total} — не товар
function parseItems(s) { const a = parseAll(s); return a === null ? null : a.filter((x) => x.id !== '_acct'); }
function acctOf(o) { const a = parseAll(o.items) || []; return a.find((x) => x.id === '_acct') || null; }
function payOf(o) { const a = acctOf(o); const v = (a && a.payment) || o.payment || ''; return (v === 'Повна оплата' || v === 'По передоплаті, накладеним платежем') ? v : (v ? String(v) : ''); }

let ctx = null; // { fb, toast, names(), products(), thumb(p), lazy() }
let orders = [], unsubO = null, flt = 'all', oq = '', loaded = false, oErr = '';

export function initAdminExtras(c) { ctx = c; }
// 09.10.2026: відгуки з сайту приходять як orders/* з text «Відгук на товар…» (модерація — кнопки в Telegram-боті)
const isReviewDoc = (o) => typeof o.text === 'string' && o.text.startsWith('Відгук на товар');
// 17.12.2026: консультації з форми на сайті — orders/* з text «Консультація з сайту» (не замовлення)
const isConsultDoc = (o) => typeof o.text === 'string' && o.text.startsWith('Консультація з сайту');
let consults = [];

/* ---------- замовлення ---------- */
export function startOrders() {
  stopOrders();
  const { F, db } = ctx.fb;
  loaded = false; oErr = '';
  const q = F.query(F.collection(db, 'orders'), F.orderBy('createdAt', 'desc'), F.limit(MAX_ORDERS));
  unsubO = F.onSnapshot(q, (qs) => {
    const all = qs.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    consults = all.filter(isConsultDoc);
    orders = all.filter((o) => !isReviewDoc(o) && !isConsultDoc(o)); // 09.10: відгуки — у боті, не в замовленнях; 17.12: консультації — окремим списком нижче
    loaded = true; oErr = '';
    renderOrders();
    bonusSync(orders, renderOrders); // очікування / проведення бонусів за статусом (пише лише адмінка)
  }, (e) => { oErr = authErr(e); renderOrders(); });
}
export function stopOrders() { if (unsubO) { unsubO(); unsubO = null; } orders = []; }

// «Купити в один клік» на сайті: маркер на початку text (окремого поля правила Firestore не дозволяють)
const isQuick = (o) => typeof o.text === 'string' && o.text.startsWith('Швидке замовлення');
const CHN = { 'telegram-personal': 'Telegram особисто', whatsapp: 'WhatsApp', viber: 'Viber', instagram: 'Instagram', copy: 'Скопійовано текст', bot: 'Оформлено в Telegram-боті' };
function chOf(o) { const a = acctOf(o); return a && a.ch ? (CHN[a.ch] || String(a.ch)) : (isQuick(o) ? '' : 'Кошик сайту → бот'); }
function chHTML(o) { const c = chOf(o); return c ? '<span class="oquick" title="Канал, яким клієнт надіслав замовлення">' + esc(c) + '</span>' : ''; }
function orderHay(o) {
  const it = parseItems(o.items) || [];
  return [isQuick(o) ? 'швидке замовлення в один клік' : '', chOf(o), o.name, o.phone, o.city, o.note, payOf(o), o.id].concat(it.map((x) => x.name + ' ' + (x.variant || ''))).join(' ').toLowerCase();
}
function itemSupplier(x) {
  // 22.11.2026: службова позначка постачальника (лише адмінка). Клієнту не показується.
  const up = (s) => String(s || '').trim().toUpperCase();
  if (up(x && x.supplier) === 'LKM') return 'LKM';
  const id = x && x.id;
  if (!id) return '';
  const P = (ctx && ctx.products && ctx.products()) || PNAME;
  const p = (P && P[id]) || PNAME[id];
  return (p && up(p.supplier) === 'LKM') ? 'LKM' : '';
}
function itemsHTML(o) {
  const it = parseItems(o.items);
  if (it === null) return '<p class="muted small">Не вдалося прочитати список товарів.</p>';
  if (!it.length) return '<p class="muted small">Товарів немає.</p>';
  return '<ul class="ocard__items">' + it.map((x) => {
    const q = Math.max(1, parseInt(x.qty, 10) || 1), pr = typeof x.price_uah === 'number' ? x.price_uah : null;
    const sup = itemSupplier(x);
    return '<li><span class="ocard__iname">' + esc(x.name || x.id || '—') + (x.variant ? ' <i>(' + esc(x.variant) + ')</i>' : '') + (sup ? ' <span class="ocard__sup">' + esc(sup) + '</span>' : '') + '</span>' +
      '<span class="ocard__ipr">' + (pr == null ? q + ' шт · ціну уточнити' : q + ' × ' + grn(pr) + (q > 1 ? ' = <b>' + grn(pr * q) + '</b>' : '')) + '</span></li>';
  }).join('') + '</ul>';
}
function totalHTML(o) {
  const it = parseItems(o.items) || [];
  const ask = typeof o.ask === 'number' ? o.ask : it.filter((x) => typeof x.price_uah !== 'number').length;
  const tot = typeof o.total_uah === 'number' ? o.total_uah : null;
  if (tot == null && !ask) return '';
  const m = acctOf(o);
  const dlab = m && (m.discountLabel || (m.promoCode ? ('за промокодом ' + m.promoCode) : (m.discountKind === 'client' ? 'персональна' : '')));
  const gunN = m && m.discountGuns > 0 ? '<div class="ocard__disc ocard__disc--n">На фарбопульти знижка не діє</div>' : '';
  const disc = m && typeof m.discountAmount === 'number' && m.discountAmount > 0
    ? '<div class="ocard__disc">' + (m.uid ? 'Зареєстрований покупець. ' : '') + 'Сума без знижки: ' + grn(m.totalBeforeDiscount) + ' · <b>' + (m.discountKind === 'bonus' ? 'Знижка бонусами' : 'Знижка ' + esc(String(m.discountPct || '')) + '% ' + esc(dlab || 'персональна')) + ': −' + grn(m.discountAmount) + '</b></div>' + gunN
    : (m && m.uid ? '<div class="ocard__disc ocard__disc--n">Зареєстрований покупець (без знижки)</div>' : '');
  return disc + '<div class="ocard__tot">Разом: <b>' + (tot != null ? grn(tot) : '—') + '</b>' +
    (ask ? ' <span class="muted small">+ ' + ask + ' ' + (ask === 1 ? 'позиція' : ask < 5 ? 'позиції' : 'позицій') + ' — ціну уточнити</span>' : '') + '</div>';
}
// 23.10.2026: подарунок (поріг з «Налаштування») — сайт дописує в text рядок «+ <подарунок> (замовлення від N грн)»
function giftHTML(o) {
  const m = typeof o.text === 'string' && o.text.match(/^\+ (.+) \(замовлення від [^)]+\)$/m);
  return m ? '<div class="ocard__disc"><b>Подарунок: ' + esc(m[1]) + '</b> — додати до посилки</div>' : '';
}
function orderHTML(o) {
  const s = stOf(o);
  return '<li class="ocard ocard--' + s + (isQuick(o) ? ' ocard--quick' : '') + '" data-oid="' + esc(o.id) + '">' +
    '<div class="ocard__h"><span class="ocard__dt">🕒 ' + esc(fmtTs(o.createdAt)) + '</span>' + (isQuick(o) ? '<span class="oquick" title="Оформлено кнопкою «Купити в один клік»">⚡ Швидке замовлення</span>' : '') + chHTML(o) + '<span class="ost ost--' + s + '">' + ST[s].label + '</span></div>' +
    '<div class="ocard__who">' +
      '<div>👤 <b>' + esc(o.name || '— ім’я не вказано') + '</b></div>' +
      '<div>📞 ' + (o.phone ? '<a href="tel:' + esc(telHref(o.phone)) + '">' + esc(o.phone) + '</a>' : '<span class="muted">телефон не вказано</span>') + '</div>' +
      '<div>📍 ' + (o.city ? esc(o.city) : '<span class="muted">місто / НП не вказано</span>') + '</div>' +
    '</div>' +
    itemsHTML(o) + totalHTML(o) + bonusOrderHTML(o) + giftHTML(o) +
    (payOf(o) ? '<div class="ocard__pay">Оплата: ' + esc(payOf(o)) + '</div>' : '') +
    (o.note ? '<div class="ocard__note">💬 ' + esc(o.note) + '</div>' : '') +
    '<div class="ocard__a"><label class="ocard__sel"><span>Статус</span><select data-ost="' + esc(o.id) + '" aria-label="Статус замовлення">' +
      STATUSES.map((x) => '<option value="' + x.id + '"' + (x.id === s ? ' selected' : '') + '>' + x.label + '</option>').join('') + '</select></label>' +
      '<button class="btn btn--del adm-sm" type="button" data-odel="' + esc(o.id) + '">🗑 Видалити</button></div>' +
    '<div class="ocard__m">№ ' + esc(o.id) + (o.updatedAt ? ' · статус змінено ' + esc(fmtTs(o.updatedAt)) : '') + '</div>' +
  '</li>';
}
export function renderOrders() {
  const cnt = { all: orders.length }; STATUSES.forEach((x) => { cnt[x.id] = 0; });
  orders.forEach((o) => { cnt[stOf(o)]++; });
  const b = $('#ord-new'); if (b) { b.textContent = cnt.new; b.hidden = !cnt.new; }
  const fl = $('#ord-flt');
  if (fl) fl.innerHTML = [{ id: 'all', label: 'Усі' }].concat(STATUSES).map((x) =>
    '<button class="chip' + (flt === x.id ? ' on' : '') + '" type="button" data-oflt="' + x.id + '">' + x.label + ' <small>' + cnt[x.id] + '</small></button>').join('');
  const list = $('#ord-list'), info = $('#ord-stats'); if (!list) return;
  if (oErr) { info.textContent = 'Помилка читання замовлень: ' + oErr; list.innerHTML = ''; return; }
  if (!loaded) { info.textContent = 'Завантаження замовлень…'; return; }
  const q = oq.trim().toLowerCase();
  const show = orders.filter((o) => (flt === 'all' || stOf(o) === flt) && (!q || orderHay(o).includes(q)));
  info.textContent = 'Показано: ' + show.length + ' з ' + orders.length + ' · нових: ' + cnt.new + ' · час — київський' +
    (orders.length >= MAX_ORDERS ? ' · завантажено останні ' + MAX_ORDERS : '');
  list.innerHTML = show.map(orderHTML).join('') || '<li class="muted">' + (orders.length ? 'Немає замовлень з таким фільтром.' : 'Замовлень ще немає.') + '</li>';
  renderConsults();
}
function renderConsults() {
  const list = $('#ord-list'); if (!list || !list.parentNode) return;
  let box = document.getElementById('consult-list-box');
  if (!box) {
    box = document.createElement('div'); box.id = 'consult-list-box';
    list.parentNode.insertBefore(box, list.nextSibling);
  }
  const rows = consults.map((o) => '<li class="ce-it"><div class="ce-p"><span class="ce-n">' + esc(o.name || '—') + '</span>' +
    '<span class="ce-s">' + esc(o.phone || '—') + '</span>' +
    '<span class="ce-s">Товар / сторінка: ' + esc(o.city || '—') + '</span>' +
    (o.note ? '<span class="ce-s">Коментар: ' + esc(o.note) + '</span>' : '') + '</div>' +
    '<div class="ce-m"><span class="ce-t">' + esc(fmtTs(o.createdAt)) + '</span></div></li>').join('');
  box.innerHTML = '<h2 class="st-h2" style="margin-top:22px">Консультації з форми на сайті</h2>' +
    (consults.length ? '<ul class="ce-feed">' + rows + '</ul>' : '<p class="muted small">Заявок з форми ще немає.</p>');
}
async function setStatus(sel) {
  const id = sel.getAttribute('data-ost'), v = sel.value, o = orders.find((x) => x.id === id);
  if (!o || !ST[v]) return;
  const prev = stOf(o);
  if (prev === v) return;
  const { F, db } = ctx.fb;
  sel.disabled = true;
  try {
    await F.updateDoc(F.doc(db, 'orders', id), { status: v, updatedAt: F.serverTimestamp() });
    ctx.toast('Статус: ' + ST[v].label);
  } catch (e) { sel.value = prev; sel.disabled = false; ctx.toast('Не вдалося змінити статус: ' + authErr(e)); }
}
async function delOrder(btn) {
  const id = btn.getAttribute('data-odel'), o = orders.find((x) => x.id === id); if (!o) return;
  if (!confirm('Видалити замовлення' + (o.name ? ' від «' + o.name + '»' : '') + ' (' + fmtTs(o.createdAt) + ')? Цю дію не можна скасувати.')) return;
  btn.disabled = true;
  try { await ctx.fb.F.deleteDoc(ctx.fb.F.doc(ctx.fb.db, 'orders', id)); ctx.toast('Замовлення видалено'); }
  catch (e) { btn.disabled = false; ctx.toast('Не вдалося видалити: ' + authErr(e)); }
}

/* ---------- статистика ---------- */
const CH = [ // кліки «Замовити» (рахуються в момент кліку)
  ['o_bot', 'Бот для замовлень (кошик, кнопки сайту)'], ['o_botp', '«Замовити через бота» з картки товару'],
  ['o_tg', 'Telegram'], ['o_wa', 'WhatsApp'], ['o_viber', 'Viber'], ['o_ig', 'Instagram (Direct)'],
  ['o_call', 'Дзвінок'], ['o_consult', '«Отримати консультацію»']
];
// 08.10.2026: «Оформлено» — лише підтверджені замовлення (НЕ кліки): o_botok — сайт зберіг orders/<id> (кошик → бот);
// o_botpok — клієнт підтвердив у боті замовлення, почате кнопкою «Замовити через бота» з картки товару (пише бот)
const DONE = [
  ['o_botok', 'Кошик → бот: замовлення збережено'], ['o_botpok', 'Картка товару → бот: підтверджено в боті']
];
const DONE_KEYS = DONE.map((d) => d[0]);
const stIc = (d, sz) => '<svg viewBox="0 0 24 24" width="' + (sz || 17) + '" height="' + (sz || 17) + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const SI = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.9-2.6L4 14.3a1.5 1.5 0 0 1 2.4-1.8L9 15"/>',
  done: '<path d="M9 3.5h6a1 1 0 0 1 1 1V6H8V4.5a1 1 0 0 1 1-1z"/><path d="M16 5h1.5A2.5 2.5 0 0 1 20 7.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-11A2.5 2.5 0 0 1 6.5 5H8"/><path d="m8.5 13.5 2.4 2.4 4.6-4.9"/>',
  bars: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  top: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  send: '<path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-7.5L3 9.5z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="m9 6 6 6-6 6"/>'
};
let stDocs = null, stRange = 7, stErr = '', stBusy = false;
// 08.10.2026: «Зареєстровано» — профілі покупців users/{uid} (читає лише адмін). Не рахуємо адміна і службовий акаунт бота.
// createdAt (серверний час) пишеться з 08.10.2026 при першому вході нового акаунта; старі профілі без дати — лише в «усього».
const NOTIFIER_UID = 'eTCoRutzpJVpPKv9yGViPYwOpI03';
let usDocs = null, usErr = '', usBusy = null, clQ = '';
// 08.10: журнал «що додають у кошик» — cart_events (останні 31 день, до CE_LIMIT подій; читає лише адмін); список додавань з фото, фільтр за товаром
let ceDocs = null, ceErr = '';
const CE_LIMIT = 3000;
function kyivDay(d) {
  const o = {}; new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).forEach((x) => { o[x.type] = x.value; });
  return o.year + '-' + o.month + '-' + o.day;
}
function lastDays(n) { // ['YYYY-MM-DD', …] від найстарішого до сьогодні (Київ)
  const t = kyivDay(new Date()), base = Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)), out = [];
  for (let i = n - 1; i >= 0; i--) out.push(new Date(base - i * 864e5).toISOString().slice(0, 10));
  return out;
}
// 08.10.2026: профілі покупців users/{uid} — для картки «Зареєстровано» і вкладки «Клієнти» (один спільний запит)
async function fetchUsers() {
  if (usBusy) return usBusy;
  usBusy = (async () => {
    try {
      const { F, db, auth } = ctx.fb, me = auth && auth.currentUser ? auth.currentUser.uid : '';
      const qu = await F.getDocs(F.collection(db, 'users'));
      const out = [];
      qu.forEach((d) => {
        const x = d.data() || {};
        if (d.id === NOTIFIER_UID || d.id === me || String(x.email || '').toLowerCase() === ADMIN_EMAIL) return;
        let c = null; try { c = x.createdAt && x.createdAt.toDate ? x.createdAt.toDate() : null; } catch (e) { c = null; }
        const up = typeof x.updatedAt === 'number' && isFinite(x.updatedAt) && x.updatedAt > 0 ? new Date(x.updatedAt) : null;
        out.push({ id: d.id, name: String(x.name || '').trim(), phone: String(x.phone || '').trim(), email: String(x.email || '').trim(),
          city: String(x.city || '').trim(), np: String(x.np || '').trim(), c, up, cart: Array.isArray(x.cart) ? x.cart.filter((l) => l && typeof l.id === 'string') : [],
          photo: typeof x.photo === 'string' && /^data:image\/(webp|jpeg);base64,/.test(x.photo) ? x.photo : '' });
      });
      out.sort((a, b) => ((b.c || b.up || 0) - (a.c || a.up || 0)) || a.name.localeCompare(b.name, 'uk'));
      usDocs = out; usErr = '';
    } catch (e) { usDocs = null; usErr = (e && e.code === 'permission-denied') ? 'perm' : authErr(e); }
  })();
  const p = usBusy;
  try { await p; } finally { if (usBusy === p) usBusy = null; }
}
export async function loadStats() {
  if (stBusy) return;
  stBusy = true; stErr = '';
  const body = $('#st-body'); if (body && !stDocs) body.innerHTML = '<p class="muted">Завантаження статистики…</p>';
  try {
    const { F, db } = ctx.fb, from = lastDays(30)[0];
    const qs = await F.getDocs(F.query(F.collection(db, 'stats'), F.where(F.documentId(), '>=', from)));
    stDocs = {}; qs.forEach((d) => { stDocs[d.id] = d.data(); });
  } catch (e) { stErr = authErr(e); }
  await fetchUsers();
  try {
    const { F, db } = ctx.fb, since = F.Timestamp.fromMillis(Date.now() - 31 * 864e5);
    const qe = await F.getDocs(F.query(F.collection(db, 'cart_events'), F.where('ts', '>=', since), F.orderBy('ts', 'desc'), F.limit(CE_LIMIT)));
    ceDocs = qe.docs.map((d) => Object.assign({ id: d.id }, d.data())); ceErr = '';
  } catch (e) { ceDocs = null; ceErr = (e && e.code === 'permission-denied') ? 'perm' : authErr(e); }
  stBusy = false;
  renderStats();
}
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const usDtf = new Intl.DateTimeFormat('uk-UA', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function usersNew(days) { // нові за період (дні — за Києвом); без createdAt — не нові
  if (!usDocs) return [];
  const set = new Set(days);
  return usDocs.filter((u) => u.c && set.has(kyivDay(u.c)));
}
const rangeTxt = () => (stRange === 1 ? 'сьогодні' : stRange + ' днів');
function usersCardHTML(days) {
  if (usErr || !usDocs) {
    return '<div class="st-card st-card--users"><b>—</b><span>' + stIc(SI.users) + 'Зареєстровано</span><small>' +
      (usErr === 'perm' ? 'немає доступу до профілів' : usErr ? 'помилка читання' : 'завантаження…') + '</small></div>';
  }
  const n = usersNew(days).length;
  return '<a class="st-card st-card--users st-card--btn" href="#clients" data-st-users aria-label="Зареєстровано: ' + usDocs.length + '. Відкрити список клієнтів">' +
    '<b>' + nf(usDocs.length) + '</b><span>' + stIc(SI.users) + 'Зареєстровано</span>' +
    '<small>' + (n ? '+' + nf(n) + ' ' + plural(n, 'новий', 'нові', 'нових') : 'нових немає') + ' · ' + rangeTxt() + '</small>' +
    '<i class="st-card__chev" aria-hidden="true">' + stIc(SI.next, 16) + '</i></a>';
}

/* ---------- 08.10.2026: вкладка «Клієнти» — усі зареєстровані покупці (users/{uid}; читає лише адмін) ---------- */
const CI = {
  phone: '<path d="M6.6 3.5h2.6l1.4 4.2-2 1.4a12.5 12.5 0 0 0 6.3 6.3l1.4-2 4.2 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4 20.5a8 8 0 0 1 16 0"/>'
};
const isNew = (u, set) => !!(u.c && set.has(kyivDay(u.c)));
const digits = (s) => String(s || '').replace(/\D/g, '');
function clMatch(u, q) {
  if (!q) return true;
  const ql = q.toLowerCase(), qd = digits(q);
  return u.name.toLowerCase().includes(ql) || u.email.toLowerCase().includes(ql) || u.phone.toLowerCase().includes(ql) ||
    (qd.length >= 3 && digits(u.phone).includes(qd));
}
function clRow(u, set) {
  const nw = isNew(u, set);
  const tel = u.phone ? '<a href="tel:' + esc(u.phone.replace(/[^\d+]/g, '')) + '">' + stIc(CI.phone, 15) + esc(u.phone) + '</a>' : '';
  const em = u.email ? '<a href="mailto:' + esc(u.email) + '">' + stIc(CI.mail, 15) + esc(u.email) + '</a>' : '';
  const ava = u.photo ? '<img src="' + esc(u.photo) + '" alt="" width="48" height="48" loading="lazy" decoding="async">' : stIc(CI.user, 24);
  return '<li class="cl' + (nw ? ' cl--new' : '') + '">' +
    '<span class="cl__ava' + (u.photo ? ' has-photo' : '') + '">' + ava + '</span>' +
    '<div class="cl__b">' +
      '<div class="cl__n">' + (u.name ? esc(u.name) : '<span class="muted">ім’я не вказано</span>') + (nw ? '<span class="cl__badge">новий</span>' : '') + '</div>' +
      '<div class="cl__c">' + ([tel, em].filter(Boolean).join('') || '<span class="muted">контактів немає</span>') + '</div>' +
      (u.city || u.np ? '<div class="cl__a">' + (u.city ? '<span>' + stIc(CI.pin, 15) + esc(u.city) + '</span>' : '') + (u.np ? '<span>' + stIc(CI.box, 15) + esc(u.np) + '</span>' : '') + '</div>' : '') +
      '<div class="cl__m"><span>' + stIc(CI.cal, 14) + 'Зареєстровано: ' + (u.c ? esc(usDtf.format(u.c)) : '<i>дата невідома</i>') + '</span>' +
        '<span>' + stIc(CI.edit, 14) + 'Остання зміна: ' + (u.up ? esc(usDtf.format(u.up)) : '—') + '</span></div>' +
    '</div></li>';
}
export async function loadClients(force) {
  if (usDocs && !force) { renderClients(); renderAbandoned(); return; }
  const st = $('#cl-stats'); if (st) st.textContent = 'Завантаження клієнтів…';
  await fetchUsers();
  renderClients();
  renderAbandoned();
  if (stDocs) renderStats();
}
// 23.10.2026: «Кинуті кошики» — кошик зареєстрованого покупця (users/{uid}.cart, його зберігає сайт) не порожній і без змін понад 1 год.
// Кнопки лише відкривають Telegram / WhatsApp з готовим текстом — надсилає Alex сам; автоматичних повідомлень немає.
const AB_MAX = 50, AB_SENT_KEY = 'alexbes_ab_sent', AB_WEEK = 7 * 864e5;
const PNAME = {}; ((window.ALEXBES_DATA && window.ALEXBES_DATA.products) || []).forEach((p) => { PNAME[p.id] = p; });
const abPhone = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '38' + d; return d.length === 12 && d.startsWith('380') ? d : ''; };
function abSentMap() { try { return JSON.parse(localStorage.getItem(AB_SENT_KEY) || '{}') || {}; } catch { return {}; } }
function abMarkSent(id) { const m = abSentMap(); m[id] = Date.now(); try { localStorage.setItem(AB_SENT_KEY, JSON.stringify(m)); } catch {} }
function abList() { return (usDocs || []).filter((u) => u.cart && u.cart.length).sort((a, b) => ((b.up || b.c || 0) - (a.up || a.c || 0))); }
function abText(u) {
  const items = u.cart.slice(0, 6).map((l) => { const p = PNAME[l.id], v = p && p.variants && p.variants[l.vi] ? ' (' + p.variants[l.vi].label + ')' : ''; return '— ' + (p ? p.name : l.id) + v + (l.qty > 1 ? ' × ' + l.qty : ''); });
  if (u.cart.length > 6) items.push('— і ще ' + (u.cart.length - 6));
  return 'Добрий день' + (u.name ? ', ' + u.name : '') + '! Це Alex_bes (alexbes.com.ua). У вашому кошику залишилось:\n' + items.join('\n') +
    '\nПідказати щось або оформити замовлення? Кошик збережено в акаунті: https://alexbes.com.ua/#cart';
}
export function renderAbandoned() {
  const box = $('#ab-list'), st = $('#ab-stats'), bar = $('#ab-bar'); if (!box) return;
  if (!usDocs) { box.innerHTML = '<li class="cl cl--empty muted">Завантаження…</li>'; return; }
  const rows = abList(), sent = abSentMap(), now = Date.now();
  const pending = rows.filter((u) => abPhone(u.phone) && (!sent[u.id] || now - sent[u.id] > AB_WEEK));
  if (st) st.textContent = rows.length
    ? rows.length + ' ' + plural(rows.length, 'кошик', 'кошики', 'кошиків') + ' з товарами без оформлення' + (pending.length ? ' · чекають нагадування: ' + pending.length : ' · усім нагадано за останні 7 днів')
    : 'Кошики зареєстрованих покупців, які додали товари, але ще не оформили замовлення.';
  if (bar) {
    bar.innerHTML = (rows.length ? '<button class="btn btn--y adm-sm" type="button" data-ab-next' + (pending.length ? '' : ' disabled') + '>Нагадати наступному в WhatsApp' + (pending.length ? ' (' + pending.length + ')' : '') + '</button>' : '') +
      '<button class="btn btn--o adm-sm" type="button" data-ab-refresh>Оновити</button>' +
      (Object.keys(sent).length ? '<button class="btn btn--o adm-sm" type="button" data-ab-clear>Скинути позначки</button>' : '');
  }
  box.innerHTML = rows.length ? rows.slice(0, AB_MAX).map((u) => {
    const ph = abPhone(u.phone), n = u.cart.reduce((s, l) => s + (l.qty || 1), 0), txt = abText(u);
    const ts = u.up || u.c, when = ts ? usDtf.format(ts).replace(',', '') : 'дата невідома';
    const sentAt = sent[u.id], sentRecent = sentAt && (now - sentAt <= AB_WEEK);
    const badge = sentRecent ? ' <span class="badge">Нагадано ' + esc(usDtf.format(new Date(sentAt)).slice(0, 5)) + '</span>' : '';
    return '<li class="cl ab"><div class="ab__b"><b>' + esc(u.name || u.email || 'Без імені') + '</b>' + badge + ' <span class="muted small">' + esc(u.phone || 'телефон не вказано') + ' · ' + esc(when) + '</span>' +
      '<div class="small">' + n + ' шт: ' + esc(u.cart.slice(0, 4).map((l) => (PNAME[l.id] ? PNAME[l.id].name : l.id)).join('; ')) + (u.cart.length > 4 ? '…' : '') + '</div>' +
      '<div class="ab__a">' + (ph ? '<a class="btn btn--y adm-sm" target="_blank" rel="noopener" href="https://wa.me/' + ph + '?text=' + encodeURIComponent(txt) + '" data-ab-mark="' + esc(u.id) + '">WhatsApp</a>' +
        '<a class="btn btn--o adm-sm" target="_blank" rel="noopener" href="https://t.me/+' + ph + '" data-ab-copy="' + esc(u.id) + '" data-ab-mark="' + esc(u.id) + '">Telegram</a>' +
        '<a class="btn btn--o adm-sm" href="viber://chat?number=%2B' + ph + '" data-ab-copy="' + esc(u.id) + '" data-ab-mark="' + esc(u.id) + '">Viber</a>' : '') +
        (u.email ? '<a class="btn btn--o adm-sm" href="mailto:' + encodeURIComponent(u.email) + '?subject=' + encodeURIComponent('Ваш кошик на alexbes.com.ua') + '&body=' + encodeURIComponent(txt) + '" data-ab-mark="' + esc(u.id) + '">Email</a>' : '') +
        '<button class="btn btn--o adm-sm" type="button" data-ab-copy="' + esc(u.id) + '">Скопіювати текст</button></div></div></li>';
  }).join('') : '<li class="cl cl--empty muted">Кинутих кошиків зараз немає.</li>';
}
function abCopy(id) {
  const u = (usDocs || []).find((x) => x.id === id); if (!u) return;
  const txt = abText(u);
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => ctx.toast('Текст нагадування скопійовано — вставте в чат'), () => ctx.toast('Не вдалося скопіювати'));
}
export function renderClients() {
  const list = $('#cl-list'), st = $('#cl-stats'); if (!list || !st) return;
  $$('[data-cl-range]').forEach((b) => b.classList.toggle('on', +b.getAttribute('data-cl-range') === stRange));
  if (usErr) { st.innerHTML = '<span class="ed__msg">' + (usErr === 'perm' ? 'Немає доступу до профілів клієнтів (правила Firestore).' : 'Помилка читання: ' + esc(usErr)) + '</span>'; list.innerHTML = ''; return; }
  if (!usDocs) return;
  const set = new Set(lastDays(stRange)), all = usDocs, q = clQ.trim(), rows = all.filter((u) => clMatch(u, q));
  const nNew = all.filter((u) => isNew(u, set)).length, nOld = all.filter((u) => !u.c).length;
  st.innerHTML = '<b>' + nf(all.length) + '</b> ' + plural(all.length, 'клієнт', 'клієнти', 'клієнтів') +
    ' · нових за ' + (stRange === 1 ? 'сьогодні' : stRange + ' днів') + ': <b>' + nf(nNew) + '</b>' +
    (nOld ? ' · без дати реєстрації: ' + nf(nOld) : '') + (q ? ' · знайдено: <b>' + nf(rows.length) + '</b>' : '');
  list.innerHTML = rows.length ? rows.map((u) => clRow(u, set)).join('') :
    '<li class="cl cl--empty muted">' + (all.length ? 'Нікого не знайдено за запитом «' + esc(q) + '».' : 'Ще немає зареєстрованих клієнтів.') + '</li>';
}
// «Скопіювати список» (TSV — вставляється в Excel / Google Таблиці) і CSV-файл (Excel: «;», UTF-8 з BOM); з урахуванням пошуку
const CL_COLS = ['Ім’я', 'Телефон', 'Email', 'Місто', 'Відділення НП', 'Зареєстровано', 'Остання зміна'];
function clRows() {
  const f = (d) => (d ? usDtf.format(d).replace(',', '') : '');
  return (usDocs || []).filter((u) => clMatch(u, clQ.trim())).map((u) => [u.name, u.phone, u.email, u.city, u.np, u.c ? f(u.c) : 'дата невідома', f(u.up)]);
}
async function clCopy() {
  const rows = clRows();
  const txt = [CL_COLS].concat(rows).map((r) => r.map((v) => String(v).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
  let ok = false;
  try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (x) { ok = false; }
  }
  ctx.toast(ok ? 'Список скопійовано: ' + rows.length + ' ' + plural(rows.length, 'клієнт', 'клієнти', 'клієнтів') + ' — вставте в таблицю' : 'Не вдалося скопіювати');
}
function clCsv() {
  const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const csv = '\ufeff' + [CL_COLS].concat(clRows()).map((r) => r.map(q).join(';')).join('\r\n');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.href = url; a.download = 'klienty-alexbes-' + kyivDay(new Date()) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function renderStats() {
  const body = $('#st-body'); if (!body) return;
  $$('[data-st-range]').forEach((b) => b.classList.toggle('on', +b.getAttribute('data-st-range') === stRange));
  const cb = $('#st-nostats'); if (cb) { try { cb.checked = localStorage.getItem('alexbes_nostats') === '1'; } catch (e) {} }
  if (stErr) { body.innerHTML = '<p class="ed__msg">Помилка читання статистики: ' + esc(stErr) + '</p>'; return; }
  if (!stDocs) return;
  const days = lastDays(stRange), names = ctx.names();
  const tot = { views: 0, cart: 0, opens: 0, clicks: 0, done: 0 }, prod = {}, ch = {};
  const per = days.map((d) => {
    const x = stDocs[d] || {};
    tot.views += num(x.views); tot.cart += num(x.cart);
    Object.keys(x).forEach((k) => {
      if (k.startsWith('p_')) { prod[k.slice(2)] = (prod[k.slice(2)] || 0) + num(x[k]); tot.opens += num(x[k]); }
      else if (k.startsWith('o_')) { ch[k] = (ch[k] || 0) + num(x[k]); if (DONE_KEYS.includes(k)) tot.done += num(x[k]); else tot.clicks += num(x[k]); }
    });
    return { d, v: num(x.views), c: num(x.cart) };
  });
  const maxV = Math.max(1, ...per.map((p) => p.v));
  const wd = new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'UTC' });
  const bars = '<div class="stc stc--' + stRange + '" role="img" aria-label="Візити по днях">' + per.map((p, i) => {
    const dt = new Date(p.d + 'T00:00:00Z'), lbl = stRange <= 7 ? wd.format(dt) + '<br>' + p.d.slice(8) + '.' + p.d.slice(5, 7) : (i % 5 === 4 || i === per.length - 1 ? p.d.slice(8) + '.' + p.d.slice(5, 7) : '');
    return '<div class="stc__c" title="' + p.d.slice(8) + '.' + p.d.slice(5, 7) + ': ' + p.v + ' візит.">' +
      '<span class="stc__v">' + (stRange <= 7 || p.v === maxV ? (p.v || '') : '') + '</span>' +
      '<span class="stc__b" style="height:' + (p.v ? Math.max(3, Math.round(p.v / maxV * 100)) : 0) + '%"></span>' +
      '<span class="stc__l">' + lbl + '</span></div>';
  }).join('') + '</div>';
  const top = Object.keys(prod).sort((a, b) => prod[b] - prod[a] || a.localeCompare(b)).slice(0, 10);
  const maxP = Math.max(1, ...top.map((k) => prod[k]));
  const maxC = Math.max(1, ...CH.map((c) => ch[c[0]] || 0));
  const hasAny = tot.views || tot.opens || tot.cart || tot.clicks || tot.done;
  const botClicks = (ch.o_bot || 0) + (ch.o_botp || 0), maxD = Math.max(1, ...DONE.map((c) => ch[c[0]] || 0));
  const conv = botClicks ? Math.min(100, Math.round(tot.done / botClicks * 100)) : null;
  body.innerHTML =
    '<div class="st-cards">' +
      '<div class="st-card"><b>' + nf(tot.views) + '</b><span>' + stIc(SI.eye) + 'Візити</span></div>' +
      '<div class="st-card"><b>' + nf(tot.opens) + '</b><span>' + stIc(SI.search) + 'Відкриття товарів</span></div>' +
      '<div class="st-card"><b>' + nf(tot.cart) + '</b><span>' + stIc(SI.cart) + 'Додавання в кошик</span></div>' +
      usersCardHTML(days) +
      '<div class="st-card"><b>' + nf(tot.clicks) + '</b><span>' + stIc(SI.tap) + 'Натиснули «Замовити»</span></div>' +
      '<div class="st-card st-card--done"><b>' + nf(tot.done) + '</b><span>' + stIc(SI.done) + 'Оформлено</span>' +
        (conv != null ? '<small>' + conv + '% від кліків на бота</small>' : '') + '</div>' +
    '</div>' +
    (hasAny ? '' : '<p class="muted">За цей період даних ще немає.</p>') +
    '<h3 class="st-h">' + stIc(SI.bars) + 'Візити по днях <span class="muted small">(' + stRange + ' днів, макс. ' + nf(maxV === 1 && !per.some((p) => p.v) ? 0 : maxV) + ' на день)</span></h3>' + bars +
    '<h3 class="st-h">' + stIc(SI.top) + 'Топ-10 відкритих товарів</h3>' +
    (top.length ? '<ol class="st-top">' + top.map((k) => '<li><span class="st-top__n">' + esc(names[k] || k) + '</span><span class="st-bar"><i style="width:' + Math.max(4, Math.round(prod[k] / maxP * 100)) + '%"></i></span><b>' + nf(prod[k]) + '</b></li>').join('') + '</ol>' : '<p class="muted small">Ще немає відкриттів товарів.</p>') +
    '<h3 class="st-h">' + stIc(SI.send) + 'Натиснули «Замовити» — по каналах</h3>' +
    '<ul class="st-top st-top--ch">' + CH.map((c) => '<li><span class="st-top__n">' + c[1] + '</span><span class="st-bar"><i style="width:' + Math.round((ch[c[0]] || 0) / maxC * 100) + '%"></i></span><b>' + nf(ch[c[0]] || 0) + '</b></li>').join('') + '</ul>' +
    '<h3 class="st-h">' + stIc(SI.done) + 'Оформлено</h3>' +
    '<ul class="st-top st-top--ch st-top--done">' + DONE.map((c) => '<li><span class="st-top__n">' + c[1] + '</span><span class="st-bar"><i style="width:' + Math.round((ch[c[0]] || 0) / maxD * 100) + '%"></i></span><b>' + nf(ch[c[0]] || 0) + '</b></li>').join('') + '</ul>' +
    '<p class="muted small st-hint">«Натиснули» рахується в момент кліку (раз за сеанс). «Оформлено» — лише коли замовлення справді збережено або підтверджено в боті (кожне окремо). Telegram, WhatsApp, Viber і дзвінки сайт підтвердити не може.</p>' +
    consultHTML(days) +
    cartEventsHTML(days, names);
  if (ctx.lazy) ctx.lazy(); // фото товарів, додані в адмінці (photos/*)
}

/* ---------- 08.10.2026: «Що додають у кошик» (cart_events) ---------- */
const IC_CART = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>';
const IC_USER = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
const IC_GUEST = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M11 18h2"/></svg>';
const IC_CLOCK = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const IC_LINK = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>';
const IC_X = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const IC_DOWN = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const IC_UP = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>';
const IC_FILTER = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/></svg>';
const CE_PAGE = 20, CE_TOP = 10;
let ceShow = CE_PAGE, cePid = '', ceTopAll = false;
const ceDtf = new Intl.DateTimeFormat('uk-UA', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ceDate = (e) => { try { return e.ts && e.ts.toDate ? e.ts.toDate() : null; } catch (x) { return null; } };
const ceThumb = (p) => ctx.thumb(p).replace(' loading="lazy"', ''); // у списку до 20 рядків — фото одразу
const ceUrl = (pid) => './' + (ctx.fb && ctx.fb.emu ? '?emu=1' : '') + '#/p/' + encodeURIComponent(pid);
const plural = (n, a, b, c) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; };
const addsTxt = (n) => nf(n) + '\u00a0' + plural(n, 'додавання', 'додавання', 'додавань');
function ceWho(e) {
  if (e.uid) {
    const nm = e.who ? esc(e.who) : '', em = e.email ? esc(e.email) : '';
    return '<span class="ce-who ce-who--u" title="Покупець з акаунтом">' + IC_USER + '<span><b>' + (nm || em || 'Покупець з акаунтом') + '</b>' + (nm && em ? '<small>' + em + '</small>' : '<small>акаунт</small>') + '</span></span>';
  }
  return '<span class="ce-who" title="Гість без входу. Анонімний id пристрою: ' + esc(e.dev || '—') + '">' + IC_GUEST + '<span><b>Гість</b><small>пристрій ' + esc(String(e.dev || '—').slice(0, 6)) + '</small></span></span>';
}
function cePrice(e) {
  const q = Math.max(1, num(e.qty));
  if (typeof e.price !== 'number') return '<span class="ce-pr ce-pr--ask">ціну уточнюйте</span>';
  return '<span class="ce-pr">' + nf(q) + ' × ' + grn(e.price) + (typeof e.old === 'number' && e.old > e.price ? ' <s>' + grn(e.old) + '</s>' : '') + '</span>' +
    (q > 1 ? '<span class="ce-sum">= ' + grn(e.price * q) + '</span>' : '');
}
function ceRow(e, P) {
  const p = P[e.pid], d = ceDate(e), url = ceUrl(e.pid), nm = e.name || (p && p.name) || e.pid;
  return '<li class="ce-it">' +
    '<a class="ce-ph" href="' + esc(url) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">' + ceThumb(p) + '</a>' +
    '<div class="ce-p">' +
      '<a class="ce-n" href="' + esc(url) + '" target="_blank" rel="noopener" title="Відкрити сторінку товару">' + esc(nm) + IC_LINK + '</a>' +
      (e.variant ? '<span class="ce-v">Варіант: <b>' + esc(e.variant) + '</b></span>' : '') +
      '<span class="ce-s">' + (p ? '' : '<span class="ce-gone">немає в каталозі</span> ') + (e.sec ? 'Звідки: ' + esc(e.sec) : '') + '</span>' +
    '</div>' +
    '<div class="ce-q"><b>' + nf(Math.max(1, num(e.qty))) + '\u00a0шт</b>' + cePrice(e) + '</div>' +
    '<div class="ce-m"><span class="ce-t">' + IC_CLOCK + (d ? ceDtf.format(d).replace(',', '') : '—') + '</span>' + ceWho(e) + '</div>' +
  '</li>';
}
/* ---------- 18.10.2026: хто натискав «Отримати консультацію» (cart_events з sec = CONSULT_SEC; пише js/app.js consultEvent) ---------- */
const CONSULT_SEC = 'Консультація';
const IC_CHAT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.9A8.4 8.4 0 1 1 21 11.5Z"/><path d="M8.5 10.5h7M8.5 13.8h4.5"/></svg>';
function consultHTML(days) {
  const head = '<h2 class="st-h2" id="cs-h">' + IC_CHAT + 'Хто натискав «Отримати консультацію»</h2>';
  if (ceErr || !ceDocs) return '';
  const P = ctx.products ? ctx.products() : {};
  const set = new Set(days);
  const list = ceDocs.filter((e) => { const d = ceDate(e); return e.sec === CONSULT_SEC && d && set.has(kyivDay(d)); });
  if (!list.length) return head + '<p class="muted small">За цей період записів немає. Записи з іменем/поштою покупця ведуться з 18.10.2026; раніші натискання є лише в лічильнику вище.</p>';
  return head + '<ul class="ce-feed">' + list.slice(0, 100).map((e) => {
    const p = e.pid !== 'consult' ? P[e.pid] : null, d = ceDate(e);
    const what = p ? '<a class="ce-n" href="' + esc(ceUrl(e.pid)) + '" target="_blank" rel="noopener" title="Відкрити сторінку товару">' + esc(e.name || p.name) + IC_LINK + '</a>'
      : '<span class="ce-n">' + esc(e.pid !== 'consult' ? (e.name || e.pid) : 'Сторінка: ' + (e.page || 'Головна')) + '</span>';
    return '<li class="ce-it">' +
      '<span class="ce-ph" aria-hidden="true">' + (p ? ceThumb(p) : IC_CHAT) + '</span>' +
      '<div class="ce-p">' + what + '<span class="ce-s">Звідки: кнопка «Отримати консультацію»</span></div>' +
      '<div class="ce-q"></div>' +
      '<div class="ce-m"><span class="ce-t">' + IC_CLOCK + (d ? ceDtf.format(d).replace(',', '') : '—') + '</span>' + ceWho(e) + '</div>' +
    '</li>';
  }).join('') + '</ul>';
}
function cartEventsHTML(days, names) {
  const head = '<h2 class="st-h2" id="ce-h">' + IC_CART + 'Що додають у кошик</h2>';
  if (ceErr === 'perm') return head + '<p class="ed__msg">Немає доступу до журналу кошика. Опублікуйте нові правила Firestore (Firebase Console → Firestore Database → Rules) — з блоком cart_events.</p>';
  if (ceErr) return head + '<p class="ed__msg">Помилка читання журналу кошика: ' + esc(ceErr) + '</p>';
  if (!ceDocs) return head + '<p class="muted">Завантаження…</p>';
  const P = ctx.products ? ctx.products() : {};
  const set = new Set(days);
  const list = ceDocs.filter((e) => { const d = ceDate(e); return e.sec !== CONSULT_SEC && d && set.has(kyivDay(d)); });
  const units = list.reduce((s, e) => s + num(e.qty), 0);
  const sum = list.reduce((s, e) => s + (typeof e.price === 'number' ? e.price * num(e.qty) : 0), 0);
  const people = new Set(list.map((e) => (e.uid ? 'u:' + e.uid : 'd:' + (e.dev || e.id)))).size;
  const signed = new Set(list.filter((e) => e.uid).map((e) => e.uid)).size;
  // по днях
  const perDay = {}; list.forEach((e) => { const k = kyivDay(ceDate(e)); perDay[k] = (perDay[k] || 0) + 1; });
  const maxD = Math.max(1, ...days.map((d) => perDay[d] || 0));
  const wd = new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'UTC' });
  const bars = '<div class="stc stc--ce stc--' + stRange + '" role="img" aria-label="Додавання в кошик по днях">' + days.map((d, i) => {
    const v = perDay[d] || 0, dt = new Date(d + 'T00:00:00Z');
    const lbl = stRange <= 7 ? wd.format(dt) + '<br>' + d.slice(8) + '.' + d.slice(5, 7) : (i % 5 === 4 || i === days.length - 1 ? d.slice(8) + '.' + d.slice(5, 7) : '');
    return '<div class="stc__c" title="' + d.slice(8) + '.' + d.slice(5, 7) + ': ' + v + ' дод."><span class="stc__v">' + (stRange <= 7 || v === maxD ? (v || '') : '') + '</span>' +
      '<span class="stc__b" style="height:' + (v ? Math.max(3, Math.round(v / maxD * 100)) : 0) + '%"></span><span class="stc__l">' + lbl + '</span></div>';
  }).join('') + '</div>';
  // топ товарів (кожен — кнопка: показати всі додавання цього товару)
  const top = {}; list.forEach((e) => { const t = top[e.pid] || (top[e.pid] = { n: 0, q: 0, name: e.name }); t.n++; t.q += num(e.qty); });
  const allIds = Object.keys(top).sort((a, b) => top[b].n - top[a].n || top[b].q - top[a].q || a.localeCompare(b));
  const topIds = ceTopAll ? allIds : allIds.slice(0, CE_TOP);
  const maxT = Math.max(1, ...allIds.map((k) => top[k].n));
  const tName = (k) => names[k] || top[k].name || k;
  const topHTML = topIds.length ? '<ol class="st-top st-top--ce">' + topIds.map((k) =>
    '<li' + (k === cePid ? ' class="on"' : '') + '><button type="button" class="ce-topb" data-ce-pid="' + esc(k) + '" aria-pressed="' + (k === cePid) + '" title="Показати всі додавання цього товару">' +
      '<span class="st-top__n">' + esc(tName(k)) + ' <small class="muted">· ' + nf(top[k].q) + ' шт</small></span>' +
      '<span class="st-bar"><i style="width:' + Math.max(4, Math.round(top[k].n / maxT * 100)) + '%"></i></span><b>' + nf(top[k].n) + '</b></button></li>').join('') + '</ol>' +
    (allIds.length > CE_TOP ? '<button class="btn btn--o adm-sm ce-more" type="button" data-ce-topall>' + (ceTopAll ? IC_UP + 'Згорнути до топ-' + CE_TOP : IC_DOWN + 'Показати всі товари (' + nf(allIds.length) + ')') + '</button>' : '')
    : '<p class="muted small">Ще немає даних.</p>';
  // список додавань (новіші зверху; за потреби — лише вибраний товар)
  const feedAll = cePid ? list.filter((e) => e.pid === cePid) : list;
  const feed = feedAll.slice(0, ceShow);
  let sel = '';
  if (cePid) {
    const p = P[cePid], vars = {};
    feedAll.forEach((e) => { const k = e.variant || ''; const v = vars[k] || (vars[k] = { n: 0, q: 0 }); v.n++; v.q += num(e.qty); });
    const vk = Object.keys(vars).sort((a, b) => vars[b].n - vars[a].n || a.localeCompare(b));
    const q = feedAll.reduce((s, e) => s + num(e.qty), 0);
    sel = '<div class="ce-sel">' +
      '<a class="ce-ph" href="' + esc(ceUrl(cePid)) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">' + ceThumb(p) + '</a>' +
      '<div class="ce-sel__i"><span class="ce-sel__k">' + IC_FILTER + 'Вибраний товар</span>' +
        '<a class="ce-n" href="' + esc(ceUrl(cePid)) + '" target="_blank" rel="noopener">' + esc((p && p.name) || (top[cePid] && top[cePid].name) || cePid) + IC_LINK + '</a>' +
        '<span class="ce-sel__s">' + addsTxt(feedAll.length) + ' · ' + nf(q) + ' шт за вибраний період</span>' +
        (vk.length > 1 || (vk.length === 1 && vk[0]) ? '<span class="ce-vars">' + vk.map((k) => '<span class="ce-var">' + esc(k || 'без варіанта') + ' <b>' + nf(vars[k].n) + '</b> <small>· ' + nf(vars[k].q) + ' шт</small></span>').join('') + '</span>' : '') +
      '</div>' +
      '<button class="btn btn--o adm-sm ce-sel__x" type="button" data-ce-clear>' + IC_X + 'Усі товари</button>' +
    '</div>';
  }
  const left = feedAll.length - feed.length;
  return head +
    '<div class="st-cards">' +
      '<div class="st-card"><b>' + nf(list.length) + '</b><span>Додавань у кошик</span></div>' +
      '<div class="st-card"><b>' + nf(units) + '</b><span>Одиниць товару</span></div>' +
      '<div class="st-card"><b>' + grn(sum) + '</b><span>На суму (за цінами сайту)</span></div>' +
      '<div class="st-card"><b>' + nf(people) + '</b><span>Покупців · з акаунтом: ' + nf(signed) + '</span></div>' +
    '</div>' +
    (list.length ? '' : '<p class="muted">За цей період додавань у кошик ще немає.</p>') +
    '<h3 class="st-h">Додавання по днях <span class="muted small">(' + stRange + ' ' + (stRange === 1 ? 'день' : 'днів') + ')</span></h3>' + bars +
    '<h3 class="st-h">Топ товарів за додаваннями <span class="muted small">— натисніть товар, щоб побачити всі його додавання</span></h3>' + topHTML +
    '<h3 class="st-h" id="ce-feed">' + (cePid ? 'Усі додавання товару' : 'Останні додавання') + ' <span class="muted small">(новіші зверху · показано ' + nf(feed.length) + ' з ' + nf(feedAll.length) + ' · час київський)</span></h3>' +
    sel +
    (feed.length ? '<ul class="ce-feed">' + feed.map((e) => ceRow(e, P)).join('') + '</ul>' : '<p class="muted small">' + (cePid ? 'За цей період цей товар у кошик не додавали.' : 'Ще немає додавань.') + '</p>') +
    (left > 0 ? '<button class="btn btn--o adm-sm ce-more ce-more--feed" type="button" data-ce-more>' + IC_DOWN + 'Показати ще ' + nf(Math.min(CE_PAGE, left)) + (left > CE_PAGE ? ' · залишилось ' + nf(left) : '') + '</button>' : '') +
    (ceDocs.length >= CE_LIMIT ? '<p class="muted small">Завантажено останні ' + nf(CE_LIMIT) + ' подій за 31 день.</p>' : '');
}
function ceScroll() { const h = $('#ce-feed'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }

/* ---------- події (викликає admin.js) ---------- */
export function extrasClick(t) {
  if (t.hasAttribute('data-oflt')) { flt = t.getAttribute('data-oflt'); renderOrders(); return true; }
  if (t.hasAttribute('data-odel')) { delOrder(t); return true; }
  if (t.hasAttribute('data-st-range')) { { const r = +t.getAttribute('data-st-range'); stRange = r === 30 ? 30 : r === 1 ? 1 : 7; } ceShow = CE_PAGE; renderStats(); return true; }
  if (t.hasAttribute('data-ce-pid')) { const id = t.getAttribute('data-ce-pid'); cePid = cePid === id ? '' : id; ceShow = CE_PAGE; renderStats(); if (cePid) ceScroll(); return true; }
  if (t.hasAttribute('data-ce-clear')) { cePid = ''; ceShow = CE_PAGE; renderStats(); ceScroll(); return true; }
  if (t.hasAttribute('data-ce-more')) { ceShow += CE_PAGE; renderStats(); return true; }
  if (t.hasAttribute('data-ce-topall')) { ceTopAll = !ceTopAll; renderStats(); return true; }
  if (t.hasAttribute('data-cl-range')) { { const r = +t.getAttribute('data-cl-range'); stRange = r === 30 ? 30 : r === 1 ? 1 : 7; } renderClients(); if (stDocs) renderStats(); return true; }
  if (t.hasAttribute('data-cl-reload')) { loadClients(true); return true; }
  if (t.hasAttribute('data-cl-copy')) { clCopy(); return true; }
  if (t.hasAttribute('data-ab-mark')) { abMarkSent(t.getAttribute('data-ab-mark')); setTimeout(renderAbandoned, 150); }
  if (t.hasAttribute('data-ab-copy')) { abCopy(t.getAttribute('data-ab-copy')); return true; }
  if (t.hasAttribute('data-ab-refresh')) { loadClients(true); return true; }
  if (t.hasAttribute('data-ab-clear')) { try { localStorage.removeItem(AB_SENT_KEY); } catch {} renderAbandoned(); ctx.toast('Позначки скинуто'); return true; }
  if (t.hasAttribute('data-ab-next')) {
    const sent = abSentMap(), now = Date.now();
    const u = abList().find((x) => abPhone(x.phone) && (!sent[x.id] || now - sent[x.id] > AB_WEEK));
    if (!u) { ctx.toast('Усім уже нагадано за останні 7 днів'); return true; }
    abMarkSent(u.id); renderAbandoned();
    window.open('https://wa.me/' + abPhone(u.phone) + '?text=' + encodeURIComponent(abText(u)), '_blank', 'noopener');
    return true;
  } // Telegram: копіюємо текст і відкриваємо чат
  if (t.hasAttribute('data-cl-csv')) { clCsv(); return true; }
  if (t.hasAttribute('data-st-reload')) { loadStats(); return true; }
  return false;
}
export function extrasChange(t) {
  if (t.hasAttribute('data-ost')) { setStatus(t); return true; }
  if (t.id === 'st-nostats') { try { if (t.checked) localStorage.setItem('alexbes_nostats', '1'); else localStorage.removeItem('alexbes_nostats'); } catch (e) {} ctx.toast(t.checked ? 'Ваші відвідування з цього пристрою не рахуються' : 'Ваші відвідування знову рахуються'); return true; }
  return false;
}
export function extrasInput(t) { if (t.id === 'ord-q') { oq = t.value; renderOrders(); return true; } if (t.id === 'cl-q') { clQ = t.value; renderClients(); return true; } return false; }
