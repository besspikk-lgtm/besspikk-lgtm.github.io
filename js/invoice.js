/* Alex_bes — 17.12.2026: реквізити для оплати та «Видаткова накладна» (PDF) одразу після замовлення.
   PDF робиться у браузері клієнта (jsPDF + шрифт Manrope з кирилицею, файли /fonts/Manrope-*.ttf) — дані замовлення нікуди не надсилаються.
   Той самий вигляд накладної формує бот (invoice_mod.py на сервері) для Alex і для клієнта в Telegram. */
(function () {
  'use strict';
  var S = (typeof window !== 'undefined' && window.ALEXBES_SITE) || {};
  var sv = function (k, d) { return (S && typeof S[k] === 'string' && S[k].trim()) ? S[k].trim() : d; };
  var PAY = {
    name: sv('pay_name', 'ФОП Беспоясний Олександр Васильович'),
    code: sv('pay_code', '3089021136'),
    iban: sv('pay_iban', 'UA98 305299 00000 26002011813942'),
    bank: sv('pay_bank', 'АТ КБ "ПРИВАТБАНК"')
  };
  var RECEIPT = sv('pay_receipt', 'Після оплати, будь ласка, надішліть квитанцію про оплату');
  var TG = 'https://t.me/' + sv('tg', 'alex_bespik').replace(/^@/, '');
  var LAST_KEY = 'alexbes_invoice_last';
  var loading = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function grp(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function fmtDate(ms) {
    try { var p = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date(ms)); var o = {}; p.forEach(function (x) { o[x.type] = x.value; }); return o.day + '.' + o.month + '.' + o.year; }
    catch (e) { var d = new Date(ms); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }
  }
  var SEQ_KEY = 'alexbes_inv_seq_v1';
  function pad3(n) { var s = String(Math.max(1, n | 0)); while (s.length < 3) s = '0' + s; return s; }
  function seqLoad() { try { var v = JSON.parse(localStorage.getItem(SEQ_KEY) || 'null'); if (v && typeof v === 'object') return { seq: v.seq | 0, map: v.map && typeof v.map === 'object' ? v.map : {} }; } catch (e) {} return { seq: 0, map: {} }; }
  function seqSave(st) { try { var ks = Object.keys(st.map); if (ks.length > 200) ks.slice(0, ks.length - 200).forEach(function (k) { delete st.map[k]; }); localStorage.setItem(SEQ_KEY, JSON.stringify(st)); } catch (e) {} }
  function numFallback(id) { var s = String(id || ''), h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 999; return pad3(h + 1); }
  function nextNo(id) {
    var k = String(id || ''); if (!k) return '001';
    var st = seqLoad(); if (st.map[k]) return st.map[k];
    var base = Number((window.ALEXBES_SITE && window.ALEXBES_SITE.inv_seq) || 0) || 0;
    st.seq = Math.max(st.seq | 0, base) + 1;
    var no = pad3(st.seq); st.map[k] = no; seqSave(st);
    return no;
  }
  function orderNo(id, meta) {
    if (meta && meta.invoiceNo) return String(meta.invoiceNo);
    var k = String(id || ''), st = seqLoad();
    if (k && st.map[k]) return st.map[k];
    return numFallback(k);
  }
  function purpose(inv) { return 'Оплата за товар згідно видаткової накладної № ' + inv.no + ' від ' + inv.date; }

  /* ---------- сума прописом (українською) ---------- */
  var U_M = ['', 'один', 'два', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять'];
  var U_F = ['', 'одна', 'дві', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять'];
  var TEENS = ['десять', 'одинадцять', 'дванадцять', 'тринадцять', 'чотирнадцять', 'п’ятнадцять', 'шістнадцять', 'сімнадцять', 'вісімнадцять', 'дев’ятнадцять'];
  var TENS = ['', '', 'двадцять', 'тридцять', 'сорок', 'п’ятдесят', 'шістдесят', 'сімдесят', 'вісімдесят', 'дев’яносто'];
  var HUND = ['', 'сто', 'двісті', 'триста', 'чотириста', 'п’ятсот', 'шістсот', 'сімсот', 'вісімсот', 'дев’ятсот'];
  function plural(n, f) { var a = n % 100, b = n % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b >= 2 && b <= 4 ? f[1] : f[2]; }
  function triple(n, fem) {
    var out = [], h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10;
    if (h) out.push(HUND[h]);
    if (t === 1) out.push(TEENS[u]);
    else { if (t) out.push(TENS[t]); if (u) out.push((fem ? U_F : U_M)[u]); }
    return out;
  }
  function numWords(n) {
    n = Math.floor(Math.abs(n)); if (!n) return 'нуль';
    var out = [], ml = Math.floor(n / 1e6), th = Math.floor(n / 1000) % 1000, r = n % 1000;
    if (ml) out = out.concat(triple(ml, false), [plural(ml, ['мільйон', 'мільйони', 'мільйонів'])]);
    if (th) out = out.concat(triple(th, true), [plural(th, ['тисяча', 'тисячі', 'тисяч'])]);
    if (r) out = out.concat(triple(r, false));
    return out.join(' ');
  }
  function hrnWord(n) { return plural(n, ['гривня', 'гривні', 'гривень']); }
  function amountWords(n) { n = Math.round(n); var w = numWords(n); return w.charAt(0).toUpperCase() + w.slice(1) + ' ' + hrnWord(n) + ' 00 копійок'; }


  /* ---------- 18.12.2026: накладна — завжди повні ціни сайту, без знижок і бонусів ----------
     Ціна позиції = поточна ціна товару в каталозі сайту (data/products.json + актуальні правки цін з адмінки products/*),
     з урахуванням варіанта; якщо товару немає в каталозі — ціна, збережена в замовленні (вона теж без знижки). */
  var INV_RATE = 52; // = CONFIG.uahRate у js/app.js
  var FS_CATALOG = 'https://firestore.googleapis.com/v1/projects/alexbes-shop/databases/(default)/documents/products/_catalog';
  var SNAP_CATALOG = '/data/catalog-snapshot.json';
  var catBase = null, catDocs = null, catIdx = null, catLoading = null, catRemoteAt = 0;
  function nrm(s) { return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function fsVal(v) {
    if (!v || typeof v !== 'object') return null;
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('integerValue' in v) return Number(v.integerValue);
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('timestampValue' in v) return Date.parse(v.timestampValue) || 0;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(fsVal);
    if ('mapValue' in v) { var o = {}, f = (v.mapValue && v.mapValue.fields) || {}; Object.keys(f).forEach(function (k) { o[k] = fsVal(f[k]); }); return o; }
    return null;
  }
  function buildIdx() {
    if (!catBase) { catIdx = null; return; }
    var byId = {}, base = {};
    catBase.forEach(function (p) { if (p && p.id) { base[p.id] = p; byId[p.id] = Object.assign({}, p); } });
    (catDocs || []).forEach(function (d) {
      if (!d || typeof d.id !== 'string' || !/^[\w-]{1,80}$/.test(d.id)) return; // службові записи (_site, _discs, _b-…) пропускаємо
      var bp = base[d.id], p = byId[d.id] ? Object.assign({}, byId[d.id]) : { id: d.id, name: '', price_eur: null, variants: null };
      // як у js/app.js applyRemote: price_set_at у каталозі — ціна каталогу новіша за стару правку в адмінці
      var psa = bp && bp.price_set_at ? Date.parse(bp.price_set_at) : 0;
      var updAt = typeof d.updatedAt === 'number' ? d.updatedAt : (d.updatedAt && typeof d.updatedAt.seconds === 'number' ? d.updatedAt.seconds * 1000 : (Date.parse(d.updatedAt) || 0));
      var oldPrice = psa > 0 && !(updAt > psa);
      if (!oldPrice) {
        ['name', 'price_eur', 'price_old_eur', 'variants'].forEach(function (k) { if (d[k] !== undefined) p[k] = d[k]; });
        if (p.price_eur !== null && typeof p.price_eur !== 'number') p.price_eur = parseFloat(p.price_eur) || null;
        if (p.variants && !(Array.isArray(p.variants) && p.variants.length)) p.variants = null;
        // знижка з каталогу (disc_pct) не губиться через старі правки ціни в адмінці
        if (bp && bp.disc_pct && d.price_old_eur === undefined && !(d.price_eur === undefined && d.variants === undefined)) {
          var pct = bp.disc_pct;
          var dsc = function (pe) { var n = Math.floor(Math.round(pe * INV_RATE) * (100 - pct) / 100); return Math.round(n / INV_RATE * 1e4) / 1e4; };
          if (d.price_eur !== undefined && p.price_eur != null && isFinite(p.price_eur)) { p.price_old_eur = p.price_eur; p.price_eur = dsc(p.price_eur); }
          if (Array.isArray(p.variants)) p.variants = p.variants.map(function (v) { return v && v.price_eur != null && v.price_old_eur == null ? Object.assign({}, v, { price_old_eur: v.price_eur, price_eur: dsc(v.price_eur) }) : v; });
        }
      }
      byId[d.id] = p;
    });
    var byName = {};
    Object.keys(byId).forEach(function (k) { var n = nrm(byId[k].name); if (n && !byName[n]) byName[n] = byId[k]; });
    catIdx = { byId: byId, byName: byName };
  }
  function loadCatalog() {
    if (catLoading) return catLoading;
    var base = (window.ALEXBES_DATA && Array.isArray(window.ALEXBES_DATA.products))
      ? Promise.resolve(window.ALEXBES_DATA.products)
      : (catBase ? Promise.resolve(catBase) : fetch(new URL('data/products.json', location.href).href, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.products; }));
    var lsRemote = null;
    try {
      var cr = JSON.parse(localStorage.getItem('alexbes_remote') || 'null');
      if (cr && Array.isArray(cr.docs) && typeof cr.t === 'number' && (Date.now() - cr.t) < 30 * 60000) {
        lsRemote = cr.docs;
        catRemoteAt = cr.t;
      }
    } catch (e) {}
    var remote = lsRemote
      ? Promise.resolve(lsRemote)
      : (window.ALEXBES_CATALOG && typeof window.ALEXBES_CATALOG.load === 'function'
        ? window.ALEXBES_CATALOG.load(false).then(function (res) { if (res && Array.isArray(res.docs)) { catRemoteAt = Date.now(); return res.docs; } return null; }).catch(function () { return null; })
        : ((typeof fetch === 'function' && Date.now() - catRemoteAt > 30 * 60000)
          ? fetch(FS_CATALOG, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
              var raw = '';
              var vArr = j && j.fields && j.fields.variants && j.fields.variants.arrayValue && j.fields.variants.arrayValue.values;
              if (Array.isArray(vArr) && vArr.length) raw = vArr.map(function (x) { return (x && typeof x.stringValue === 'string') ? x.stringValue : ''; }).join('');
              else if (j && j.fields && j.fields.description && typeof j.fields.description.stringValue === 'string') raw = j.fields.description.stringValue;
              if (raw) { try { var p = JSON.parse(raw); if (p && Array.isArray(p.docs)) { catRemoteAt = Date.now(); return p.docs; } } catch (e) {} }
              return null;
            }).catch(function () { return null; }).then(function (docs) {
              if (Array.isArray(docs)) return docs;
              return fetch(new URL(SNAP_CATALOG, location.href).href, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
                .then(function (sn) { if (sn && Array.isArray(sn.docs)) { catRemoteAt = Date.now(); return sn.docs; } return null; }).catch(function () { return null; });
            })
          : Promise.resolve(null)));
    catLoading = Promise.all([base.catch(function () { return null; }), remote]).then(function (r) {
      if (Array.isArray(r[0]) && r[0].length) catBase = r[0];
      if (Array.isArray(r[1])) catDocs = r[1];
      buildIdx(); catLoading = null;
    }, function () { catLoading = null; });
    return catLoading;
  }
  function catPrice(s) {
    if (!catIdx || !s) return null;
    var p = (s.id && catIdx.byId[s.id]) || null;
    var nm = nrm(s.name), stripped = nm.replace(/\s*\([^()]*\)\s*$/, '');
    if (!p && nm) p = catIdx.byName[nm] || (stripped !== nm ? catIdx.byName[stripped] : null) || null;
    if (!p) return null;
    var vs = Array.isArray(p.variants) ? p.variants : [], e;
    var v = (typeof s.vi === 'number' && vs[s.vi]) ? vs[s.vi] : null;
    if (!v && vs.length) {
      var lab = nrm(s.variant);
      if (!lab && stripped !== nm) { var mm = String(s.name).match(/\(([^()]*)\)\s*$/); if (mm) lab = nrm(mm[1]); }
      if (lab) for (var i = 0; i < vs.length; i++) if (vs[i] && nrm(vs[i].label) === lab) { v = vs[i]; break; }
    }
    e = v ? v.price_eur : p.price_eur;
    if (e == null && !v && vs.length) { // варіант невідомий — беремо ціну, лише якщо вона однакова для всіх варіантів
      var nums = vs.map(function (x) { return x && x.price_eur != null ? Math.round(Number(x.price_eur) * INV_RATE) : null; });
      if (nums.length && nums.every(function (n) { return n != null && n === nums[0]; })) return nums[0];
    }
    e = e == null ? null : Number(e);
    return e != null && isFinite(e) && e > 0 ? Math.round(e * INV_RATE) : null;
  }
  function numOr(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function fullUnit(s, stored) {
    var c = catPrice(s);
    if (c != null) return c;
    var f = numOr(s.origPrice); if (f == null) f = numOr(s.basePrice); if (f == null) f = numOr(stored);
    return f;
  }
  // перерахунок уже зібраної накладної (кеш у браузері, посилання #d=): без знижок/бонусів, сума = Σ ціна × к-сть
  function fullPrices(inv) {
    if (!inv || !Array.isArray(inv.items)) return inv;
    var sub = 0, ask = 0;
    inv.items = inv.items.map(function (x) {
      var q = Math.max(1, x.qty | 0), up = fullUnit({ id: x.id, name: x.name, variant: x.variant, vi: x.vi, origPrice: x.origPrice, basePrice: x.basePrice }, x.price);
      if (up != null) sub += up * q; else ask++;
      return Object.assign({}, x, { qty: q, price: up, sum: up != null ? up * q : null });
    });
    inv.sub = sub; inv.ask = ask; inv.total = sub; inv.disc = 0; inv.discLabel = ''; inv.bs = 0;
    return inv;
  }

  /* ---------- дані накладної із замовлення ---------- */
  // snap: [{id, vi, qty, name, variant, unit}] — позиції на момент оформлення; data — документ orders/<id>
  function build(id, data, snap) {
    var items = (snap || []).map(function (s) {
      var q = Math.max(1, s.qty | 0), up = fullUnit(s, typeof s.unit === 'number' ? s.unit : null);
      return { id: s.id || '', variant: s.variant || '', vi: typeof s.vi === 'number' ? s.vi : null, name: s.name + (s.variant ? ' (' + s.variant + ')' : ''), qty: q, price: up, sum: up != null ? up * q : null };
    });
    var meta = {};
    try { var a = JSON.parse(data.items || '[]'); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === '_acct') meta = a[i]; } catch (e) {}
    var sub = 0, ask = 0; items.forEach(function (x) { if (x.sum != null) sub += x.sum; else ask++; });
    // 18.12.2026: знижки (discountAmount) і бонуси (bonusSpend) у накладній не враховуються; total_uah (сума після знижок) не використовується
    var total = sub;
    var t = Date.now();
    return { id: id, no: orderNo(id, meta), date: fmtDate(t), t: t, items: items, ask: ask, sub: sub, disc: 0,
      discLabel: '',
      bs: 0, total: total, name: data.name || '', phone: data.phone || '', city: data.city || '', pay: meta.payment || '' };
  }

  /* ---------- накладна зі збереженого замовлення orders/<id> (сторінка nakladna.html, посилання з Telegram / WhatsApp) ---------- */
  function fromDoc(id, data) {
    var raw = [];
    try { raw = JSON.parse(data.items || '[]'); } catch (e) {}
    var snap = (Array.isArray(raw) ? raw : []).filter(function (it) { return it && typeof it === 'object' && it.id !== '_acct'; }).map(function (it) {
      return { id: it.id ? String(it.id) : '', name: String(it.name || it.id || ''), variant: it.variant ? String(it.variant) : '', qty: it.qty, unit: typeof it.price_uah === 'number' ? it.price_uah : null,
        origPrice: typeof it.origPrice === 'number' ? it.origPrice : (typeof it.orig_price === 'number' ? it.orig_price : null), basePrice: typeof it.basePrice === 'number' ? it.basePrice : null };
    });
    var inv = build(id, data, snap), c = data.createdAt, ts = null;
    if (c && typeof c.toMillis === 'function') ts = c.toMillis();
    else if (typeof c === 'number') ts = c;
    else if (typeof c === 'string') ts = Date.parse(c) || null;
    if (ts) { inv.t = ts; inv.date = fmtDate(ts); }
    return inv;
  }
  // компактний блок для тексту замовлення в Telegram / WhatsApp
  
  function b64uEnc(str) {
    try {
      var bytes = new TextEncoder().encode(str), bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) { return ''; }
  }
  function b64uDec(str) {
    try {
      var b = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var bin = atob(b), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) { return ''; }
  }
  function encode(inv) {
    if (!inv || !inv.items || !inv.items.length) return '';
    var o = {
      i: inv.id || '', n: inv.no || '001', d: inv.date || fmtDate(Date.now()),
      it: inv.items.map(function (x) { return [x.name, x.qty, x.price, x.sum]; }),
      sb: inv.sub || 0, dc: inv.disc || 0, dl: inv.discLabel || '', bs: inv.bs || 0,
      tt: inv.total || 0, nm: inv.name || '', ph: inv.phone || '', ct: inv.city || ''
    };
    return b64uEnc(JSON.stringify(o));
  }
  function decode(str) {
    if (!str) return null;
    try {
      var o = JSON.parse(b64uDec(str));
      if (!o || !Array.isArray(o.it) || !o.it.length) return null;
      var items = o.it.map(function (r) {
        return { name: String(r[0] || ''), qty: Math.max(1, r[1] | 0), price: typeof r[2] === 'number' ? r[2] : null, sum: typeof r[3] === 'number' ? r[3] : null };
      });
      return fullPrices({
        id: String(o.i || 'inv'), no: String(o.n || '001'), date: String(o.d || fmtDate(Date.now())),
        t: Date.now(), items: items, ask: 0, sub: 0, disc: 0,
        discLabel: '', bs: 0, total: 0,
        name: String(o.nm || ''), phone: String(o.ph || ''), city: String(o.ct || ''), pay: ''
      });
    } catch (e) { return null; }
  }
  function shareUrl(inv) {
    var base = (typeof location !== 'undefined' && location.origin ? location.origin : 'https://alexbes.com.ua') + '/nakladna.html?id=' + encodeURIComponent(inv.id || '');
    var d = encode(inv);
    return d ? base + '#d=' + d : base;
  }

  function msgBlock(inv, link) {
    inv = fullPrices(inv);
    var lines = ['', 'Реквізити для оплати:',
      'Отримувач: ' + PAY.name, 'Код: ' + PAY.code, 'IBAN: ' + PAY.iban, 'Банк: ' + PAY.bank,
      'Сума до сплати: ' + grp(inv.total) + ' грн',
      'Призначення: ' + purpose(inv), '',
      RECEIPT];
    if (link) lines.push('Видаткова накладна (PDF): ' + link);
    return lines.join('\n');
  }

  /* ---------- блок «Реквізити для оплати» ---------- */
  function payHTML(inv) {
    inv = fullPrices(inv);
    var row = function (k, v, copy) {
      return '<div class="pay__r"><span class="pay__k">' + k + '</span><span class="pay__v">' + esc(v) + '</span>' +
        (copy ? '<button type="button" class="pay__cp" data-inv-copy="' + esc(copy) + '">Копіювати</button>' : '') + '</div>';
    };
    var allPay = [
      'Реквізити для оплати:',
      'Отримувач: ' + PAY.name,
      'Код: ' + PAY.code,
      'IBAN: ' + PAY.iban.replace(/ /g, ''),
      'Банк: ' + PAY.bank,
      'Призначення: ' + purpose(inv),
      'Сума до сплати: ' + grp(inv.total) + ' грн'
    ].join('\n');
    return '<section class="pay" data-inv="' + esc(inv.id) + '"><h4 class="pay__t">Реквізити для оплати</h4>' +
      row('Найменування отримувача', PAY.name, PAY.name) +
      row('Код отримувача', PAY.code, PAY.code) +
      row('Рахунок отримувача (IBAN)', PAY.iban, PAY.iban.replace(/ /g, '')) +
      row('Назва банку', PAY.bank, PAY.bank) +
      row('Призначення платежу', purpose(inv), purpose(inv)) +
      row('Сума до сплати', grp(inv.total) + ' грн', String(Math.round(inv.total))) +
      '<p class="pay__rc">' + RECEIPT + ' у Telegram: <a href="' + TG + '" target="_blank" rel="noopener">t.me/alex_bespik</a></p>' +
      '<button type="button" class="btn btn--o btn--full" style="margin-bottom:8px" data-inv-copy="' + esc(allPay) + '">Скопіювати всі реквізити</button>' +
      '<button type="button" class="btn btn--y btn--full pay__pdf" style="margin-bottom:8px" data-inv-share="' + esc(inv.id) + '">Надіслати накладну (PDF-файл)</button>' +
      '<button type="button" class="btn btn--o btn--full pay__pdf" data-inv-pdf="' + esc(inv.id) + '">Завантажити видаткову накладну (PDF)</button>' +
      '</section>';
  }
  function saveLast(inv) { try { localStorage.setItem(LAST_KEY, JSON.stringify(inv)); } catch (e) {} }
  function loadLast() { try { var v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); return v && v.id && Date.now() - v.t < 7 * 864e5 ? v : null; } catch (e) { return null; } }
  var current = null, cachedFile = null;
  function warmPdf(inv) {
    try {
      if (!inv || !inv.items || !inv.items.length) return;
      ensureLibs().then(function (f) {
        var blob = makePDF(inv, f).output('blob');
        cachedFile = { id: inv.id, file: new File([blob], 'Vydatkova_nakladna_' + inv.no + '.pdf', { type: 'application/pdf' }) };
      }).catch(function () {});
    } catch (e) {}
  }
  function remember(inv) { current = fullPrices(inv); saveLast(current); warmPdf(current); loadCatalog(); }
  function get(id) { if (current && (!id || current.id === id)) return fullPrices(current); var l = loadLast(); return l && (!id || l.id === id) ? fullPrices(l) : null; }

  /* ---------- PDF ---------- */
  function loadScript(src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  function b64(buf) { var b = new Uint8Array(buf), s = '', C = 0x8000; for (var i = 0; i < b.length; i += C) s += String.fromCharCode.apply(null, b.subarray(i, i + C)); return btoa(s); }
  function ensureLibs() {
    if (loading) return loading;
    var v = (document.querySelector('script[src*="js/app.js"]') || {}).src || '', q = (v.match(/\?v=([^&]+)/) || [])[1] || '';
    var base = new URL('.', location.href).href;
    loading = (window.jspdf ? Promise.resolve() : loadScript(base + 'js/vendor/jspdf.umd.min.js?v=' + q)).then(function () {
      return Promise.all(['Regular', 'Bold'].map(function (w) { return fetch(base + 'fonts/Manrope-' + w + '.ttf?v=' + q).then(function (r) { if (!r.ok) throw new Error('font ' + r.status); return r.arrayBuffer(); }); }));
    }).then(function (f) {
      var out = { r: b64(f[0]), b: b64(f[1]), h: null };
      // 18.12.2026: шапка накладної — логотип + ALEXBES у стилі банера (якщо картинка не завантажилась — стара текстова шапка)
      var hv = (document.querySelector('script[src*="js/invoice.js"]') || {}).src || '';
      hv = (hv.match(/\?v=([^&]+)/) || [])[1] || q;
      return fetch(base + 'img/inv-header.jpg' + (hv ? '?v=' + hv : '')).then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .then(function (b) { if (b) out.h = b64(b); return out; }, function () { return out; });
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  function makePDF(inv, fonts) {
    inv = fullPrices(inv);
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    doc.addFileToVFS('Manrope-Regular.ttf', fonts.r); doc.addFont('Manrope-Regular.ttf', 'Manrope', 'normal');
    doc.addFileToVFS('Manrope-Bold.ttf', fonts.b); doc.addFont('Manrope-Bold.ttf', 'Manrope', 'bold');
    var W = 210, L = 16, R = W - 16, y = 18, navy = [8, 17, 31], gold = [168, 132, 54], grey = [90, 98, 112];
    function font(b, sz, col) { doc.setFont('Manrope', b ? 'bold' : 'normal'); doc.setFontSize(sz); doc.setTextColor.apply(doc, col || navy); }
    function line(y0) { doc.setDrawColor(214, 218, 226); doc.setLineWidth(0.2); doc.line(L, y0, R, y0); }
    // шапка (18.12.2026: логотип Alex_bes + напис ALEXBES у стилі банера на темному тлі)
    if (fonts.h) {
      var hh = (R - L) * 448 / 2492;
      try { doc.addImage(fonts.h, 'JPEG', L, 10, R - L, hh); y = 10 + hh + 11; }
      catch (eH) { fonts.h = null; }
    }
    if (!fonts.h) {
      font(true, 11, gold); doc.text('ALEX_BES', L, y); font(false, 8.5, grey); doc.text('alexbes.com.ua', R, y, { align: 'right' });
      y += 9;
    }
    font(true, 16); doc.text('Видаткова накладна № ' + inv.no + ' від ' + inv.date, L, y);
    y += 3; doc.setDrawColor(212, 175, 95); doc.setLineWidth(0.6); doc.line(L, y, R, y);
    y += 7;
    function kv(k, v) { font(true, 9.5); doc.text(k, L, y); font(false, 9.5); var t = doc.splitTextToSize(String(v || '—'), R - L - 30); doc.text(t, L + 30, y); y += 4.8 * t.length; }
    kv('Постачальник:', PAY.name + ', код ' + PAY.code);
    kv('', 'IBAN ' + PAY.iban + ', ' + PAY.bank);
    y += 1;
    kv('Покупець:', inv.name || '—');
    kv('Телефон:', inv.phone || '—');
    if (inv.city) kv('Місто / доставка:', inv.city);
    y += 3;
    // таблиця
    var cols = [L, L + 9, L + 104, L + 116, L + 132, L + 152, R]; // № | Найменування | Од. | К-сть | Ціна | Сума
    var heads = ['№', 'Найменування', 'Од.', 'К-сть', 'Ціна, грн', 'Сума, грн'];
    function head() {
      doc.setFillColor(8, 17, 31); doc.rect(L, y, R - L, 8, 'F'); font(true, 8.5, [255, 255, 255]);
      heads.forEach(function (h, i) {
        if (i === 1) doc.text(h, cols[i] + 2, y + 5.3);
        else if (i >= 3) doc.text(h, cols[i + 1] - 2, y + 5.3, { align: 'right' });
        else doc.text(h, (cols[i] + cols[i + 1]) / 2, y + 5.3, { align: 'center' });
      });
      y += 8;
    }
    head();
    inv.items.forEach(function (it, n) {
      font(false, 8.8); var nm = doc.splitTextToSize(it.name, cols[2] - cols[1] - 4), rh = Math.max(7, nm.length * 4.2 + 2.8);
      if (y + rh > 275) { doc.addPage(); y = 18; head(); }
      if (n % 2) { doc.setFillColor(246, 247, 249); doc.rect(L, y, R - L, rh, 'F'); }
      var ty = y + 4.8;
      doc.text(String(n + 1), (cols[0] + cols[1]) / 2, ty, { align: 'center' });
      doc.text(nm, cols[1] + 2, ty);
      doc.text('шт', (cols[2] + cols[3]) / 2, ty, { align: 'center' });
      doc.text(String(it.qty), cols[4] - 2, ty, { align: 'right' });
      doc.text(it.price != null ? grp(it.price) : 'уточнити', cols[5] - 2, ty, { align: 'right' });
      doc.text(it.sum != null ? grp(it.sum) : '—', cols[6] - 2, ty, { align: 'right' });
      y += rh; line(y);
    });
    y += 6;
    function tot(k, v, b) { font(b, 10); doc.text(k, cols[5] - 4, y, { align: 'right' }); doc.text(v, R - 2, y, { align: 'right' }); y += 5.6; }
    // 18.12.2026: рядки «Знижка» / «Списано бонусів» у накладній не друкуються
    doc.setDrawColor(212, 175, 95); doc.setLineWidth(0.4); doc.line(cols[3], y - 3.6, R, y - 3.6);
    tot('Разом до сплати:', grp(inv.total) + ' грн', true);
    if (inv.ask) { font(false, 8.5, grey); doc.text('+ ' + inv.ask + ' поз. з ціною на уточненні', R - 2, y, { align: 'right' }); y += 5; }
    y += 2;
    font(false, 9.5); var wl = doc.splitTextToSize('Всього на суму: ' + amountWords(inv.total), R - L); doc.text(wl, L, y); y += 4.8 * wl.length;
    font(false, 9.5); doc.text('Без ПДВ.', L, y); y += 8;
    if (y > 235) { doc.addPage(); y = 18; }
    // реквізити
    doc.setFillColor(250, 247, 238); doc.setDrawColor(212, 175, 95); doc.setLineWidth(0.3);
    var box = [['Найменування отримувача:', PAY.name], ['Код отримувача:', PAY.code], ['Рахунок отримувача (IBAN):', PAY.iban], ['Назва банку:', PAY.bank], ['Призначення платежу:', purpose(inv)], ['Сума до сплати:', grp(inv.total) + ' грн']];
    var bh = 9 + box.length * 5 + 2;
    doc.roundedRect(L, y, R - L, bh, 2, 2, 'FD');
    font(true, 10); doc.text('Реквізити для оплати', L + 4, y + 6);
    var yy = y + 11.5;
    box.forEach(function (r) { font(false, 9, grey); doc.text(r[0], L + 4, yy); font(r[0].indexOf('Сума') === 0, 9); doc.text(r[1], L + 58, yy); yy += 5; });
    y += bh + 6;
    font(false, 9.5); doc.text(RECEIPT + '.', L, y); y += 12;
    // підписи
    font(false, 9.5); doc.text('Відвантажив', L, y); doc.line(L + 24, y + 0.8, L + 78, y + 0.8);
    doc.text('Отримав', L + 92, y); doc.line(L + 110, y + 0.8, R, y + 0.8);
    doc.setProperties({ title: 'Видаткова накладна № ' + inv.no + ' від ' + inv.date, author: 'Alex_bes' });
    return doc;
  }
  function download(id) {
    var inv = get(id); if (!inv) return Promise.reject(new Error('no invoice'));
    return ensureLibs().then(function (f) { makePDF(inv, f).save('Vydatkova_nakladna_' + inv.no + '.pdf'); });
  }
  function pdfFile(id) {
    var inv = get(id); if (!inv) return Promise.reject(new Error('no invoice'));
    return ensureLibs().then(function (f) {
      var blob = makePDF(inv, f).output('blob');
      return new File([blob], 'Vydatkova_nakladna_' + inv.no + '.pdf', { type: 'application/pdf' });
    });
  }
  function sharePdf(id, text, fallbackUrl) {
    var inv = get(id);
    if (!inv) { if (fallbackUrl) location.href = fallbackUrl; return Promise.resolve(false); }
    // Synchronous path for iOS Safari / SFSafariViewController when PDF is already pre-warmed
    if (cachedFile && cachedFile.id === inv.id && navigator.share && navigator.canShare && navigator.canShare({ files: [cachedFile.file] })) {
      var sdata = { files: [cachedFile.file], title: 'Видаткова накладна № ' + inv.no };
      if (text) sdata.text = text;
      return navigator.share(sdata).then(function () { return true; }, function (err) {
        if (err && err.name === 'AbortError') return false;
        return download(id).then(function () { return false; }, function () { return false; });
      });
    }
    return pdfFile(id).then(function (file) {
      cachedFile = { id: inv.id, file: file };
      var data = { files: [file], title: 'Видаткова накладна № ' + inv.no };
      if (text) data.text = text;
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share(data).then(function () { return true; }, function (err) {
          if (err && err.name === 'AbortError') return false;
          return download(id).then(function () { return false; }, function () { return false; });
        });
      }
      return download(id).then(function () { return false; }, function () { return false; });
    }, function () {
      return download(id).then(function () { return false; }, function () { return false; });
    });
  }

  /* ---------- події ---------- */
  function copy(t, btn) {
    var done = function (ok) { var o = btn.textContent; btn.textContent = ok ? 'Скопійовано' : 'Не вдалося'; setTimeout(function () { btn.textContent = o; }, 1600); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); });
    else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done(ok); }
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-inv-copy]');
    if (c) { e.preventDefault(); copy(c.getAttribute('data-inv-copy'), c); return; }
    var p = e.target.closest && e.target.closest('[data-inv-pdf]');
    if (p) {
      e.preventDefault(); var o = p.textContent; p.disabled = true; p.textContent = 'Готуємо PDF…';
      download(p.getAttribute('data-inv-pdf')).then(function () { p.disabled = false; p.textContent = o; }, function (err) {
        p.disabled = false; p.textContent = o; try { console.warn('invoice pdf', err); } catch (x) {}
        alert('Не вдалося сформувати PDF. Спробуйте ще раз або напишіть нам у Telegram.');
      });
      return;
    }
    var sh = e.target.closest && e.target.closest('[data-inv-share]');
    if (sh) {
      e.preventDefault(); var os = sh.textContent; sh.disabled = true; sh.textContent = 'Готуємо PDF…';
      var sid = sh.getAttribute('data-inv-share'), sinv = get(sid);
      var stxt = sinv ? msgBlock(sinv, '') : '';
      sharePdf(sid, stxt, '').then(function () { sh.disabled = false; sh.textContent = os; }, function () { sh.disabled = false; sh.textContent = os; });
    }
  });

  try { loadCatalog(); } catch (e) {}
  window.AlexBesInvoice = { loadCatalog: loadCatalog, catalogReady: function () { return !!catIdx; }, fullPrices: fullPrices, encode: encode, decode: decode, shareUrl: shareUrl, build: build, fromDoc: fromDoc, msgBlock: msgBlock, remember: remember, get: get, nextNo: nextNo, noOf: orderNo, html: function (id) { var inv = get(id); return inv ? payHTML(inv) : ''; }, last: function () { return loadLast(); }, download: download, pdfFile: pdfFile, sharePdf: sharePdf, makePDF: makePDF, ensureLibs: ensureLibs, amountWords: amountWords, PAY: PAY };
})();
