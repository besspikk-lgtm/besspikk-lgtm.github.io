/* 22.10.2026: налаштування сайту з адмінки («Налаштування»). Службовий запис products/_site (hidden:true, JSON у description —
   поля дозволені чинними правилами Firestore). Порожнє поле = як зараз у коді сайту (нічого не ламається, якщо не задано). */
(function () {
  var KEY = 'alexbes_site', REM_KEY = 'alexbes_remote', TTL = 30 * 60 * 1000;
  var CATALOG_URL = 'https://firestore.googleapis.com/v1/projects/alexbes-shop/databases/(default)/documents/products/_catalog';
  var SNAP_URL = '/data/catalog-snapshot.json';
  var DEF_SITE = {
    notice: 'КУПУЙ БІЛЬШЕ — ОТРИМУЙ БІЛЬШЕ! 🔥\nКожна покупка приносить бонуси!\nНакопичуй, обмінюй на знижки та подарунки!\n🚨Тільки для зареєстрованих🚨',
    pay_full_lbl: 'Повна оплата на ФОП✅',
    pay_cod_lbl: 'Предоплата 10%/Наложка',
    order_end: 'Замовлення прийнято✅-Дякую за покупку🤝'
  };
  var DEF = { phone: '+380995264262', tg: 'alex_bespik', channel: 'alex_bes_shoping', bot: 'AlexBes_order_bot', tiktok: 'alex_bespik', insta: 'alex_bespik',
    consult: 'Добрий день! Потрібна консультація щодо: ' };
  var S = null;
  try { var rawS = localStorage.getItem(KEY); if (rawS !== null) S = JSON.parse(rawS); } catch (e) { S = null; }
  if (!S || typeof S !== 'object') S = Object.assign({}, DEF_SITE);

  /* 21.12.2026: єдиний зведений документ products/_catalog (1 читання Firestore замість ~140 на колекцію) + кеш 30 хв.
     Ділиться одним промісом між site-settings.js, fb.js, invoice.js та pp-remote.js (щонайбільше 1 читання на візит). */
  function parseCatalogDoc(j) {
    if (!j || !j.fields) return null;
    var raw = '';
    var vArr = j.fields.variants && j.fields.variants.arrayValue && j.fields.variants.arrayValue.values;
    if (Array.isArray(vArr) && vArr.length) {
      raw = vArr.map(function (x) { return (x && typeof x.stringValue === 'string') ? x.stringValue : ''; }).join('');
    } else if (j.fields.description && typeof j.fields.description.stringValue === 'string') {
      raw = j.fields.description.stringValue;
    }
    if (!raw) return null;
    try {
      var p = JSON.parse(raw);
      if (p && Array.isArray(p.docs)) {
        var site = p.site && typeof p.site === 'object' ? p.site : null;
        if (!site) {
          var sd = p.docs.find(function (d) { return d && d.id === '_site'; });
          if (sd && typeof sd.description === 'string') { try { site = JSON.parse(sd.description) || {}; } catch (e) { site = {}; } }
        }
        return { docs: p.docs, site: site || Object.assign({}, DEF_SITE), updatedAt: p.updatedAt || Date.now() };
      }
    } catch (e) {}
    return null;
  }
  function getCachedCatalog() {
    try {
      var c = JSON.parse(localStorage.getItem(REM_KEY) || 'null');
      if (c && Array.isArray(c.docs) && typeof c.t === 'number') return c;
    } catch (e) {}
    return null;
  }
  function saveCatalogCache(data, fromSnap) {
    try {
      var entry = { t: Date.now(), v: 1, docs: data.docs, site: data.site || Object.assign({}, DEF_SITE) };
      if (fromSnap) entry.snap = 1;
      localStorage.setItem(REM_KEY, JSON.stringify(entry));
      if (data.site && typeof data.site === 'object') localStorage.setItem(KEY, JSON.stringify(data.site));
    } catch (e) {}
  }
  var catalogInflight = null;
  function loadCatalog(force) {
    var isForce = !!force;
    try {
      if (!isForce && (localStorage.getItem('alexbes_adm') === '1' || /(?:[?&])fresh(?:=|&|$)/.test(location.search || ''))) isForce = true;
    } catch (e) {}
    if (!isForce) {
      var c = getCachedCatalog();
      if (c && c.v === 1 && (Date.now() - c.t) < TTL) {
        return Promise.resolve({ docs: c.docs, site: c.site || S, t: c.t, cached: true });
      }
    }
    if (catalogInflight) return catalogInflight;
    catalogInflight = fetch(CATALOG_URL, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json().then(parseCatalogDoc) : null; })
      .catch(function () { return null; })
      .then(function (parsed) {
        if (parsed && Array.isArray(parsed.docs)) {
          saveCatalogCache(parsed, false);
          return parsed;
        }
        return fetch(SNAP_URL, { cache: 'no-cache' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (sn) {
            if (sn && Array.isArray(sn.docs)) {
              var out = { docs: sn.docs, site: (sn.site && typeof sn.site === 'object') ? sn.site : Object.assign({}, DEF_SITE), updatedAt: sn.updatedAt || Date.now() };
              saveCatalogCache(out, true);
              return out;
            }
            return null;
          }).catch(function () { return null; });
      })
      .then(function (res) {
        catalogInflight = null;
        if (res) return res;
        var stale = getCachedCatalog();
        if (stale) return { docs: stale.docs, site: stale.site || S, t: stale.t, stale: true };
        return { docs: null, site: S };
      }, function () {
        catalogInflight = null;
        return { docs: null, site: S };
      });
    return catalogInflight;
  }
  window.ALEXBES_CATALOG = { load: loadCatalog, getCached: getCachedCatalog, parseDoc: parseCatalogDoc, URL: CATALOG_URL, SNAP_URL: SNAP_URL, TTL: TTL };
  window.ALEXBES_SITE = S;
  if (S.gc === false) window.goatcounter = { no_onload: true };
  var v = function (k) { var x = S[k]; return typeof x === 'string' ? x.trim() : ''; };
  var digits = function (p) { return String(p || '').replace(/[^\d]/g, ''); };
  var label = function (p) { var d = digits(p); if (d.length === 12 && d.indexOf('380') === 0) d = '0' + d.slice(3); return d.length === 10 ? d.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : p; };
  function setTxt(el, t) {
    if (!el) return;
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n, last = null;
    while ((n = w.nextNode())) if (n.nodeValue.trim()) last = n;
    if (last) last.nodeValue = (last.nodeValue.match(/^\s*/)[0]) + t; else el.appendChild(document.createTextNode(t));
  }
  function txt(sel, k) { var t = v(k); if (t) Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) { setTxt(e, t); }); }
  function swapIn(a, from, to) {
    var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (n.nodeValue.indexOf(from) >= 0) n.nodeValue = n.nodeValue.split(from).join(to);
    var al = a.getAttribute('aria-label'); if (al && al.indexOf(from) >= 0) a.setAttribute('aria-label', al.split(from).join(to));
  }
  function contacts() {
    var ph = digits(v('phone')), tg = v('tg').replace(/^@/, ''), ch = v('channel').replace(/^@/, ''), bot = v('bot').replace(/^@/, ''),
      tt = v('tiktok').replace(/^@/, ''), ig = v('insta').replace(/^@/, ''), cs = v('consult');
    var oldD = digits(DEF.phone), oldL = label(DEF.phone);
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var h = a.getAttribute('href'), o = h;
      if (ph && h.indexOf(oldD) >= 0 && /^(tel:|https:\/\/wa\.me|viber:)/.test(h)) { h = h.split(oldD).join(ph); swapIn(a, oldL, label('+' + ph)); swapIn(a, '+' + oldD, '+' + ph); }
      if (tg && /^https:\/\/t\.me\/alex_bespik\b/i.test(h)) { h = h.replace(/alex_bespik/i, tg); swapIn(a, '@' + DEF.tg, '@' + tg); }
      if (cs && /^https:\/\/t\.me\/[^?]+\?text=/.test(h)) {
        var m = h.match(/\?text=(.*)$/), q = ''; try { q = decodeURIComponent(m[1]); } catch (e) {}
        if (q.indexOf(DEF.consult) === 0) h = h.replace(/\?text=.*$/, '?text=' + encodeURIComponent(cs.replace(/\s*$/, ' ') + q.slice(DEF.consult.length)));
      }
      if (ch && /t\.me\/alex_bes_shoping/i.test(h)) { h = h.replace(/alex_bes_shoping/i, ch); swapIn(a, DEF.channel, ch); }
      if (bot && /t\.me\/AlexBes_order_bot/i.test(h)) h = h.replace(/AlexBes_order_bot/i, bot);
      if (tt && /tiktok\.com\/@alex_bespik/i.test(h)) { h = h.replace(/@alex_bespik/i, '@' + tt); swapIn(a, '@' + DEF.tiktok, '@' + tt); }
      if (ig && /instagram\.com\/alex_bespik/i.test(h)) { h = h.replace(/alex_bespik/i, ig); swapIn(a, '@' + DEF.insta, '@' + ig); }
      if (h !== o) a.setAttribute('href', h);
    });
  }
  var HIDE = { show_tg: '.tgpromo', show_cta: '.ctabar', show_bnr: '#bnr', show_cats: '#cattiles', show_tips: '.tips', show_recent: '#recent',
    show_how: '#how', show_moti: '.moti', show_seo: 'section.seo', show_radio: '#radio,.tab--radio', show_ny_banner: '#nyb', show_ny_text: '.nyb__greet', show_ua: '.ftr__ua', show_pop: '.ftr__col:has(a[href="palinal/"]),.ftr__col:has(a[href="/palinal/"])' };
  var BNR_FETCHED = {};
  function setBnrSrc(sels, src) {
    sels.forEach(function (sel) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (im) { if (im && im.src !== src) im.src = src; if (sel === '#nyb-img') { var vv = document.getElementById('nyb-vid'); if (vv) vv.remove(); } });
    });
  }
  function applyCustomBanner(slot, docId, vKey, sels) {
    var ver = v(vKey); if (!ver) return;
    var ck = 'alexbes_bnr_' + slot, vk = ck + '_v';
    try {
      if (localStorage.getItem(vk) === ver) {
        var cached = localStorage.getItem(ck);
        if (cached && cached.indexOf('data:image/') === 0) { setBnrSrc(sels, cached); return; }
      }
    } catch (e) {}
    if (BNR_FETCHED[slot] === ver) return;
    BNR_FETCHED[slot] = ver;
    if (typeof fetch !== 'function') return;
    fetch('https://firestore.googleapis.com/v1/projects/alexbes-shop/databases/(default)/documents/photos/' + docId, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var d = j && j.fields && j.fields.data && j.fields.data.stringValue;
        if (!d || d.indexOf('data:image/') !== 0) return;
        setBnrSrc(sels, d);
        try { localStorage.setItem(ck, d); localStorage.setItem(vk, ver); } catch (e) {}
      }).catch(function () {});
  }
  function apply() {
    var css = '';
    Object.keys(HIDE).forEach(function (k) { if (S[k] === false) css += HIDE[k] + '{display:none!important}'; });
    if (/^#[0-9a-f]{6}$/i.test(v('c_accent'))) css += ':root{--yellow:' + v('c_accent') + ';--yellow2:' + v('c_accent') + '}';
    if (/^#[0-9a-f]{6}$/i.test(v('c_bg'))) css += ':root{--bg:' + v('c_bg') + '}body{background:' + v('c_bg') + '}';
    var st = document.getElementById('site-set-css'); if (!st) { st = document.createElement('style'); st.id = 'site-set-css'; document.head.appendChild(st); }
    st.textContent = css;
    var nb = document.getElementById('site-notice');
    if (v('notice') && S.show_notice !== false) {
      if (!nb) { nb = document.createElement('div'); nb.id = 'site-notice'; nb.setAttribute('role', 'note');
        document.body.insertBefore(nb, document.body.firstChild); }
      placeNotice(nb);
      renderNotice(nb, v('notice'));
    } else if (nb) nb.remove();
    txt('.tgpromo__txt b', 'tg_title'); txt('.tgpromo__sub', 'tg_sub'); txt('.tgpromo__go', 'tg_btn');
    txt('.brand__sub', 'brand_sub'); txt('.ftr__about .ftr__line:not(.muted)', 'brand_sub');
    if (v('search_ph')) { var q = document.getElementById('q'); if (q) q.setAttribute('placeholder', v('search_ph')); }
    txt('.hero__btn', 'hero_btn');
    txt('.nyb__greet-t', 'ny_title'); txt('.nyb__greet-s span', 'ny_sub');
    applyCustomBanner('ny', '_banner_ny', 'bnr_ny_v', ['#nyb-img']);
    applyCustomBanner('main', '_banner_main', 'bnr_main_v', ['#bnr-img', '.bnr__poster']); txt('#cattiles-ttl', 'cats_title'); txt('#tips-ttl', 'tips_title'); txt('#how > h2', 'how_title');
    [1, 2, 3, 4].forEach(function (i) { txt('#how .steps li:nth-child(' + i + ') > b', 'step' + i + 't'); txt('#how .steps li:nth-child(' + i + ') > span', 'step' + i + 'd'); });
    txt('.moti h3', 'moti_title'); txt('.moti p:nth-of-type(1)', 'moti1'); txt('.moti p:nth-of-type(2)', 'moti2'); txt('.moti__sign', 'moti_sign');
    txt('.ftr__about .ftr__line.muted', 'ftr_about'); txt('#seo-ttl', 'seo_h2');
    if (v('ftr_note')) { var u = document.querySelector('.ftr__bottom .muted.small'); if (u && u.lastChild && u.lastChild.nodeType === 3) u.lastChild.nodeValue = '. ' + v('ftr_note').replace(/^\.\s*/, ''); }
    var home = /^\/(index\.html)?$/.test(location.pathname);
    if (home && v('home_title')) document.title = v('home_title');
    if (home && v('home_desc')) { var md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', v('home_desc')); }
    contacts();
  }

  /* 17.12.2026: верхня смуга-оголошення — читабельний вигляд і кнопка «Зареєструватися».
     Оголошення про реєстрацію/бонуси (як задане в адмінці зараз) показуємо як заклик зареєструватися:
     заголовок + один рядок підпису (лише те, що справді дає акаунт: кошик в акаунті на всіх пристроях) + кнопка,
     що відкриває наявне вікно «Реєстрація або вхід» (js/fb.js, [data-open-acct]); на сторінках без цього вікна — перехід на /?signup=1.
     Інший текст оголошення з адмінки показуємо як є (без емодзі), у тому ж стилі.
     17.12.2026 (Alex): хрестика немає — смугу не можна закрити; вона показується всім, хто не ввійшов в акаунт (старі записи про закриття ігноруються),
     і зникає лише після входу/реєстрації. */
  var NK = 'alexbes_notice_x2'; /* 17.12.2026: новий ключ — хто закрив попередню смугу, побачить нову */
  var IC_USER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8.2" r="3.9"/><path d="M4.6 20.2c.9-3.7 3.9-5.6 7.4-5.6s6.5 1.9 7.4 5.6"/><path d="M19.5 3.2v4M17.5 5.2h4"/></svg>';
  var IC_X = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var CSS = '#site-notice.sn{position:relative;background:linear-gradient(180deg,#ffe14d 0%,#ffd700 55%,#f5c800 100%);color:#08111f;border-bottom:1px solid rgba(8,17,31,.25);box-shadow:0 6px 18px rgba(0,0,0,.25);padding:11px 14px 12px 14px;text-align:left;font-weight:400;box-sizing:border-box}' +
    '#site-notice .sn__in{display:flex;align-items:center;gap:12px;max-width:1180px;margin:0 auto}' +
    '#site-notice .sn__ic{flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#ffd700;background:#08111f;box-shadow:inset 0 0 0 1px rgba(255,215,0,.35)}' +
    '#site-notice .sn__tx{flex:1 1 auto;min-width:0}' +
    '#site-notice .sn__h{display:block;font-size:17px;line-height:1.2;font-weight:800;color:#08111f;letter-spacing:.1px}' +
    '#site-notice .sn__s{display:block;margin-top:3px;font-size:15px;line-height:1.3;font-weight:600;color:#14213a}' +
    '#site-notice .sn__b{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 20px;border:0;border-radius:12px;background:#08111f;color:#ffd700;font:800 15.5px/1 inherit;font-family:inherit;cursor:pointer;white-space:nowrap;box-shadow:0 2px 0 rgba(0,0,0,.25)}' +
    '#site-notice .sn__b:hover{background:#142338}' +
    '#site-notice .sn__x{position:absolute;top:6px;right:6px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:transparent;color:rgba(8,17,31,.7);cursor:pointer;padding:0}' +
    '#site-notice .sn__x:hover{color:#08111f;background:rgba(8,17,31,.1)}' +
    '#site-notice .sn__plain{font-size:15.5px;line-height:1.35;font-weight:700;color:#08111f;white-space:pre-line}' +
    '@media (max-width:699px){#site-notice.sn{padding:10px 12px 11px 12px}#site-notice .sn__in{flex-wrap:wrap;gap:8px 10px}#site-notice .sn__ic{width:38px;height:38px;border-radius:11px}#site-notice .sn__tx{flex:1 1 calc(100% - 48px)}#site-notice .sn__h{font-size:16.5px}#site-notice .sn__s{font-size:15px}#site-notice .sn__b{flex:1 1 100%;width:100%;min-height:44px;font-size:16px}}';
  function clean(t) { return String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{FFFD}\u{200D}]/gu, '').replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim(); }
  /* Смуга вставляється над усім вмістом уже після першого показу сторінки, і браузер (scroll anchoring)
     зсуває сторінку вниз рівно на її висоту — смуга опиняється над видимою частиною. Якщо відвідувач ще не гортав,
     повертаємо сторінку на самий верх, щоб смугу було видно одразу. */
  var userScrolled = false;
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { userScrolled = true; }, { passive: true }); });
  function keepTop(nb) {
    var fix = function () {
      if (userScrolled || !nb.isConnected) return;
      var y = window.scrollY || document.documentElement.scrollTop || 0, h = nb.offsetHeight;
      if (y > 0 && y <= h + 2) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    };
    fix(); setTimeout(fix, 60); setTimeout(fix, 400); setTimeout(fix, 1200);
  }
  function loggedIn() {
    try { if (localStorage.getItem('alexbes_cart_uid')) return true; } catch (e) {}
    var b = document.querySelector('.acctbtn.on'); return !!b;
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function renderNotice(nb, raw) {
    var key = raw;
    if (loggedIn()) { nb.remove(); return; } /* 17.12.2026: закриття більше немає — збережені alexbes_notice_x / _x2 не враховуємо */
    if (!document.getElementById('site-notice-css')) { var st = document.createElement('style'); st.id = 'site-notice-css'; st.textContent = CSS; document.head.appendChild(st); }
    nb.className = 'sn'; nb.setAttribute('data-key', key);
    keepTop(nb);
    var signup = /реєстрац|бонус/i.test(raw);
    if (signup) {
      nb.innerHTML = '<div class="sn__in"><span class="sn__tx"><b class="sn__h"><span>Кожна покупка</span> <span>приносить <em>бонуси</em></span></b>' +
        '<span class="sn__s">Зареєструйся зараз, купуй і обмінюй<br>бонуси на знижки та товари.</span>' +
        '<button type="button" class="sn__b" data-sn-signup><span class="sn__ic">' + IC_USER + '</span><span class="sn__bt">Зареєструватися</span><span class="sn__arr" aria-hidden="true">›</span></button></span></div>';
    } else {
      nb.innerHTML = '<div class="sn__in"><span class="sn__tx sn__plain">' + esc(clean(raw)) + '</span></div>';
    }
  }
  function openSignup() {
    var b = document.querySelector('[data-open-acct]');
    if (b && document.getElementById('amodal')) { b.hidden = false; b.click(); return; }
    location.href = '/?signup=1';
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#site-notice [data-sn-signup]') : null;
    if (!t) return;
    var nb = document.getElementById('site-notice');
    openSignup();
  });
  // вхід в акаунт після завантаження сторінки — смугу ховаємо
  try {
    var mo = new MutationObserver(function () { var nb = document.getElementById('site-notice'); if (nb && loggedIn()) nb.remove(); });
    var startMo = function () { mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'] }); };
    if (document.body) startMo(); else document.addEventListener('DOMContentLoaded', startMo);
  } catch (e) {}
  // перехід зі сторінки товару: /?signup=1 — відкрити вікно реєстрації, щойно воно готове
  try {
    if (/[?&]signup=1(&|$)/.test(location.search)) {
      var tries = 0, tm = setInterval(function () {
        tries++;
        var b = document.querySelector('[data-open-acct]');
        if (b && !b.hidden && document.getElementById('amodal') && window.AlexBes) { /* !b.hidden — js/fb.js уже підключив обробник */ clearInterval(tm); b.hidden = false; b.click();
          try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
        else if (tries > 60) clearInterval(tm);
      }, 250);
    }
  } catch (e) {}
  /* 17.12.2026: «Отримати консультацію» (.consulttop) — під пошуком, над відео; відступи для нього тут.
     17.12.2026 17:39 (Alex: «Верни на самий верх»): смуга реєстрації знову на самому верху всіх сторінок. */
  var PLACE_CSS = '.consulttop{margin:0 0 14px}.consulttop .hero__btn{margin-left:auto;margin-right:auto}';
  function placeNotice(nb) {
    if (!document.getElementById('site-notice-place-css')) { var st = document.createElement('style'); st.id = 'site-notice-place-css'; st.textContent = PLACE_CSS; document.head.appendChild(st); }
    if (nb.parentNode !== document.body || document.body.firstElementChild !== nb) document.body.insertBefore(nb, document.body.firstChild);
  }
  function run() { try { apply(); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  try {
    loadCatalog(false).then(function (res) {
      if (!res || !res.site || typeof res.site !== 'object') return;
      var n = res.site;
      var was = JSON.stringify(S);
      if (JSON.stringify(n) === was) return;
      S = n; window.ALEXBES_SITE = n; run();
    }).catch(function () {});
  } catch (e) {}
})();
