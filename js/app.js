/* Alex_bes😈 catalog — vanilla JS, no build step. Works from file:// and any static host. */
(function () {
  'use strict';
  var CONFIG = {
    orderTelegram: 'https://t.me/alex_bespik', // особистий Telegram для замовлень
    orderBot: 'https://t.me/AlexBes_order_bot',
    whatsapp: 'https://wa.me/380995264262',
    viber: 'https://viber.me/380995264262',
    instagram: 'https://ig.me/m/alex_bespik',
    phone: '+380995264262', phoneLabel: '099 526 42 62',
    siteName: 'Alex_bes😈',
    titleName: 'Alex_bes', // 08.10: назва в <title> (без емодзі); siteName лишається в тексті замовлень
    homeTitle: 'Фарбопульти Meiji, SATA і автофарби PALINAL | Alex_bes, Чернівці',
    uahRate: 52 // фіксований курс: ціни зберігаються в € (price_eur), на сайті показуються в гривнях = € × uahRate
  };
  /* 22.10.2026: контакти з адмінки («Налаштування» -> products/_site, js/site-settings.js); порожнє = як вище */
  (function (S) {
    var t = function (k) { return S && typeof S[k] === 'string' ? S[k].trim().replace(/^@/, '') : ''; };
    var d = t('phone').replace(/[^\d]/g, '');
    if (t('tg')) CONFIG.orderTelegram = 'https://t.me/' + t('tg');
    if (t('bot')) CONFIG.orderBot = 'https://t.me/' + t('bot');
    if (t('insta')) CONFIG.instagram = 'https://ig.me/m/' + t('insta');
    if (d.length >= 10) { CONFIG.phone = '+' + d; CONFIG.whatsapp = 'https://wa.me/' + d; CONFIG.viber = 'https://viber.me/' + d;
      var l = d.length === 12 && d.indexOf('380') === 0 ? '0' + d.slice(3) : d; CONFIG.phoneLabel = l.length === 10 ? l.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : '+' + d; }
    if (t('home_title')) CONFIG.homeTitle = S.home_title.trim();
    CONFIG.consultText = (S && typeof S.consult === 'string' && S.consult.trim()) ? S.consult.trim() + ' ' : 'Добрий день! Потрібна консультація щодо: ';
  })(window.ALEXBES_SITE || {});
  var DATA = window.ALEXBES_DATA || { categories: [], products: [] };
  // 08.10.2026: hidden:true у products.json — товар прихований за замовчуванням (адмінка може показати: products/{id}.hidden = false)
  // 16.10.2026: товар може бути ще й у додаткових розділах (p.also_cats), напр. ПДР -> «Додаткове обладнання»
  function inCatX(p, c) { return p.category === c || (!!p.also_cats && p.also_cats.indexOf(c) >= 0); }
  /* 24.12.2026 (Alex): розділ «Розпродаж −50%». Товари розпродажу — список у службовому записі products/_sale50
     (description = JSON {items:{id:{price_eur, price_old_eur, variants:[{price_eur, price_old_eur}|null]|null}} — ціни ДО розпродажу, щоб вимкнення їх повернуло).
     Ціни розпродажу адмінка записує в сам товар (price_eur = половина, price_old_eur = попередня ціна), тож картка, сторінка товару, кошик і накладна бачать одну ціну.
     Тут товар лише додатково показується в розділі rozprodazh (also_cats) і позначається sale50 — на нього не діють знижки й бонуси. */
  var SALE50 = {};
  var SALE_CAT = 'rozprodazh';
  function isSale50(p) { return !!(p && SALE50[p.id]); }
  function applySale50(list) {
    list.forEach(function (p) {
      var on = !!SALE50[p.id];
      var ac = Array.isArray(p.also_cats) ? p.also_cats.filter(function (c) { return c !== SALE_CAT; }) : [];
      if (on && p.category !== SALE_CAT) ac.push(SALE_CAT);
      if (ac.length) p.also_cats = ac; else if (p.also_cats) delete p.also_cats;
      if (on) p.sale50 = true; else if (p.sale50) delete p.sale50;
    });
  }
  function readSale50(docs) {
    SALE50 = {};
    (docs || []).forEach(function (d) {
      if (!d || d.id !== '_sale50') return;
      try { var o = JSON.parse(d.description || '{}'); var it = o && o.items; if (it && typeof it === 'object') Object.keys(it).forEach(function (k) { if (it[k]) SALE50[k] = it[k]; }); } catch (e) {}
    });
  }
  // 01.12.2026 (Alex): розділ «Пропозиція від партнерів» прибрано з сайту — товари лишаються в даних, але не показуються (щоб повернути — прибрати 'partners' звідси)
  var HIDDEN_CATS = { partners: 1 };
  // 24.12.2026 (Alex): розділи «Абразиви та підготовка поверхні» і «Абразиви SANDWOX» об'єднано в один «Абразиви та підготовка поверхні»
  var CAT_MERGE = { sandwox: 'abraz' };
  function mergeCat(p) { if (p && CAT_MERGE[p.category]) { p.category = CAT_MERGE[p.category]; var c = (DATA.categories || []).filter(function (x) { return x.id === p.category; })[0]; if (c) p.category_name = c.name; } return p; }
  DATA.products.forEach(mergeCat);
  var ALL_STATIC = DATA.products, PRODUCTS = ALL_STATIC.filter(function (p) { return !p.hidden && !HIDDEN_CATS[p.category]; }), CATS = DATA.categories;
  CATS.forEach(function (c) { c.count = PRODUCTS.filter(function (p) { return inCatX(p, c.id); }).length; }); // лише видимі
  var byId = {}; PRODUCTS.forEach(function (p) { byId[p.id] = p; });
  var catById = {}; CATS.forEach(function (c) { catById[c.id] = c; });

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* 09.10.2026: точки розширення для js/ux.js (пошук-підказки, фільтри, панель замовлення, перегляд фото, шапка) */
  var uxHooks = {};
  function uxHook(name, arg) { var r, a = uxHooks[name]; if (!a) return r; for (var i = 0; i < a.length; i++) { try { var x = a[i](arg); if (x !== undefined) { r = x; if (name === 'filter') arg = x; } } catch (e) { try { console.warn('ux hook', name, e); } catch (z) {} } } return r; }
  /* ---------- prices: € (stored) -> гривні (shown) ---------- */
  function toUah(e) { return Math.round(Number(e) * CONFIG.uahRate); } // ціла гривня
  function fmtUah(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' грн'; } // 21840 -> "21 840 грн"
  var uahTxt = function (e) { return fmtUah(toUah(e)); }; // plain text (order message)
  var uah = function (e) { return uahTxt(e).replace(/ /g, '\u00a0'); }; // HTML: no line break inside the price
  // free text from data/admin (description, price_label, variant labels, price_note): "420 €", "+25 €", "19,3€" -> гривні;
  // drop leftover "у €" / "в €" wording ("Прайс Palinal у € (пост 147)" -> "Прайс Palinal (пост 147)")
  var EUR_NUM = /(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,](\d+))?\s?€/g;
  function uahText(s) {
    if (s == null) return s;
    s = String(s);
    if (s.indexOf('€') < 0) return s;
    s = s.replace(/(\d[\d.,]*)\s?€\s*·\s*[\d\s.,]+\s?\$\s*·\s*(?=[\d\s]+грн)/g, ''); // "308€ · 360$ · 16 000 грн" -> keep the original грн
    s = s.replace(EUR_NUM, function (m, a, b) { return fmtUah(toUah(parseFloat(a.replace(/[ \u00a0\u202f]/g, '') + (b ? '.' + b : '')))).replace(/ /g, '\u00a0'); });
    s = s.replace(/\s+[ув]\s+€(?:\s*\(по курсу НБУ\))?/g, '').replace(/\s*€/g, ' грн');
    return s;
  }

  var state = { cat: 'all', q: '', sort: 'def', brand: '', sub: '' };
  /* усі фарбопульти й пістолети — один розділ «guns»; старі розділи (посилання #/c/meiji тощо) ведуть туди ж, Meiji/SATA — фільтром бренду */
  var CAT_ALIAS = { sandwox: ['abraz', ''], /* 24.12.2026 (Alex): «Абразиви SANDWOX» об'єднано з «Абразиви та підготовка поверхні» */ pdr: ['budget', ''], pnevmo: ['budget', ''], meiji: ['guns', 'meiji'], sata: ['guns', 'sata'], tuba: ['guns', 'tuba'], guns2: ['guns', ''], putty: ['abraz', ''], shpak: ['abraz', ''], cn: ['budget', ''], china: ['budget', ''],
    lak: ['palinal', 'lak'], emal2k: ['palinal', 'emal2k'], baza: ['palinal', 'baza'], grunt: ['palinal', 'grunt'], rozch: ['palinal', 'rozch'], // 04.10: усі PALINAL (крім шпаклівок) — один розділ
    acc: ['budget', ''], tools: ['budget', ''], ppe: ['budget', ''], equip: ['budget', ''],
    cloth: ['polish', 'cloth'], seal: ['chem', 'seal'] }; // 04.10: мікрофібра → «Полірування та догляд», герметики → «Автохімія та герметики» // 04.10: аксесуари + інструмент + захист — один розділ «equip»
  /* об’єднані картки: старе посилання #/p/<id> веде на нову */
  var PROD_ALIAS = { '3m-trizact-foam-8000': '3m-trizact-50341', 'pal-fast-air': 'pal-873-fast',
    'pal-923-smart-5l': 'pal-923-smart', 'pal-923-as90-5l': 'pal-923-as90', 'pal-223-flash-5l': 'pal-223-flash-new', 'pal-223-shine-5l': 'pal-223-shine',
    'pal-075-0020-5l': 'pal-075-0020', 'pal-075-0030-5l': 'pal-075-0030', 'pal-077-5l': 'pal-077', 'savex-646': 'savex-646-1l', 'savex-acrylic': 'savex-acrylic-1l', 'savex-metalic': 'savex-metallic-1l', 'savex-gun-cleaner': 'savex-gun-cleaner-1l', 'sanding-sponges-p80-p3000': 'sanding-sponges-24-p80-p3000', 'barpicar-masking-film-8': 'barpicar-masking-film' }; // solvmerge-20261009, spongemerge-20261016, filmmerge-20261117
  /* lakmerge-20261009: лаки 5 л об’єднано з карткою 1 л — старе посилання / рядок кошика відкриває варіант 5 л (індекс) */
  var PROD_ALIAS_VI = { 'pal-923-smart-5l': 1, 'pal-923-as90-5l': 1, 'pal-223-flash-5l': 1, 'pal-223-shine-5l': 1, 'pal-075-0020-5l': 1, 'pal-075-0030-5l': 1, 'pal-077-5l': 1, 'savex-646': 1, 'savex-acrylic': 1, 'savex-metalic': 1, 'savex-gun-cleaner': 1 };
  function aliasId(id) { return PROD_ALIAS[id] && !byId[id] ? PROD_ALIAS[id] : id; }
  var GUN_BRANDS = [{ k: 'meiji', t: 'Meiji', re: /meiji/i }, { k: 'sata', t: 'SATA', re: /sata/i }, { k: 'norber', t: 'Norber Alonso', re: /norber|\balonso\b|\bfoxy\b/i }, { k: 'ntools', t: 'NTools', re: /ntools/i }, { k: 'italco', t: 'ITALCO', re: /italco/i }, { k: 'auarita', t: 'Auarita', re: /auarita/i }, { k: 'tuba', t: 'TUBA', re: /\btuba\b/i }, { k: 'other', t: 'Інші', re: null }];
  function gunBrand(p) { var s = (p.brand || '') + ' ' + p.name; for (var i = 0; i < GUN_BRANDS.length - 1; i++) if (GUN_BRANDS[i].re.test(s)) return GUN_BRANDS[i].k; return 'other'; }
  /* 17.12.2026 (Alex): у фільтрі «Бренд» розділу фарбопультів NTools, ITALCO, Auarita та «Інші» об’єднано в одну кнопку «Інші виробники» (ключ other). Бренд самого товару не змінюється. */
  var GUN_MAIN_BRANDS = ['meiji', 'sata', 'norber', 'tuba'];
  function gunBrandGroup(p) { var b = gunBrand(p); return GUN_MAIN_BRANDS.indexOf(b) >= 0 ? b : 'other'; }
  /* 22.11.2026: бренди в «Пропозиція від партнерів» — нормалізовані назви фірм; без бренду та рідкісні (< 3 у розділі) — в «Інші». */
  var PT_BRAND_MIN = 3;
  var PT_BRANDS = [
    { k: 'carsgift', t: "Car's Gift", re: /car['’`]?s?\s*gift/i },
    { k: 'devilbiss', t: 'DeVilbiss', re: /devilbiss/i },
    { k: 'walcom', t: 'Walcom', re: /\bwalcom\b|\baz4\b|\bair\s*gunsa\b/i },
    { k: 'rupes', t: 'RUPES', re: /\brupes\b|\bbigfoot\b|\bmarkiii\b/i },
    { k: 'mirka', t: 'Mirka', re: /\bmirka\b|\bpolarshine\b/i },
    { k: 'iwata', t: 'IWATA', re: /\biwata\b|\banest\b/i },
    { k: 'avalon', t: 'Avalon', re: /\bavalon\b/i },
    { k: 'ani', t: 'ANI', re: /\bani\b/i },
    { k: 'auarita', t: 'Auarita', re: /auarita/i },
    { k: 'olym', t: 'OLYM', re: /\bolym\b/i },
    { k: 'italco', t: 'Italco', re: /\bitalco\b/i },
    { k: 'sico', t: 'SICO', re: /\bsico\b/i },
    { k: 'ntools', t: 'NTools', re: /\bntools\b/i },
    { k: 'mixon', t: 'Mixon', re: /\bmixon\b/i },
    { k: 'tekwey', t: 'Tekwey', re: /\btekwey\b/i },
    { k: 'irad', t: 'IRAD', re: /\birad\b/i },
    { k: 'sigma', t: 'SIGMA', re: /\bsigma\b/i },
    { k: 'other', t: 'Інші', re: null }
  ];
  var PT_BRAND_ALIAS = {
    'bigfoot': 'rupes', 'markiii': 'rupes', 'polarshine': 'mirka', 'az4': 'walcom',
    "car's gift": 'carsgift', 'cars gift': 'carsgift'
  };

  function ptNormBrand(s) { return String(s || '').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(); }
  function ptBrandCanon(p) {
    var b = ptNormBrand(p && p.brand), n = (p && p.name) || '', i, br;
    if (b === 'one') {
      if (/3d/i.test(n)) return '3d';
      if (/one\s*tech/i.test(n)) return 'onetech';
      return 'other';
    }
    if (b === 'speed') return /3d/i.test(n) ? '3d' : 'other';
    if (b && PT_BRAND_ALIAS[b]) return PT_BRAND_ALIAS[b];
    if (b) {
      for (i = 0; i < PT_BRANDS.length - 1; i++) if (PT_BRANDS[i].re.test(b)) return PT_BRANDS[i].k;
    }
    for (i = 0; i < PT_BRANDS.length - 1; i++) if (PT_BRANDS[i].re.test(n)) return PT_BRANDS[i].k;
    return 'other';
  }
  var _ptFold = null, _ptFoldN = -1;
  function ptBrand(p) {
    if (_ptFoldN !== PRODUCTS.length) {
      var c = {};
      PRODUCTS.forEach(function (x) {
        if (x.category !== 'partners') return;
        var k = ptBrandCanon(x);
        c[k] = (c[k] || 0) + 1;
      });
      _ptFold = { other: 'other' };
      PT_BRANDS.forEach(function (b) {
        if (b.k !== 'other') _ptFold[b.k] = (c[b.k] || 0) >= PT_BRAND_MIN ? b.k : 'other';
      });
      _ptFoldN = PRODUCTS.length;
    }
    return _ptFold[ptBrandCanon(p)] || 'other';
  }
  function catKeepsBrand() { return state.cat === 'guns' || state.cat === 'partners' || state.cat === 'abraz'; } // 24.12.2026: в абразивах — фільтр «Бренд: SANDWOX»
  function brandOf(p) { return state.cat === 'partners' ? ptBrand(p) : state.cat === 'abraz' ? (/sandwox/i.test((p.brand || '') + ' ' + (p.name || '')) ? 'sandwox' : 'other') : gunBrandGroup(p); }
  /* 04.10: підрозділи (чипи) всередині розділу: PALINAL — за типом товару; фарбопульти — за типом (+ фільтр бренду) */
  var GUN_MINI = /міні|mini|spot|\b0\.8\b/i;
  var SUBCATS = {
    palinal: { label: 'Розділ', items: [
      { k: 'emal1k', t: '1K емалі', f: function (p) { return p.sub === 'emal1k'; } },
      { k: 'emal2k', t: '2K автоемалі', f: function (p) { return p.sub === 'emal2k'; } },
      { k: 'baza', t: 'Базові фарби', f: function (p) { return p.sub === 'baza'; } },
      { k: 'lak', t: 'Лаки', f: function (p) { return p.sub === 'lak'; } },
      { k: 'grunt', t: 'Ґрунти', f: function (p) { return p.sub === 'grunt'; } },
      { k: 'shpak', t: 'Шпаклівки', f: function (p) { return p.sub === 'shpak'; } },
      { k: 'rozch', t: 'Розчинники', f: function (p) { return p.sub === 'rozch' && /розчинник|thinner/i.test(p.name); } },
      { k: 'antisil', t: 'Антисилікони', f: function (p) { return p.sub === 'rozch' && /антисилікон/i.test(p.name) && !/добавк/i.test(p.name); } },
      { k: 'dobavky', t: 'Добавки', f: function (p) { return p.sub === 'rozch' && !/розчинник|thinner|каталог/i.test(p.name) && !(/антисилікон/i.test(p.name) && !/добавк/i.test(p.name)); } },
      { k: 'system', t: 'Змішувальні системи та каталог', f: function (p) { return p.sub === 'system' || (p.sub === 'rozch' && /каталог/i.test(p.name)); } }
    ] },
    equip: { label: 'Розділ', items: [
      { k: 'gauge', t: 'Манометри та регулятори', f: function (p) { return eqType(p) === 'gauge'; } },
      { k: 'pps', t: 'PPS-системи та бачки', f: function (p) { return eqType(p) === 'pps'; } },
      { k: 'gunacc', t: 'Аксесуари для фарбопульта', f: function (p) { return eqType(p) === 'gunacc'; } },
      { k: 'equipment', t: 'Обладнання', f: function (p) { return eqType(p) === 'equipment'; } },
      { k: 'tools', t: 'Інструмент', f: function (p) { return eqType(p) === 'tools'; } },
      { k: 'ppe', t: 'Засоби захисту', f: function (p) { return eqType(p) === 'ppe'; } }
    ] },
    polish: { label: 'Розділ', items: [
      { k: 'paste', t: 'Полірувальні пасти', f: function (p) { return plType(p) === 'paste'; } },
      { k: 'pads', t: 'Полірувальні круги', f: function (p) { return plType(p) === 'pads'; } },
      { k: 'care', t: 'Догляд і захист', f: function (p) { return plType(p) === 'care'; } },
      { k: 'cloth', t: 'Мікрофібра та серветки', f: function (p) { return plType(p) === 'cloth'; } }
    ] },
    chem: { label: 'Розділ', items: [
      { k: 'seal', t: 'Герметики та клеї', f: function (p) { return chType(p) === 'seal'; } },
      { k: 'antikor', t: 'Антикор і антигравій', f: function (p) { return chType(p) === 'antikor'; } },
      { k: 'additive', t: 'Добавки та змивки', f: function (p) { return chType(p) === 'additive'; } }
    ] },
    // 16.10.2026: «Додаткове обладнання» (cn) — детальні типи за назвою (cnType)
    cn: { label: 'Тип', items: [
      { k: 'guns', t: 'Фарбопульти та пістолети', f: function (p) { return cnType(p) === 'guns'; } },
      { k: 'reg', t: 'Регулятори тиску', f: function (p) { return cnType(p) === 'reg'; } },
      { k: 'pneu', t: 'Пневмоінструмент', f: function (p) { return cnType(p) === 'pneu'; } },
      { k: 'blocks', t: 'Шліфувальні бруски', f: function (p) { return cnType(p) === 'blocks'; } },
      { k: 'abr', t: 'Абразиви та губки', f: function (p) { return cnType(p) === 'abr'; } },
      { k: 'pdr', t: 'ПДР і рихтування', f: function (p) { return cnType(p) === 'pdr'; } },
      { k: 'care', t: 'Чистка та аксесуари', f: function (p) { return cnType(p) === 'care'; } },
      { k: 'measure', t: 'Вимірювальні прилади', f: function (p) { return cnType(p) === 'measure'; } },
      { k: 'other', t: 'Інше', f: function (p) { return cnType(p) === 'other'; } }
    ] },
    abraz: { label: 'Тип', items: [
      { k: 'discs', t: 'Шліфувальні диски', f: function (p) { return abType(p) === 'discs'; } },
      { k: 'sheets', t: 'Листи та рулони', f: function (p) { return abType(p) === 'sheets'; } },
      { k: 'sponges', t: 'Губки та нетканий абразив', f: function (p) { return abType(p) === 'sponges'; } },
      { k: 'misc', t: 'Серветки та пасти', f: function (p) { return abType(p) === 'misc'; } }
    ] },
    mask: { label: 'Тип', items: [
      { k: 'tape', t: 'Малярні стрічки', f: function (p) { return /стрічк/i.test(p.name); } },
      { k: 'paper', t: 'Папір і плівка', f: function (p) { return !/стрічк/i.test(p.name); } }
    ] },
    shpak: { label: 'Бренд', items: [
      { k: 'palinal', t: 'PALINAL', f: function (p) { return /palinal/i.test(p.name); } },
      { k: 'novol', t: 'NOVOL', f: function (p) { return /novol/i.test(p.name); } },
      { k: 'other', t: 'Інші', f: function (p) { return !/palinal|novol/i.test(p.name); } }
    ] },
    savex: { label: 'Тип', items: [
      { k: 'thinner', t: 'Розчинники', f: function (p) { return /розчинник/i.test(p.name); } },
      { k: 'degreaser', t: 'Знежирювачі', f: function (p) { return /знежирювач/i.test(p.name); } },
      { k: 'cleaner', t: 'Для миття обладнання', f: function (p) { return !/розчинник|знежирювач/i.test(p.name); } }
    ] },
    guns: { label: 'Тип', items: [
      { k: 'spray', t: 'Фарбопульти', f: function (p) { return p.sub !== 'air' && !GUN_MINI.test(p.name); } },
      { k: 'mini', t: 'Міні-фарбопульти', f: function (p) { return p.sub !== 'air' && GUN_MINI.test(p.name); } },
      { k: 'special', t: 'Спеціальні пістолети', f: function (p) { return p.sub === 'air'; } }
    ] },
    budget: { label: 'Тип', items: [
      { k: 'guns', t: 'Фарбопульти', f: function (p) { return bdType(p) === 'guns'; } },
      { k: 'pps', t: 'PPS і аксесуари до фарбопультів', f: function (p) { return bdType(p) === 'pps'; } },
      { k: 'airbrush', t: 'Аерографи', f: function (p) { return bdType(p) === 'airbrush'; } },
      { k: 'pneu', t: 'Шліфмашинки і пневмоінструмент', f: function (p) { return bdType(p) === 'pneu'; } },
      { k: 'blocks', t: 'Шліфувальні бруски', f: function (p) { return bdType(p) === 'blocks'; } },
      { k: 'abr', t: 'Абразиви і диски', f: function (p) { return bdType(p) === 'abr'; } },
      { k: 'pdr', t: 'PDR і кузовний інструмент', f: function (p) { return bdType(p) === 'pdr'; } },
      { k: 'reg', t: 'Регулятори тиску', f: function (p) { return bdType(p) === 'reg'; } },
      { k: 'other', t: 'Інше', f: function (p) { return bdType(p) === 'other'; } }
    ] },
    // 02.12.2026: «Абразиви SANDWOX» — підрозділи за полем sub
    sandwox: { label: 'Тип', items: [
      { k: 'disk', t: 'Диски Ø150 мм', f: function (p) { return p.sub === 'disk'; } },
      { k: 'strip', t: 'Смужки 70 мм', f: function (p) { return p.sub === 'strip'; } },
      { k: 'sheet', t: 'Листи та губки', f: function (p) { return p.sub === 'sheet'; } },
      { k: 'roll', t: 'Рулони', f: function (p) { return p.sub === 'roll'; } },
      { k: 'pad', t: 'Підкладки', f: function (p) { return p.sub === 'pad'; } }
    ] },
    // 30.11.2026: «BarpiCar» — підрозділи за полем sub
    barpicar: { label: 'Тип', items: [
      { k: 'shpak', t: 'Шпаклівки', f: function (p) { return p.sub === 'shpak'; } },
      { k: 'grunt', t: 'Ґрунти', f: function (p) { return p.sub === 'grunt'; } },
      { k: 'lak', t: 'Лаки', f: function (p) { return p.sub === 'lak'; } },
      { k: 'rozch', t: 'Розчинники', f: function (p) { return p.sub === 'rozch'; } },
      { k: 'perehid', t: 'Для переходів', f: function (p) { return p.sub === 'perehid'; } },
      { k: 'clean', t: 'Очищувачі та знежирювачі', f: function (p) { return p.sub === 'clean'; } }
    ] },
    // 22.11.2026: підрозділи «Пропозиція від партнерів» — за id (кожний товар рівно в одній групі)
    partners: { label: 'Тип', items: [
      { k: 'guns', t: 'Фарбопульти', f: function (p) { return ptType(p) === 'guns'; } },
      { k: 'sanders', t: 'Шліфувальні машинки', f: function (p) { return ptType(p) === 'sanders'; } },
      { k: 'polishers', t: 'Полірувальні машинки', f: function (p) { return ptType(p) === 'polishers'; } },
      { k: 'hand', t: 'Ручне шліфування та проявка', f: function (p) { return ptType(p) === 'hand'; } },
      { k: 'air', t: 'Підготовка повітря та обдув', f: function (p) { return ptType(p) === 'air'; } },
      { k: 'cups', t: 'Стакани, кришки та PPS', f: function (p) { return ptType(p) === 'cups'; } },
      { k: 'other', t: 'Герметик, пиловидалення та інше', f: function (p) { return ptType(p) === 'other'; } }
    ] },
  };
  var BD_TYPE = {
    'italco-gloss-x1': 'guns',
    'gun-sutu-rp5800-kit': 'guns',
    'gun-ntools-tested': 'guns',
    'gun-hvlp-graffiti': 'guns',
    'ntools-te20': 'guns',
    'gun-m9-pps': 'guns',
    'spi-pro-te20-sticker-bomb': 'guns',
    'gun-374': 'guns',
    'gun-375': 'guns',
    'gun-376': 'guns',
    'gun-primer-17-pps': 'guns',
    'ntools-5000b-upgrades': 'guns',
    'gun-hvlp-13': 'guns',
    'gun-377': 'guns',
    'italco-mini-3003': 'guns',
    'ntools-mini-5002': 'guns',
    'gun-pps-set': 'guns',
    'gun-mini-08': 'guns',
    'auarita-lion': 'guns',
    'auarita-mini': 'guns',
    'auarita-ps5': 'guns',
    'wall-mount-gun-holder': 'pps',
    'auarita-spj06': 'pps',
    'gun-cleaning-brushes-22': 'pps',
    'airbrush-gold-kit': 'airbrush',
    'airbrush-black-kit': 'airbrush',
    'airbrush-chrome-red-kit': 'airbrush',
    'airbrush-cordless-mini': 'airbrush',
    'baishangsi-straight-line-sander': 'pneu',
    'baishangsi-palm-sander-817': 'pneu',
    'baishangsi-orbital-sander-10000': 'pneu',
    'air-belt-sander-10x330': 'pneu',
    'baishangsi-mini-angle-polisher': 'pneu',
    'air-angle-die-grinder-90': 'pneu',
    'aeropro-da-sander': 'pneu',
    'baishangsi-sander': 'pneu',
    'aeropro-a313-sander': 'pneu',
    'sanding-block-kit-7': 'blocks',
    'sanding-frame-adjustable-arc': 'blocks',
    'sanding-block-vacuum-400x70': 'blocks',
    'sanding-block-vacuum-interchangeable': 'blocks',
    'sanding-block-dust-70x125-13h': 'blocks',
    'sanding-plate-spring-70x198': 'blocks',
    'dms-finecut-block': 'blocks',
    'sanding-block-vacuum-125x70-white': 'blocks',
    'sanding-block-dust-yellow': 'blocks',
    'sanding-block-dust-70x200': 'blocks',
    'sanding-block-velcro-black': 'blocks',
    'sanding-file-board-red': 'blocks',
    'strip-discs-quick-change-25': 'abr',
    'strip-discs-quick-change-black-30': 'abr',
    'strip-discs-black-king-2in-21': 'abr',
    'zirconia-sanding-belts-10x330-40': 'abr',
    'sanding-sponges-24-p80-p3000': 'abr',
    'sanding-discs-1in-polishing-set-131': 'abr',
    'sanding-discs-1in-hook-124': 'abr',
    'carbide-burrs-30': 'abr',
    'pdr-hook': 'pdr',
    'pdr-double-hammer-set': 'pdr',
    'pdr-knockdown-handle-set': 'pdr',
    'pdr-glue-puller-kit-red': 'pdr',
    'air-body-saw': 'pdr',
    'pdr-suction-cup-t-handle': 'pdr',
    'body-line-scriber-kit': 'pdr',
    'shpateli-85-600': 'pdr',
    'hardy-japonki': 'pdr',
    'app-sts3': 'pdr',
    'pdr-kit-lifter': 'pdr',
    'pdr-air-wedge-horn': 'pdr',
    'pdr-t-puller-22': 'pdr',
    'pdr-tapdown-lcqjb16': 'pdr',
    'pdr-rods-6': 'pdr',
    'pdr-tapdown-cztc20': 'pdr',
    'air-regulator-gauge-separator-red': 'reg',
    'air-regulator-filter-blue': 'reg',
    'air-regulator-gauge-set-2': 'reg',
    'air-regulator-gauge-adapter': 'reg',
    'foam-sprayer': 'other',
    'degreaser-pump': 'other',
    'washer-pump': 'other',
    'detailing-set': 'other',
    'mercator-gogrip': 'other',
    '3m-d7915-prefilters': 'other',
    'hw-300mini': 'other',
    'microfiber-cleaning-cloths-grey-10': 'other',
    'microfiber-towel-grey-yellow-double': 'other',
    'film-cutter-safety': 'other',
    'ppf-squeegee-kit-5': 'other',
    'car-clips-925': 'other',
  };
  /* 17.11.2026: типи «Додаткове обладнання» — за id (кожний товар рівно в одній групі). sub=china не змінюємо. Для нових з адмінки — за назвою. */
  function bdType(p) {
    if (p && p.id && BD_TYPE[p.id]) return BD_TYPE[p.id];
    var n = ((p && p.name) || '').toLowerCase();
    if (/аерограф/.test(n)) return 'airbrush';
    if (/фарбопульт|пістолет для антиграв|міні-джет/.test(n)) return 'guns';
    if (/pps|перехідник|чистки фарбопульт|кріплення настінне під фарбопульт/.test(n)) return 'pps';
    if (/регулятор тиску|манометр/.test(n)) return 'reg';
    if (/шліфмашин|бормашин|стрічковий напилок|полірувальна машинк/.test(n)) return 'pneu';
    if (/брусок|бруск|рубанок/.test(n)) return 'blocks';
    if (/диск|стрічк|губк|борфрез/.test(n)) return 'abr';
    if (/пдр|вм[’']ятин|рихтуван|шпател|кузовн|розмітник/.test(n)) return 'pdr';
    return 'other';
  }

  var PT_TYPE = {
    'avalon-a30-08': 'guns',
    'avalon-a30-10': 'guns',
    'avalon-a30-12': 'guns',
    'avalon-a60-ump-14': 'guns',
    'avalon-a60-hte-14': 'guns',
    'avalon-a60-hvlp-13': 'guns',
    'devilbiss-gti-pro-lite-gold-te20': 'guns',
    'walcom-slim-kombat-hte-14': 'guns',
    'walcom-slim-kombat-killer-hte-14': 'guns',
    'walcom-slim-xlight-hte-14': 'guns',
    'tekwey-sander-5': 'sanders',
    'sander-brushless-2-5': 'sanders',
    'sander-brushless-5': 'sanders',
    'sander-brushless-8': 'sanders',
    'sander-brushless-70x198-3': 'sanders',
    'rupes-slp41a': 'sanders',
    'mirka-deros-650cv': 'sanders',
    'rupes-er03te': 'sanders',
    'rupes-er05te': 'sanders',
    'cars-gift-idemon': 'polishers',
    'cars-gift-mini-orbital-75-cordless': 'polishers',
    'cars-gift-orbital-125-15': 'polishers',
    'cars-gift-orbital-75-12': 'polishers',
    'cars-gift-rotary-mini': 'polishers',
    'cars-gift-rotary-125': 'polishers',
    'rupes-lhr-21es': 'polishers',
    'mirka-hand-block-70x198-kit': 'hand',
    'auarita-block-dust-70x400': 'hand',
    'auarita-block-70x400': 'hand',
    'auarita-platform-dust-70x125': 'hand',
    'auarita-platform-dust-70x200': 'hand',
    'auarita-platform-velcro-70x198': 'hand',
    'olym-marker-50': 'hand',
    'olym-kit-blue-red-marker': 'hand',
    'olym-guide-coat-blue-500': 'hand',
    'olym-guide-coat-red-500': 'hand',
    'mirka-guide-coat-black-100': 'hand',
    'italco-ac6002': 'air',
    'italco-ac6003': 'air',
    'sigma-refine-filter-12': 'air',
    'irad-super-hose-10': 'air',
    'avalon-ionguard-pro': 'air',
    'pps-cups-650-190-10': 'cups',
    'pps-cups-650-190-50': 'cups',
    'pps-adapter-auarita-iwata-w400': 'cups',
    'pps-adapter-devilbiss-italco': 'cups',
    'pps-adapter-iwata-ls-ws-kiwami': 'cups',
    'pps-adapter-sata-avalon': 'cups',
    'ntools-sealant-gun': 'other',
    'ani-f1-sam-sealant-gun': 'other',
    'rupes-s130epl': 'other',
    'mixon-tornador-m2020': 'other',
    'sico-stand-x': 'other',
    'sico-magnetic-gun-holder': 'other',
};
  /* 22.11.2026: типи «Пропозиція від партнерів» — за id (кожний товар рівно в одній групі). Для нових з адмінки — за назвою. */
  function ptType(p) {
    if (p && p.id && PT_TYPE[p.id]) return PT_TYPE[p.id];
    var n = ((p && p.name) || '').toLowerCase();
    if (/полірувальн/.test(n) && /машинк/.test(n)) return 'polishers';
    if (/тримач|стійка \(стіл\)|стійка для фарбування|мийка фарбопульт/.test(n)) return 'other';
    if (/нанокерам|hendlex/.test(n)) return 'nano';
    if (/ік.?сушк|інфрачервон|ліхтар|scangrip/.test(n)) return 'lighting';
    if (/спотер|зварюв/.test(n)) return 'weld';
    if (/абразив|abralon|assilex|buflex/.test(n)) return 'abrasives';
    if (/полірувальн/.test(n) && /паста|круг|хутро/.test(n) || /поліроль|polarshine/.test(n)) return 'polish_mat';
    if (/свердл|заклепув/.test(n)) return 'tools';
    if (/фарбопульт/.test(n)) return 'guns';
    if (/шліфувальн/.test(n) && /машинк|рубанок/.test(n)) return 'sanders';
    if (/блок|платформ|проявн|заправний маркер/.test(n)) return 'hand';
    if (/\bpps\b|мірний стакан|кришка для мірного|перехідник для системи pps/.test(n)) return 'cups';
    if (/фільтр|вологовідділ|шланг для стисненого|обдувн|підготовк.\s*стисненого повітря|ionguard/.test(n)) return 'air';
    return 'other';
  }

  /* 16.10.2026: типи «Додаткове обладнання» та «Абразиви» — за назвою (порядок перевірок важливий) */
  function cnType(p) {
    if (p.type === 'guns') return 'guns';
    if (/^pdr-/.test(p.id || '') && p.id !== 'pdr-hook') return 'pdr'; // 16.10: увесь колишній розділ «ПДР»
    var n = (p.name || '').toLowerCase();
    if (/товщиномір/.test(n)) return 'measure';
    if (/регулятор|манометр/.test(n)) return 'reg';
    if (/пневмат|шліфмашинк|бормашин/.test(n)) return 'pneu';
    if (/вм[’']ятин|рихтуван|пдр|розмітник/.test(n)) return 'pdr';
    if (/чистк|мийк|щітк/.test(n)) return 'care';
    if (/губк|диск|абразив|шліфувальні стрічки/.test(n)) return 'abr';
    if (/брус|рубанок/.test(n)) return 'blocks';
    return 'other';
  }
  function abType(p) {
    var n = (p.name || '').toLowerCase();
    if (/губк|скотч-брайт|нетканий/.test(n)) return 'sponges';
    if (/диск/.test(n)) return 'discs';
    if (/рулон|лист|аркуш|папір/.test(n)) return 'sheets';
    return 'misc';
  }
  /* тип у розділі «equip»: p.type з даних (merge_guns.py); для товарів, доданих в адмінці, — за назвою */
  function eqType(p) {
    if (p.type) return p.type;
    var n = (p.name || '').toLowerCase();
    if (p.sub === 'ppe') return 'ppe';
    if (/манометр|регулятор/.test(n)) return 'gauge';
    if (/pps|бачок/.test(n)) return 'pps';
    if (/дюз|фарбопульт/.test(n)) return 'gunacc';
    if (/пінник|помп|мийк|фільтр|компресор/.test(n)) return 'equipment';
    return 'tools';
  }
  /* типи в розділах «polish» і «chem»: p.type з даних (merge_guns.py); для товарів з адмінки — за назвою */
  function plType(p) {
    if (p.type) return p.type;
    var n = (p.name || '').toLowerCase();
    if (p.sub === 'cloth') return 'cloth';
    if (/круг/.test(n)) return 'pads';
    if (/віск|поліроль|очищувач|wax|glaze|remover/.test(n)) return 'care';
    return 'paste';
  }
  function chType(p) {
    if (p.type) return p.type;
    var n = (p.name || '').toLowerCase();
    if (p.sub === 'seal' || /герметик|клей/.test(n)) return 'seal';
    if (/антиграв|ірж|антикор/.test(n)) return 'antikor';
    return 'additive';
  }
  function subItem(cat, k) { var s = SUBCATS[cat]; if (!s || !k) return null; for (var i = 0; i < s.items.length; i++) if (s.items[i].k === k) return s.items[i]; return null; }
  function subName(cat, k) { var it = subItem(cat, k); return it ? it.t : ''; }
  function catHash(cat, sub, brand) { return '#/c/' + cat + (sub ? '/' + sub : '') + (brand ? '/' + brand : ''); }
  function inCats(p, arr) { return arr.indexOf(p.category) >= 0 || (!!p.sub && arr.indexOf(p.sub) >= 0); }
  var lastListHash = '#/';

  /* ---------- storage ---------- */
  var mem = {};
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return mem[k] || d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  // cart lines whose product is unknown right now (e.g. added via admin and not loaded yet, or hidden) are kept aside in `orphans`
  // so they survive in storage/account and reappear once the product data arrives.
  var cart = [], orphans = [];
  function cleanLines(arr) {
    var out = [];
    (Array.isArray(arr) ? arr : []).forEach(function (l) {
      if (!l || typeof l.id !== 'string') return;
      if (PROD_ALIAS_VI[l.id] != null && PROD_ALIAS[l.id] && !byId[l.id] && byId[PROD_ALIAS[l.id]]) l = { id: PROD_ALIAS[l.id], vi: PROD_ALIAS_VI[l.id], qty: l.qty }; // lakmerge-20261009
      var vi = Math.max(0, parseInt(l.vi, 10) || 0), qty = Math.max(1, Math.min(9999, parseInt(l.qty, 10) || 1));
      var ex = out.filter(function (x) { return x.id === l.id && x.vi === vi; })[0];
      if (ex) ex.qty += qty; else out.push({ id: l.id, vi: vi, qty: qty });
    });
    return out;
  }
  function splitCart(arr) {
    cart = []; orphans = [];
    cleanLines(arr).forEach(function (l) { (byId[l.id] ? cart : orphans).push(l); });
  }
  splitCart(load('alexbes_cart', []));
  var form = load('alexbes_form', {});
  var cartListeners = [];
  // 08.10.2026: синхронізація «Ім’я / Телефон / Місто / доставка» з профілем акаунта (слухача ставить js/fb.js; для гостя — нічого)
  var formListener = null;
  function formChanged(kind) { if (formListener) { try { formListener({ name: form.name || '', phone: form.phone || '', city: form.city || '' }, kind); } catch (e) {} } }
  function allLines() { return cart.concat(orphans).map(function (l) { return { id: l.id, vi: l.vi, qty: l.qty }; }); }
  function saveCart(silent) {
    save('alexbes_cart', allLines());
    if (!silent) cartListeners.forEach(function (fn) { try { fn(allLines()); } catch (e) {} });
  }

  /* ---------- price helpers ---------- */
  function hasPrice(p) { return p.price_eur != null; }
  function variantOf(p, vi) { return p.variants && p.variants[vi] ? p.variants[vi] : null; }
  function unitPrice(p, vi) { var v = variantOf(p, vi); return v ? v.price_eur : p.price_eur; }
  /* 23.12.2026 (Alex): «Кнопку без затверджувача прибери з всіх товарів». Варіант лишається в даних під своїм індексом
     (щоб не зсунути індекси в уже збережених кошиках), але ніде не пропонується для вибору. */
  var NOHARD_RE = /без\s+затверджувач/i;
  function noHardLabel(s) { return NOHARD_RE.test(String(s || '')); }
  function noHardVi(p, vi) { var v = p && p.variants && p.variants[vi]; return !!(v && noHardLabel(v.label)); }
  function firstRealVi(p) { var vs = (p && p.variants) || []; for (var i = 0; i < vs.length; i++) if (!(vs[i] && noHardLabel(vs[i].label))) return i; return 0; }
  function askVariant(p) { toast('Оберіть, будь ласка, варіант: ' + p.name); }
  function unitLabel(p, vi) { var v = variantOf(p, vi); return v ? v.label : (p.price_label || ''); }
  /* ---------- знижки (08.10.2026): стара ціна перекреслена + «−N%» ----------
     price_eur = поточна (нова) ціна, price_old_eur = стара (у товару й у кожного варіанта); показуємо стару, лише якщо вона
     більша за нову. Нова = стара (грн) × (100 − N) / 100, округлено вниз до гривні (так само _work/discount.py, js/admin.js). */
  function oldOf(o) {
    if (!o || o.price_old_eur == null || o.price_eur == null) return null;
    var a = Number(o.price_old_eur);
    return isFinite(a) && a > 0 && toUah(a) > toUah(o.price_eur) ? a : null;
  }
  function unitOld(p, vi) { var v = variantOf(p, vi); return oldOf(v || p); }
  function hasDisc(p) { return !!(oldOf(p) || (p.variants || []).some(oldOf)); }
  function discPct(old, now) { var a = toUah(old), b = toUah(now); return a > 0 ? Math.round((1 - b / a) * 100) : 0; }
  function discEur(old, pct) { var n = Math.floor(toUah(old) * (100 - pct) / 100); return Math.round(n / CONFIG.uahRate * 1e4) / 1e4; }
  // стара ціна + бейдж; cls: модифікатор розміру (pold--pm у картці товару, pold--sm у списках)
  function oldHTML(old, now, cls) {
    if (old == null || now == null) return '';
    return '<span class="pold' + (cls ? ' ' + cls : '') + '"><s aria-label="Стара ціна">' + uah(old) + '</s><span class="pdisc">\u2212' + discPct(old, now) + '%</span></span>';
  }
  // правки адмінки, збережені ДО появи знижок (є price_eur/variants, немає ключа price_old_eur): якщо товар має знижку
  // в каталозі (disc_pct), ціна з адмінки = стара, знижку застосовуємо до неї. Є ключ price_old_eur — адмінка керує сама.
  function discNorm(bp, d) {
    var pct = bp && bp.disc_pct;
    if (!pct || !d || d.price_old_eur !== undefined || (d.price_eur === undefined && d.variants === undefined)) return d;
    d = Object.assign({}, d);
    if (d.price_eur !== undefined) {
      var pe = d.price_eur == null ? null : parseFloat(d.price_eur);
      if (pe == null || !isFinite(pe)) d.price_old_eur = null; else { d.price_old_eur = pe; d.price_eur = discEur(pe, pct); }
    }
    if (Array.isArray(d.variants)) d.variants = d.variants.map(function (v) {
      if (!v || v.price_eur == null || v.price_old_eur != null) return v;
      return Object.assign({}, v, { price_old_eur: v.price_eur, price_eur: discEur(v.price_eur, pct) });
    });
    return d;
  }
  function pillHTML(p, cls) {
    if (!hasPrice(p)) return '<span class="pill pill--ask">Ціну уточнюйте</span>';
    // «від» лише коли ціни варіантів різні (08.10: однакова ціна для всіх кольорів — без «від»)
    var nums = (p.variants || []).filter(function (v) { return v && v.price_eur != null; }).map(function (v) { return uah(v.price_eur); });
    var from = nums.length > 1 && new Set(nums).size > 1 ? '<small>від</small>' : '';
    var old = oldOf(p);
    var pill = '<span class="pill' + (old != null ? ' pill--sale' : '') + '">' + from + uah(p.price_eur) + '</span>';
    var till = p.promoUntil ? '<span class="puntil" title="Знижка діє до ' + untilTxt(p.promoUntil, true) + '">до ' + untilTxt(p.promoUntil) + '</span>' : '';
    return old != null ? '<span class="pbox' + (cls ? ' ' + cls : '') + '">' + pill + oldHTML(old, p.price_eur) + till + '</span>' : pill;
  }
  function untilTxt(t, full) { try { return new Date(t).toLocaleString('uk-UA', full ? { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' } : { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit' }); } catch (e) { return ''; } }
  var PLACEHOLDER = 'img/logo.webp?v=3';
  var photoData = {}; // id -> data URL loaded from Firestore photos/{id}
  // gallery: ordered photo keys from Firestore — 'static' = catalog photo (img/p), 'main' = photos/{id}, other = photos/{id}__{key}
  function galleryOf(p) {
    var g = Array.isArray(p.gallery) ? p.gallery : (p.hasPhoto ? ['main'] : (p.photo ? ['static'] : []));
    var out = [];
    g.forEach(function (k) {
      if (typeof k !== 'string' || out.length >= 10) return;
      if (k === 'static') {
        var bp = BASE[p.id] || p, st = bp.photo; if (st) out.push({ src: st });
        // photos_extra: additional static catalog photos (img/p/...) shown after the main one
        (Array.isArray(bp.photos_extra) ? bp.photos_extra : []).forEach(function (x) { if (typeof x === 'string' && /^img\//.test(x) && out.length < 10) out.push({ src: x }); });
      }
      else if (/^[\w-]{1,40}$/.test(k)) out.push({ doc: k === 'main' ? p.id : p.id + '__' + k });
    });
    return out;
  }
  // 400 px копії фото каталогу (img/t/…, _work/make_thumbs.py) для карток і каруселей: srcset, браузер сам бере 800 px, коли треба
  function thumbOf(src) { return /^img\/[pv]\/[^/]+\.webp(\?|$)/.test(src) ? 'img/t/' + src.slice(4) : null; }
  function imgAttrs(p, g, sizes) {
    if (!g) return 'src="' + PLACEHOLDER + '"';
    var th = sizes && g.src && thumbOf(g.src);
    if (th) return 'src="' + esc(th) + '" srcset="' + esc(th) + ' 400w, ' + esc(g.src) + ' 800w" sizes="' + sizes + '"';
    if (g.src) return 'src="' + esc(g.src) + '"';
    return photoData[g.doc] ? 'src="' + photoData[g.doc] + '"' : 'src="' + (p.photo || PLACEHOLDER) + '" data-ph="' + esc(g.doc) + '"';
  }
  function mainImg(p, sizes) { return imgAttrs(p, galleryOf(p)[0], sizes); }
  var SZ_CARD = '(max-width:760px) 48vw, 300px', SZ_SM = '200px';
  function stockHTML(p) {
    var s = p.in_stock || '';
    var cls = /немає/i.test(s) ? ' stock--out' : /наявн/i.test(s) && !/уточн/i.test(s) ? '' : /дороз|замовл/i.test(s) ? ' stock--way' : ' stock--ask';
    var n = cls ? 0 : QTY[p.id]; // 23.10.2026: «Залишилось N шт» — лише якщо в адмінці вказано 1–3 і товар у наявності
    return '<span class="stock' + cls + '">' + esc(s) + '</span>' + (n >= 1 && n <= 3 ? '<span class="stock-low">Залишилось ' + n + ' шт</span>' : '');
  }
  var QTY = {};

  /* ---------- category line icons (24×24, stroke) ---------- */
  var CAT_IC = {
    odyag: '<path d="M9 3.5 12 6l3-2.5"/><path d="M9 3.5 5.5 5 3 11l2.6 1.2L7 9.5V20.5h4l1-6 1 6h4V9.5l1.4 2.7L21 11l-2.5-6L15 3.5"/><path d="M12 6v6.5"/><path d="M7 12.5h10"/>', // 17.10.2026: «Брендований одяг» — робочий комбінезон
    all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    sale: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m15 9-6 6"/><path d="M9 9h.01"/><path d="M15 15h.01"/>',
    'new': '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z"/>',
    excl: '<path d="M6.5 4h11l3.5 5-9 11L3 9z"/><path d="M3 9h18"/><path d="M9.5 4 8 9l4 11 4-11-1.5-5"/>',
    pdr: '<path d="M3 15.5c2-3.2 5-4.8 9-4.8s7 1.6 9 4.8"/><path d="M3 19.5h18"/><path d="M12 10.7V4.5"/><path d="M9.5 4.5h5"/><path d="M9.2 13.4c.8-.4 1.8-.6 2.8-.6s2 .2 2.8.6"/>',
    pnevmo: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    cn: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z"/>',
    budget: '<rect x="3" y="7.5" width="18" height="13" rx="1.8"/><path d="M3 10.5h18"/><path d="M3 7.5 5.2 4.5h13.6L21 7.5"/><circle cx="16.5" cy="14.2" r="1.15"/>', // 17.11.2026: «Додаткове обладнання» — гаманець (без емодзі)
    fav: '<path d="M12 20.3s-7.4-4.5-9.1-9.3C1.7 7.5 4 4.5 7.4 4.5c1.9 0 3.5 1 4.6 2.7 1.1-1.7 2.7-2.7 4.6-2.7 3.4 0 5.7 3 4.5 6.5-1.7 4.8-9.1 9.3-9.1 9.3z"/>',
    guns: '<path d="M4 7h11.5a2.5 2.5 0 0 1 2.5 2.5V11h-4l-1.2 2.2H9.5L8.4 20H5l1.2-7H4z"/><path d="M18 9h2.5M10 4h3.5v3"/>',
    pps: '<path d="M8 8h8l-.9 11.5H8.9z"/><path d="M7 8h10"/><path d="M9.2 4.8h5.6v3.2"/><path d="M12 4.8V3.2"/>', // 03.12.2026: «PPS система» — стакан з кришкою
    equip: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8"/><path d="M3 13.5h18"/><path d="M10.5 12.5v2h3v-2"/>',
    acc: '<circle cx="12" cy="13" r="7.5"/><path d="M12 13l3.2-3.2"/><path d="M8.2 17h7.6"/><path d="M12 5.5V3M10 3h4"/>',
    palinal: '<path d="M12 3.2s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z"/><path d="M9.2 14.6a2.9 2.9 0 0 0 2.8 2.4"/>',
    lak: '<path d="M12 3.2s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z"/><path d="M9.2 14.6a2.9 2.9 0 0 0 2.4 2.6"/>',
    emal2k: '<path d="M5 7.5h14v11a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5z"/><path d="M5 7.5 6.5 4h11L19 7.5"/><path d="M9 12.5h6"/>',
    baza: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.4-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a3.5 3.5 0 0 0 3.5-3.5c0-4.1-3.8-7.4-8.5-7.4z"/><circle cx="7.6" cy="11" r="1"/><circle cx="10.4" cy="7.4" r="1"/><circle cx="15" cy="7.8" r="1"/>',
    grunt: '<path d="M12 3.5 3 8l9 4.5L21 8z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16 9 4.5 9-4.5"/>',
    shpak: '<path d="M4 20l6.2-6.2"/><path d="M9 12.5 15.5 6a2.1 2.1 0 0 1 3 0l-.1-.1a2.1 2.1 0 0 1 0 3L12 15.5z"/><path d="M14 19.5h6.5"/>',
    putty: '<path d="M4 13.5h16l-1.6 6.5H5.6z"/><path d="M9.5 13.5V6a2.5 2.5 0 0 1 5 0v7.5"/><path d="M8 17h8"/>',
    rozch: '<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.2L5.2 18a1.8 1.8 0 0 0 1.6 2.6h10.4a1.8 1.8 0 0 0 1.6-2.6l-5.3-9.3V3.5"/><path d="M7.5 14.5h9"/>',
    savex: '<path d="M9 2.8h6"/><path d="M10 2.8v3.4h4V2.8"/><path d="M8.2 6.2h7.6a1.7 1.7 0 0 1 1.7 1.7v11.6a1.7 1.7 0 0 1-1.7 1.7H8.2a1.7 1.7 0 0 1-1.7-1.7V7.9a1.7 1.7 0 0 1 1.7-1.7z"/><path d="M6.5 11h11M6.5 16.5h11"/>',
    abraz: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="6.8" r=".6"/><circle cx="17.2" cy="12" r=".6"/><circle cx="12" cy="17.2" r=".6"/><circle cx="6.8" cy="12" r=".6"/><circle cx="15.7" cy="8.3" r=".6"/><circle cx="8.3" cy="15.7" r=".6"/><circle cx="8.3" cy="8.3" r=".6"/><circle cx="15.7" cy="15.7" r=".6"/>',
    polish: '<ellipse cx="11" cy="15.5" rx="7.5" ry="3"/><path d="M3.5 15.5v1.5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-1.5"/><path d="M11 12.5V8"/><path d="M8.5 8h5"/><path d="M18.5 3.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>',
    mask: '<circle cx="10" cy="11" r="6.5"/><circle cx="10" cy="11" r="2.5"/><path d="M16.5 11v8.5H21"/><path d="M10 17.5h6.5"/>',
    chem: '<path d="M8.5 3.5h7"/><path d="M9.5 3.5v6.2l-4 7.3a2.3 2.3 0 0 0 2 3.5h9a2.3 2.3 0 0 0 2-3.5l-4-7.3V3.5"/><circle cx="10.5" cy="16" r=".7"/><circle cx="13.8" cy="14" r=".7"/>',
    seal: '<path d="M7 9.5h9.5v10a1.5 1.5 0 0 1-1.5 1.5H8.5A1.5 1.5 0 0 1 7 19.5z"/><path d="M8.5 9.5 10 6h3.5l1.5 3.5"/><path d="M11.75 6V2.8"/><path d="M7 13.5h9.5"/>',
    cloth: '<path d="M4 6.5c2.7-1.6 5.3 1.6 8 0s5.3 1.6 8 0v11c-2.7 1.6-5.3-1.6-8 0s-5.3-1.6-8 0z"/><path d="M4 12c2.7-1.6 5.3 1.6 8 0s5.3 1.6 8 0"/>',
    ppe: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    sandwox: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="1"/>', // 02.12.2026: «Абразиви SANDWOX» — диск
    barpicar: '<path d="M6 8h12v11.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5z"/><path d="M6 8l1.2-3.5h9.6L18 8"/><path d="M9 12.5h6M9 15.5h6"/>', // 30.11.2026: «BarpiCar» — банка
    druk3d: '<path d="M6 9V4.5h12V9"/><rect x="4" y="9" width="16" height="7.5" rx="1.5"/><path d="M7 16.5v3.5h10V16.5"/><path d="M7.5 12.5h3"/><path d="M16.2 3.6l.45 1.1 1.1.45-1.1.45-.45 1.1-.45-1.1-1.1-.45 1.1-.45z"/>', // 24.11.2026: «3D друк» — 3D-принтер
    rozprodazh: '<path d="M4 12.5V5.5A1.5 1.5 0 0 1 5.5 4h7l7.5 7.5-7 7z"/><circle cx="8.6" cy="8.6" r="1.5"/><path d="M14.6 9.4l-4.2 4.2"/><circle cx="10.2" cy="9.8" r=".5"/><circle cx="13.8" cy="13.4" r=".5"/>', // 24.12.2026: «Розпродаж −50%» — цінник зі знаком %
    baraholka: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.6"/>', // 23.12.2026: «Барахолка» — цінник
    partners: '<path d="M3.5 10.2 6 5.2h12l2.5 5"/><path d="M4 10.2V20h16v-9.8"/><path d="M9.5 20v-5.5h5V20"/><path d="M3.5 10.2h17"/><path d="M17.8 3.8l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/>' // 22.11.2026: «Пропозиція від партнерів» — вітрина
  };
  // 23.10.2026: PALINAL — прапор Італії (SVG, без емодзі)
  var IT_FLAG = function (n) { return '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" aria-hidden="true" focusable="false"><defs><clipPath id="itfc"><rect x="2.5" y="5.5" width="19" height="13" rx="2.2"/></clipPath></defs><g clip-path="url(#itfc)"><rect x="2.5" y="5.5" width="6.34" height="13" fill="#009246"/><rect x="8.83" y="5.5" width="6.34" height="13" fill="#fff"/><rect x="15.16" y="5.5" width="6.34" height="13" fill="#CE2B37"/></g><rect x="2.5" y="5.5" width="19" height="13" rx="2.2" fill="none" stroke="rgba(0,0,0,.25)" stroke-width=".6"/></svg>'; };
  /* 03.12.2026 (Alex): порядок товарів у розділі — один для сітки і для фото в плитці (pin, порядок з адмінки, наявність, дорожчі, позначки; «Хіт сезону» першим) */
  function sectionOrder(list, catId, badges) {
    var arr = list.slice(), idx = {};
    arr.forEach(function (p, i) { idx[p.id] = i; });
    var ordA = ORD[catId] || [], ordI = {};
    ordA.forEach(function (id, i) { if (ordI[id] == null) ordI[id] = i; });
    var pin = function (p) { return ordI[p.id] == null && Number(p.pin) > 0 ? Number(p.pin) : 0; }; // 24.12.2026: порядок, збережений в адмінці, головніший за pin
    var oos = function (p) { return /немає/i.test(p.in_stock || '') ? 1 : 0; };
    var pr = function (p) { return hasPrice(p) ? toUah(p.price_eur) : null; };
    arr.sort(function (a, b) {
      var qa = pin(a), qb = pin(b);
      if (qa || qb) { if (!qa) return 1; if (!qb) return -1; if (qa !== qb) return qa - qb; }
      var oa = ordI[a.id], ob = ordI[b.id];
      if (oa != null || ob != null) { if (oa == null) return 1; if (ob == null) return -1; return oa - ob; }
      if (oos(a) !== oos(b)) return oos(a) - oos(b);
      var x = pr(a), y = pr(b);
      if (x == null && y == null) return idx[a.id] - idx[b.id];
      if (x == null) return 1;
      if (y == null) return -1;
      return (y - x) || idx[a.id] - idx[b.id];
    });
    if (badges) {
      var pos = {}; arr.forEach(function (p, i) { pos[p.id] = i; });
      var bdg = function (p) { var t = promoTags(p); return !t.length ? 2 : t.indexOf('Хіт сезону') >= 0 ? 0 : 1; };
      arr.sort(function (a, b) { return bdg(a) - bdg(b) || pos[a.id] - pos[b.id]; });
    }
    return arr;
  }
  function firstInSection(catId) {
    var list;
    if (!catId || catId === 'all') return null;
    if (catId === 'sale') list = PRODUCTS.filter(isSale);
    else if (catId === 'new') list = PRODUCTS.filter(isNew);
    else if (catId === 'excl') list = PRODUCTS.filter(isExcl);
    else if (catId === 'fav') list = favList().map(function (id) { return byId[id]; }).filter(Boolean);
    else list = PRODUCTS.filter(function (p) { return inCatX(p, catId); });
    return sectionOrder(list, catId, true)[0] || null;
  }
  function catMark(id, sz) {
    var p = firstInSection(id), src = p && p.photo;
    if (!src || src === PLACEHOLDER || p.photo_is_placeholder) return catIc(id, sz);
    var th = thumbOf(src), img = th || src;
    return '<span class="cic cic--ph"><img src="' + esc(img) + '" alt="" width="68" height="68" loading="lazy" decoding="async"></span>';
  }
    function catIc(id, sz) { return '<span class="cic' + (id === 'palinal' ? ' cic--it' : '') + '">' + (id === 'palinal' ? IT_FLAG(sz || 20) : svgI(CAT_IC[id] || CAT_IC.all, sz || 20)) + '</span>'; }
  var CAT_LABEL = { sale: 'Акції', 'new': 'Новинки', excl: 'Ексклюзив', fav: 'Вибране' };
  function catLabel(id) { return CAT_LABEL[id] || (id === 'all' ? '' : catById[id] ? catById[id].name : id); }
  function countWord(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'товар' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'товари' : 'товарів'); }
  /* головна: блок «Категорії» — плитки з іконкою, назвою і кількістю (на мобільному — сітка #chips) */
  function isCatPreview() {
    try { return /(?:^|[?&])preview=(?:1|cats)(?:&|$)/.test(location.search || ''); } catch (e) { return false; }
  }
  function isAdmDevice() { try { return localStorage.getItem('alexbes_adm') === '1'; } catch (e) { return false; } }
  function catTileVisible(c) {
    if (!c) return false;
    if (c.count > 0) return true;
    if (c.id === 'baraholka') return true; // 23.12.2026 (Alex): новий розділ «Барахолка» видно, навіть поки порожній
    if (c.id === SALE_CAT) return isAdmDevice(); // 24.12.2026: порожній «Розпродаж −50%» бачить лише адмін (на пристрої, де він входив в адмінку)
    return c.id === 'partners' && isCatPreview(); // 22.11: порожній розділ партнерів — лише в ?preview=1
  }
  function renderHomeCats() {
    var el = $('#cattiles'); if (!el) return;
    el.querySelector('.ctiles').innerHTML = CATS.filter(catTileVisible).map(function (c) {
      return '<li><a class="ctile' + (c.count ? '' : ' is-empty') + (c.id === 'partners' ? ' ctile--hi' : '') + '" href="#/c/' + c.id + '" data-cat-tile="' + c.id + '" data-cat="' + c.id + '">' + catMark(c.id, 30) +
        '<span class="ctile__t"><b>' + esc(c.name) + '</b>' + (c.count ? '' : '<small>Незабаром</small>') + '</span>' +
        '<span class="ctile__n" aria-label="' + esc(c.count ? countWord(c.count) : 'Незабаром') + '">' + (c.count || '0') + '</span>' +
        '<span class="ctile__go" aria-hidden="true">' + svgI('<path d="M9 6l6 6-6 6"/>', 16) + '</span></a></li>';
    }).join('');
  }
  /* 16.11.2026: головна — блок «Гарячі пропозиції» одразу після розділів (#cattiles / #chips).
     Джерело: позначка «Гаряча пропозиція» у каталозі або поле promo з Firestore (applyRemote підміняє promo;
     порожнє remote promo знімає позначку навіть зі статичного каталогу). Ховаємо, якщо не головна або немає товарів. */
  /* 18.11.2026: головна — «Вибір дня». 23.12.2026: повернуто (Alex: «Під сантою зроби товар дня як було раніше») —
     місце: під новорічним банером «З Новим роком!», над плитками розділів (порядок виставляє js/ny.js).
     id товару — products/_potd.description ({id}); приходить у складі зведеного products/_catalog (без додаткових читань).
     Немає запису, товар приховано / не знайдено / «Немає в наявності» — блок сховано, порожнього місця немає.
     Ціна, знижка, наявність, «В кошик», «Вибране» й відкриття товару — як у карток каталогу (ті самі pillHTML/stockHTML і data-*). */
  function potdProduct() {
    if (!POTD) return null;
    var p = byId[POTD];
    if (!p || p.hidden) return null;
    if (/немає/i.test(p.in_stock || '')) return null;
    return p;
  }
  var potdKey = null;
  function potdDesc(p) {
    var d = String(p.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    // службові заглушки опису («… як на фото в пості.») не показуємо — краще без опису, ніж вигаданий текст
    if (/як на фото в пост[іi]\s*[.!]?$/i.test(d) || /^(опис|description)\s*[:—-]?\s*$/i.test(d)) return '';
    return d;
  }
  /* 23.12.2026 (Alex: «Товар зправа-опис зліва»): ліворуч надпис «Вибір дня», назва, опис (2–3 рядки), ціна, наявність, «В кошик»;
     праворуч фото. Ті самі атрибути, що в карток каталогу: data-open (відкрити товар), data-add (в кошик), data-fav (вибране). */
  function potdHTML(p) {
    var href = seoHref(p), d = potdDesc(p);
    return '<div class="potd__txt">' +
        '<h2 class="potd__ttl" id="potd-ttl"><img src="img/vybir-dnya.webp?v=1" alt="Вибір дня" width="880" height="458" decoding="async"></h2>' +
        (href ? '<a class="potd__name" href="' + href + '" data-open="' + p.id + '">' + esc(p.name) + '</a>' : '<button class="potd__name" type="button" data-open="' + p.id + '">' + esc(p.name) + '</button>') +
        (d ? '<p class="potd__desc">' + esc(d) + '</p>' : '') +
        '<div class="potd__meta">' + pillHTML(p) + stockHTML(p) +
          (!hasPrice(p) && p.price_uah_original ? '<span class="uah">у пості: ' + esc(p.price_uah_original) + '</span>' : '') + '</div>' +
        '<button class="btn btn--y potd__cart" type="button" data-add="' + p.id + '"><svg class="ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>В кошик</button>' +
      '</div>' +
      '<div class="potd__media"><button class="potd__img" type="button" data-open="' + p.id + '" aria-label="' + esc(p.name) + '"><img ' + mainImg(p) + ' alt="' + esc(p.name) + '" loading="eager" decoding="async" width="400" height="400"></button>' +
        favBtnHTML(p, 'favb--potd') + '</div>';
  }
  /* 23.12.2026 (Alex: «меншу іконку», дорожчий дизайн): фото на плитці показуємо більшим — збільшуємо лише за рахунок білих полів самого знімка
     (товар цілком, ~84% плитки по більшій стороні). Якщо фон знімка не білий або щось заважає — лишаємо як є (contain). */
  function potdFitPhoto(box) {
    var img = box.querySelector('.potd__img img'); if (!img) return;
    var run = function () {
      try {
        if (!img.naturalWidth || !img.naturalHeight) return;
        var W = 160, H = Math.max(1, Math.round(160 * img.naturalHeight / img.naturalWidth));
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
        var d = x.getImageData(0, 0, W, H).data;
        var corners = [0, W - 1, (H - 1) * W, H * W - 1], white = true;
        corners.forEach(function (k) { if (d[k * 4] < 236 || d[k * 4 + 1] < 236 || d[k * 4 + 2] < 236) white = false; });
        if (!white) return;
        var minX = W, minY = H, maxX = -1, maxY = -1;
        for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
          var k = (yy * W + xx) * 4;
          if (d[k] < 238 || d[k + 1] < 238 || d[k + 2] < 238) { if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy; }
        }
        if (maxX < 0) return;
        var bw = (maxX - minX + 1) / W, bh = (maxY - minY + 1) / H;
        var ew = bw, eh = bh;
        if (W >= H) eh = bh * (H / W); else ew = bw * (W / H); // частка квадратної плитки, яку займає товар (contain)
        var s = Math.min(0.84 / ew, 0.84 / eh);
        s = Math.max(1, Math.min(s, 2.6));
        var cx = (minX + maxX + 1) / 2 / W - 0.5, cy = (minY + maxY + 1) / 2 / H - 0.5;
        img.style.transform = 'translate(' + (-cx * s * 100).toFixed(2) + '%,' + (-cy * s * 100).toFixed(2) + '%) scale(' + s.toFixed(3) + ')';
        img.setAttribute('data-fit', s.toFixed(3));
      } catch (e) {}
    };
    if (img.complete && img.naturalWidth) run();
    else img.addEventListener('load', run, { once: true });
    if (img.hasAttribute('data-ph')) {
      var mo = new MutationObserver(function () { if (!img.hasAttribute('data-ph')) { mo.disconnect(); if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true }); } });
      mo.observe(img, { attributes: true, attributeFilter: ['src', 'data-ph'] });
    }
  }
  function renderPotd() {
    var sec = $('#potd'), box = $('#potd-in'); if (!sec || !box) return;
    var idle = state.cat === 'all' && !state.q;
    var p = potdProduct();
    if (!idle || !p) { sec.hidden = true; box.innerHTML = ''; potdKey = null; return; }
    sec.hidden = false;
    var html = potdHTML(p);
    if (potdKey !== html || !box.firstElementChild) { box.innerHTML = html; potdKey = html; fillPhotos(); potdFitPhoto(box); }
    placePotd();
    // js/ny.js переставляє блоки головної на hashchange/пошук через setTimeout(0) — після нього ставимо блок ще раз
    clearTimeout(potdPlaceT); potdPlaceT = setTimeout(placePotd, 60);
  }
  /* 23.12.2026: «Вибір дня» завжди стоїть одразу над плитками розділів (#cattiles / #chips):
     під новорічним банером, а якщо його вимкнено чи прибрано в січні (разом із js/ny.js) — під «Отримати консультацію». */
  var potdPlaceT = 0;
  function placePotd() {
    var sec = $('#potd'), tiles = $('#cattiles') || $('#chips');
    if (!sec || !tiles || !(state.cat === 'all' && !state.q)) return;
    if (tiles.parentNode === sec.parentNode && sec.nextElementSibling !== tiles) tiles.parentNode.insertBefore(sec, tiles);
  }
  /* 07.12.2026: головна — «Часто замовляють» замість «Вибір дня» (24.12.2026: «Популярні товари»).
     Список id — топ за частотою реальних замовлень (Firestore orders, 09.10–07.12.2026).
     Картки, ціни й наявність — з поточного каталогу (byId після applyRemote); сховані/відсутні пропускаємо. */
  var HITS = [
    'pal-223-ultra', 'pal-923-as90', 'pal-873-filler-51', 'savex-gun-cleaner-1l',
    '3m-tack-pad-07910', 'pal-873-gt-wet', 'barpicar-masking-film',
    'barpicar-pps-system', 'meiji-finer-core', 'mercator-gogrip'
  ];
  /* 24.12.2026 (Alex): картки — за кількістю переглядів за минулу добу. Раз на добу о 00:10 сервер пише
     public/hits = {day, ids, updatedAt} (лише id, без цифр). Сайт читає його через REST: 1 читання на відвідувача,
     відповідь у localStorage до HITS_TTL. Порядок = порядок ids. Якщо документа немає, помилка або він старший
     за 3 доби — попередній список HITS. Приховані, «Немає в наявності» й невідомі id пропускаємо. */
  var HITS_KEY = 'alexbes_hits', HITS_TTL = 3 * 3600e3, HITS_MAX_AGE = 3 * 86400e3;
  var HITS_URL = 'https://firestore.googleapis.com/v1/projects/alexbes-shop/databases/(default)/documents/public/hits';
  var hitsIds = null, hitsFetchStarted = false, hitsCacheUsed = false;
  function hitsOk(p) { return !!p && !p.hidden && !/немає/i.test(p.in_stock || ''); }
  function hitsParseDoc(j) {
    try {
      var f = j && j.fields; if (!f) return null;
      var day = f.day && f.day.stringValue, up = f.updatedAt && Number(f.updatedAt.integerValue);
      var vals = f.ids && f.ids.arrayValue && f.ids.arrayValue.values;
      if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !(up > 0) || !Array.isArray(vals)) return null;
      var ids = vals.map(function (v) { return v && v.stringValue; }).filter(function (x) { return typeof x === 'string' && /^[\w-]{1,80}$/.test(x); });
      return ids.length ? { day: day, ids: ids.slice(0, 30), updatedAt: up } : null;
    } catch (e) { return null; }
  }
  function hitsFresh(doc) { return !!doc && Date.now() - doc.updatedAt < HITS_MAX_AGE && doc.updatedAt - Date.now() < 86400e3; }
  function hitsCacheRead() { try { var c = JSON.parse(localStorage.getItem(HITS_KEY) || 'null'); return c && typeof c === 'object' ? c : null; } catch (e) { return null; } }
  function hitsUseDoc(doc) { hitsIds = hitsFresh(doc) ? doc.ids : null; }
  function hitsList() {
    var src = hitsIds && hitsIds.length ? hitsIds : null;
    var list = src ? src.map(function (id) { return byId[aliasId(id)]; }).filter(hitsOk) : [];
    if (src && list.length < 3) list = []; // після фільтра майже порожньо — запасний список
    if (!list.length) list = HITS.map(function (id) { return byId[id]; }).filter(hitsOk);
    var seen = {};
    return list.filter(function (p) { if (seen[p.id]) return false; seen[p.id] = 1; return true; });
  }
  function hitsApply() {
    var sec = $('#hits'), ul = $('#hits-track'); if (!sec || !ul) return;
    var before = [];
    Array.prototype.forEach.call(ul.children, function (li) { var n = li.querySelector('[data-open]'); if (n) before.push(n.getAttribute('data-open')); });
    var after = hitsList().map(function (p) { return p.id; }).join(',');
    if (before.join(',') !== after || sec.hidden) renderHits();
  }
  function hitsLoad() {
    if (!hitsCacheUsed) { // кеш читаємо синхронно до першого показу — без стрибка розмітки
      hitsCacheUsed = true;
      var c0 = hitsCacheRead();
      if (c0 && c0.doc) hitsUseDoc(c0.doc);
    }
    if (hitsFetchStarted) return;
    hitsFetchStarted = true;
    var c = hitsCacheRead();
    if (c && c.t && Date.now() - c.t < HITS_TTL && Date.now() >= c.t) return; // кеш свіжий — без читання
    if (!window.fetch) return;
    var run = function () {
      fetch(HITS_URL, { cache: 'no-store' }).then(function (r) {
        if (r.status === 404) return { missing: true };
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        var missing = !!(j && j.missing);
        var doc = missing ? null : hitsParseDoc(j);
        if (!doc && !missing) return; // некоректний документ — лишаємо як є
        try { localStorage.setItem(HITS_KEY, JSON.stringify({ t: Date.now(), doc: doc })); } catch (e) {}
        hitsUseDoc(doc);
        hitsApply();
      }).catch(function () { /* помилка/403 — лишаємо кеш або запасний HITS */ });
    };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2500 }); else setTimeout(run, 300);
  }
  function hitsCardW(track) {
    var c = track.querySelector('.card');
    if (!c) return 240;
    var st = getComputedStyle(track);
    return c.getBoundingClientRect().width + (parseFloat(st.columnGap || st.gap) || 12);
  }
  function hitsSync(sec) {
    var track = sec.querySelector('.hits__track');
    if (!track) return;
    var max = track.scrollWidth - track.clientWidth - 2;
    var prev = sec.querySelector('.hits__btn--prev');
    var next = sec.querySelector('.hits__btn--next');
    if (prev) { prev.disabled = track.scrollLeft <= 2; prev.hidden = prev.disabled; }
    if (next) { next.disabled = track.scrollLeft >= max; next.hidden = next.disabled; }
  }
  var hitsBound = false;
  function bindHits(sec) {
    if (!hitsBound) {
      hitsBound = true;
      sec.addEventListener('click', function (e) {
        var btn = e.target.closest('.hits__btn');
        if (!btn || btn.disabled) return;
        var track = sec.querySelector('.hits__track');
        if (!track) return;
        var dir = btn.classList.contains('hits__btn--prev') ? -1 : 1;
        track.scrollBy({ left: dir * hitsCardW(track), behavior: 'smooth' });
      });
      var track = sec.querySelector('.hits__track');
      if (track) track.addEventListener('scroll', function () { hitsSync(sec); }, { passive: true });
      window.addEventListener('resize', function () { if (!sec.hidden) hitsSync(sec); });
    }
    hitsSync(sec);
  }
  function renderHits() {
    var sec = $('#hits'), ul = $('#hits-track'); if (!sec || !ul) return;
    var idle = state.cat === 'all' && !state.q;
    hitsLoad();
    var list = hitsList();
    if (!idle || !list.length) { sec.hidden = true; ul.innerHTML = ''; return; }
    sec.hidden = false;
    ul.innerHTML = list.map(function (p, i) { return cardHTML(p, i); }).join('');
    imgWatch(sec);
    fillPhotos();
    bindHits(sec);
  }
  function renderHotOffers() {
    var sec = $('#hotoffers'), ul = $('#hotoffers-list'); if (!sec || !ul) return;
    var idle = state.cat === 'all' && !state.q;
    var list = PRODUCTS.filter(isHot);
    if (!idle || !list.length) { sec.hidden = true; ul.innerHTML = ''; return; }
    sec.hidden = false;
    ul.innerHTML = list.map(function (p, i) { return cardHTML(p, i); }).join('');
    imgWatch(sec);
    fillPhotos();
  }
  /* підрозділи (#subbar) і фільтр бренду фарбопультів / партнерів (#brandbar) */
  function renderBrandBar() {
    var sb = $('#subbar'), el = $('#brandbar');
    var sc = SUBCATS[state.cat];
    if (sb) {
      if (!sc || state.q) sb.hidden = true;
      else {
        var inCat = PRODUCTS.filter(function (p) { return inCatX(p, state.cat) && (!catKeepsBrand() || !state.brand || brandOf(p) === state.brand); });
        var subs = [{ k: '', t: 'Усі', n: inCat.length }].concat(sc.items.map(function (s) { return { k: s.k, t: s.t, n: inCat.filter(s.f).length }; }).filter(function (s) { return s.n > 0 || s.k === state.sub; }));
        sb.innerHTML = '<span class="bbar__l">' + esc(sc.label) + '</span>' + subs.map(function (s) {
          return '<a class="bbar__b' + (state.sub === s.k ? ' on' : '') + '" href="' + catHash(state.cat, s.k, catKeepsBrand() ? state.brand : '') + '"' + (state.sub === s.k ? ' aria-current="true"' : '') + '>' + esc(s.t) + '<small>' + s.n + '</small></a>';
        }).join('');
        var useGrid = subs.length > 3 || (state.cat === 'partners' && subs.length > 1);
        sb.classList.toggle('bbar--grid', useGrid); sb.hidden = false; if (!useGrid) barToOn(sb);
      }
    }
    if (!el) return;
    if (!catKeepsBrand() || state.q) { el.hidden = true; el.classList.remove('bbar--sel'); return; }
    var si = subItem(state.cat, state.sub);
    var all = PRODUCTS.filter(function (p) { return inCatX(p, state.cat) && (!si || si.f(p)); });
    var brands = state.cat === 'partners' ? PT_BRANDS : state.cat === 'abraz' ? [{ k: 'sandwox', t: 'SANDWOX' }] : GUN_BRANDS.filter(function (b) { return b.k === 'other' || GUN_MAIN_BRANDS.indexOf(b.k) >= 0; });
    var of = brandOf;
    var allLbl = state.cat === 'partners' ? 'Усі бренди' : 'Усі';
    var named = brands.filter(function (b) { return b.k !== 'other'; }).map(function (b) {
      return { k: b.k, t: b.t, n: all.filter(function (p) { return of(p) === b.k; }).length };
    }).filter(function (b) { return b.n > 0 || b.k === state.brand; });
    if (state.cat === 'partners') named.sort(function (a, b) { return b.n - a.n || a.t.localeCompare(b.t, 'uk'); });
    var otherN = all.filter(function (p) { return of(p) === 'other'; }).length;
    var items = [{ k: '', t: allLbl, n: all.length }].concat(named);
    if (state.cat !== 'abraz' && (otherN > 0 || state.brand === 'other')) items.push({ k: 'other', t: state.cat === 'guns' ? 'Інші виробники' : 'Інші', n: otherN });
    var useSel = state.cat === 'partners' && (named.length + ((otherN > 0 || state.brand === 'other') ? 1 : 0) > 14);
    el.classList.toggle('bbar--sel', useSel);
    el.classList.toggle('bbar--grid', !useSel);
    if (useSel) {
      el.innerHTML = '<span class="bbar__l" id="brandbar-l">Бренд</span><label class="bbar__selwrap"><select class="bbar__sel" aria-labelledby="brandbar-l">' + items.map(function (b) {
        return '<option value="' + esc(b.k) + '"' + (state.brand === b.k ? ' selected' : '') + '>' + esc(b.t) + ' (' + b.n + ')</option>';
      }).join('') + '</select></label>';
      var sel = el.querySelector('.bbar__sel');
      if (sel) sel.addEventListener('change', function () {
        var next = catHash('partners', state.sub, sel.value);
        if (location.hash !== next) location.hash = next;
      });
    } else {
      el.innerHTML = '<span class="bbar__l">Бренд</span>' + items.map(function (b) {
        return '<a class="bbar__b' + (state.brand === b.k ? ' on' : '') + '" href="' + catHash(state.cat, state.sub, b.k) + '"' + (state.brand === b.k ? ' aria-current="true"' : '') + '>' + esc(b.t) + '<small>' + b.n + '</small></a>';
      }).join('');
      barToOn(el);
    }
    el.hidden = false;
  }
  function barToOn(bar) { var on = bar.querySelector('.on'); if (on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - 16); } // мобільний: обраний чип — у полі зору

  /* ---------- catalog render ---------- */
  function renderCats() {
    var total = PRODUCTS.length;
    var items = [{ id: 'sale', name: 'Акції', count: PRODUCTS.filter(isSale).length }, { id: 'new', name: 'Новинки', count: PRODUCTS.filter(isNew).length }];
    // 08.10.2026 (Alex): замість розділу «Ексклюзив» — «Додаткове обладнання» на тому ж місці (позначки «Ексклюзив» на картках лишаються)
    // 23.10.2026 (Alex): порядок розділів — як у data/products.js; 22.11: «Пропозиція від партнерів» перша (поки порожня — лише в ?preview=1), далі Palinal, «Брендований одяг» останній серед постійних
    var cn = CATS.filter(function (c) { return c.id === 'cn' && c.count > 0; })[0];
    if (cn) items.push(cn);
    var nf = favList().length; // «Вибране (N)» — лише коли N > 0 (або коли його зараз відкрито)
    if (nf || state.cat === 'fav') items.push({ id: 'fav', name: 'Вибране', count: nf });
    items = items.concat(CATS.filter(function (c) { return c.id !== 'cn' && catTileVisible(c); })); // порожні розділи не показуємо (партнери — лише в ?preview=1)
    var nm = function (c, short) { return esc(short && c.id === 'all' ? 'Усі товари' : c.name); };
    $('#catlist').innerHTML = items.map(function (c) {
      return '<li><a href="' + (c.id === 'all' ? '#/' : '#/c/' + c.id) + '" data-cat="' + c.id + '">' + catIc(c.id, 18) + '<span class="side__nm">' + nm(c) + '</span><span class="n">' + c.count + '</span></a></li>';
    }).join('');
    // 04.10: у мобільній сітці категорій без «Акцій» і «Новинок» (акції — вкладка нижнього меню й банер; у бічному меню на ПК лишаються)
    $('#chips').innerHTML = items.filter(function (c) { return c.id !== 'sale' && c.id !== 'new'; }).map(function (c) {
      return '<a class="chip' + (c.count ? '' : ' is-empty') + (c.id === 'partners' ? ' chip--hi' : '') + '" role="tab" href="' + (c.id === 'all' ? '#/' : '#/c/' + c.id) + '" data-cat="' + c.id + '">' + catMark(c.id, 28) + '<span class="chip__nm">' + nm(c, true) + '</span><small aria-label="' + esc(c.count ? countWord(c.count) : 'Незабаром') + '">' + (c.count || '0') + '</small></a>';
    }).join('');
    renderHomeCats();
  }
  function norm(s) { return String(s).toLowerCase().replace(/[’'`ʼ]/g, '').replace(/ґ/g, 'г'); }
  var index = {};
  function indexProduct(p) {
    var t = norm([p.name, p.code || '', p.brand || '', p.category_name, p.description].join(' '));
    index[p.id] = t + ' ' + t.replace(/[.\-\/]/g, '');
  }
  PRODUCTS.forEach(indexProduct);
  function filtered() {
    var toks = norm(state.q).split(/\s+/).filter(Boolean);
    var list = PRODUCTS.filter(function (p) {
      if (state.cat === 'sale') { if (!isSale(p)) return false; }
      else if (state.cat === 'new') { if (!isNew(p)) return false; }
      else if (state.cat === 'excl') { if (!isExcl(p)) return false; }
      else if (state.cat === 'fav') { if (!isFav(p.id)) return false; }
      else if (state.cat !== 'all' && !inCatX(p, state.cat)) return false;
      if (catKeepsBrand() && state.brand && !state.q && brandOf(p) !== state.brand) return false;
      if (state.sub && !state.q) { var si = subItem(state.cat, state.sub); if (si && !si.f(p)) return false; }
      return toks.every(function (t) { return index[p.id].indexOf(t) >= 0; });
    });
    list = uxHook('filter', list) || list; // 09.10.2026: фільтри (js/ux.js)
    var order = {}; CATS.forEach(function (c, i) { order[c.id] = i; });
    var oos = function (p) { return /немає/i.test(p.in_stock || '') ? 1 : 0; };
    var pr = function (p) { return hasPrice(p) ? toUah(p.price_eur) : null; };
    if (state.sort === 'pa' || state.sort === 'pd') {
      var dir = state.sort === 'pa' ? 1 : -1;
      list.sort(function (a, b) { if (oos(a) !== oos(b)) return oos(a) - oos(b); var x = pr(a), y = pr(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x - y) * dir; });
    } else if (state.sort === 'na') {
      list.sort(function (a, b) { return oos(a) - oos(b) || a.name.localeCompare(b.name, 'uk'); });
    } else if (state.cat !== 'all') { // 04.10: у всіх розділах — від найдорожчого до найдешевшого (раніше лише фарбопульти)
      list = sectionOrder(list, state.cat, !state.q); // 03.12.2026: спільний порядок із фото в плитці розділу (pin, порядок адмінки, наявність, ціна, позначки)
    } else {
      list.forEach(function (p, i) { p._i = i; });
      list.sort(function (a, b) { return oos(a) - oos(b) || order[a.category] - order[b.category] || a._i - b._i; });
    }
    return list;
  }
  var PROMO = { 'meiji-finer-core-liberty-walk': 'Новинка · Ексклюзив', 'meiji-finer-core-black': 'Ексклюзив', 'sata-jet-x-pro': 'Акція', 'antistatic-easy-paint': 'ХІТ', 'pal-923-as90': 'ХІТ' }; // 22.11: знято «Новинка» з фарбопультів, перенесених у «Фарбопульти/пістолети» // lakmerge-20261009: ХІТ з картки 5 л
  function promoOf(p) { return p.promo != null ? p.promo : PROMO[p.id]; }
  // позначка може бути: 'Акція' / 'ХІТ' / 'Новинка' / 'Ексклюзив' / свій текст, комбінації через ' · ' ('Новинка · Ексклюзив')
  // або короткі коди з адмінки через '+' ('new+excl', 'sale+excl', 'hit+excl', 'excl') — ліміт поля promo у Firestore 20 символів
  var PROMO_CODE = { new: 'Новинка', 'новинка': 'Новинка', sale: 'Акція', 'акція': 'Акція', hit: 'ХІТ', 'хіт': 'ХІТ', excl: 'Ексклюзив', 'ексклюзив': 'Ексклюзив', ssn: 'Хіт сезону', 'хіт сезону': 'Хіт сезону', hot: 'Гаряча пропозиція', 'гаряча': 'Гаряча пропозиція', 'гаряча пропозиція': 'Гаряча пропозиція' };
  function promoTags(p) {
    var t = promoOf(p); if (!t && !p.sale_badge) return [];
    var out = [], ex = false, ss = false;
    String(t || '').split(/\s*(?:·|\+)\s*/).forEach(function (x) {
      if (!x) return; var k = PROMO_CODE[x.toLowerCase()] || x;
      if (k === 'Ексклюзив') ex = true; else if (k === 'Хіт сезону') ss = true; else if (out.indexOf(k) < 0) out.push(k);
    });
    if (ss) out.unshift('Хіт сезону'); // «Хіт сезону» (адмінка, код ssn) — першою
    if (ex) out.push('Ексклюзив'); // «Ексклюзив» завжди другою позначкою (під основною)
    if (p.sale_badge) { out = out.filter(function (x) { return x !== 'Акція' && x !== 'Розпродаж'; }); out.unshift('Розпродаж'); } // 19.10: «РОЗПРОДАЖ» — червоний неон, завжди першою
    return out;
  }
  function promoText(p) { return promoTags(p).join(' · '); }
  function hasTag(p, re) { return promoTags(p).some(function (x) { return re.test(x); }); }
  function isSale(p) { return !!p.sale_badge || hasTag(p, /акці|гаряч/i) || hasDisc(p); } // «Акції»: «Акція», «Гаряча пропозиція» або знижка зі старою ціною
  function isHot(p) { return hasTag(p, /гаряч/i); } // статичне promo або правка з адмінки (поле promo у Firestore)
  function isNew(p) { return hasTag(p, /новинк/i); }
  function isExcl(p) { return hasTag(p, /ексклюзив/i); } // окремий розділ «Ексклюзив» (незалежно від «Новинки»)
  // діамант для позначки «Ексклюзив»: SVG-грані холодного кольору; обертання/світіння — у CSS (.promo__gem)
  var GEM = '<span class="promo__gem" aria-hidden="true"><span class="promo__gem-glow"></span><span class="promo__gem-in"><svg viewBox="0 0 24 20" width="24" height="20" focusable="false">' +
    '<path d="M6 1h12l-3 6H9z" fill="#f2feff"/><path d="M6 1 0 7h9z" fill="#c4f4ff"/><path d="M18 1l6 6h-9z" fill="#9fe9ff"/>' +
    '<path d="M0 7h9l3 12z" fill="#6fd8f7"/><path d="M9 7h6l-3 12z" fill="#dffaff"/><path d="M15 7h9L12 19z" fill="#43bfe8"/>' +
    '<path d="M6 1h12l6 6-12 12L0 7z" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width=".7" stroke-linejoin="round"/></svg></span></span>';
  function promoHTML(p) {
    var tg = promoTags(p); if (!tg.length) return '';
    return tg.map(function (x, i) { // кілька позначок: 'Новинка · Ексклюзив' — друга під першою
      var n2 = i ? ' promo--n' + (i + 1) : '';
      if (x === 'ХІТ') return '<span class="promo promo--hit' + n2 + '"><svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11.53 2.3a.53.53 0 0 1 .95 0l2.31 4.68a2.12 2.12 0 0 0 1.6 1.16l5.16.76a.53.53 0 0 1 .3.9l-3.74 3.64a2.12 2.12 0 0 0-.61 1.88l.88 5.14a.53.53 0 0 1-.77.56l-4.62-2.43a2.12 2.12 0 0 0-1.97 0L6.4 21.01a.53.53 0 0 1-.77-.56l.88-5.14a2.12 2.12 0 0 0-.61-1.88L2.16 9.8a.53.53 0 0 1 .3-.91l5.16-.75a2.12 2.12 0 0 0 1.6-1.16z"/></svg> ' + x + '</span>';
      if (x === 'Хіт сезону') return '<span class="promo promo--ssn' + n2 + '"><svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg> Хіт сезону</span>';
      if (x === 'Розпродаж') return '<span class="promo promo--sale' + n2 + '">Розпродаж</span>';
      if (/новинк/i.test(x)) return '<span class="promo promo--new' + n2 + '">' + esc(x) + '</span>';
      if (/ексклюзив/i.test(x)) return '<span class="promo promo--excl' + n2 + '" aria-label="Ексклюзив"><span class="promo__xt">Ексклюзив</span>' + GEM + '</span>'; // золотий неон + діамант, що крутиться
      if (/гаряч/i.test(x)) return '<span class="promo promo--hot' + n2 + '"><svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg> Гаряча пропозиція</span>';
      return '<span class="promo' + n2 + '"><svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg> ' + esc(x) + '</span>';
    }).join('');
  }
  // 24.10: PALINAL лаки/ґрунти — замість текстового опису фото технічного опису (TDS) українською; текст лишається для пошуку/скрінрідерів
  var TDS_IMG = {"pal-223-flash-new": "pal-223-flash-new", "pal-223-shine": "pal-223-shine", "pal-223-speed": "pal-223-speed", "pal-223-ultra": "pal-223-ultra", "pal-223-us90": "pal-223-us90", "pal-844-1k": "pal-844-1k", "pal-844-upp": "pal-844-upp", "pal-868-wash": "pal-868-wash", "pal-873-fast": "pal-873-fast", "pal-873-ff90": "pal-873-ff90", "pal-873-filler-51": "pal-873-filler-51", "pal-873-gt-wet": "pal-873-gt-wet", "pal-881-epoxy": "pal-881-epoxy", "pal-923-as90": "pal-923-as90", "pal-923-hs90": "pal-923-hs90", "pal-923-mat5": "pal-923-mat5", "pal-923-smart": "pal-923-smart", "pal-hydropal-filler": "pal-hydropal-filler", "pal-223-flash-5l": "pal-223-flash-new", "pal-223-shine-5l": "pal-223-shine", "pal-923-as90-5l": "pal-923-as90", "pal-923-smart-5l": "pal-923-smart", "pal-862-7777": "pal-862-7777", "pal-861-p028": "pal-861-p028", "pal-861-p001": "pal-861-p001", "pal-861-p044": "pal-861-p044", "pal-861-p088": "pal-861-p088", "pal-075-0020": "pal-075-0020", "pal-075-0030": "pal-075-0030", "pal-075-0015": "pal-075-0015", "pal-077": "pal-077", "pal-075-t926": "pal-075-t926", "pal-958-1000m": "pal-958-1000m", "pal-100d1998": "pal-100d1998", "pal-950": "pal-950", "pal-981-1000m": "pal-981-1000m", "pal-957": "pal-957", "pal-900-3570-special-red": "pal-900-3570-special-red", "pal-900-fix1": "pal-900-fix1", "pal-955-blend": "pal-955-blend", "pal-074-ds": "pal-074-ds", "pal-075-0040": "pal-075-0040", "pal-base-bmw-475-blacksapphire-met": "pal-base-bmw-475-blacksapphire-met", "pal-base-bmw-317-3739-orient-blau-met": "pal-base-bmw-317-3739-orient-blau-met", "pal-base-ford-j7-magnetic-grey-met": "pal-base-ford-j7-magnetic-grey-met", "pal-base-nissan-g41": "pal-base-nissan-g41", "pal-base-mercedes-735": "pal-base-mercedes-735", "pal-base-mercedes-154-carbonschwarz-met": "pal-base-mercedes-154-carbonschwarz-met", "pal-base-vw-a3w-red-spice-met": "pal-base-vw-a3w-red-spice-met", "pal-base-vw-a7w-reflexsilber-met": "pal-base-vw-a7w-reflexsilber-met", "pal-base-niss-k23-d-yellowwish-silver-met": "pal-base-niss-k23-d-yellowwish-silver-met", "pal-base-renault-rpl": "pal-base-renault-rpl", "pal-base-vw-d7x-platinum-grey-met": "pal-base-vw-d7x-platinum-grey-met", "pal-base-ren-kng-gris-cassiopee-met": "pal-base-ren-kng-gris-cassiopee-met", "pal-base-merc-723-cubamitsilber-met": "pal-base-merc-723-cubamitsilber-met", "pal-base-mercedes-197-obsidianshwarz-met": "pal-base-mercedes-197-obsidianshwarz-met", "pal-base-vw-d7u-offroad-grey-met": "pal-base-vw-d7u-offroad-grey-met", "pal-base-merc-744-y-brillantsilber-met": "pal-base-merc-744-y-brillantsilber-met", "pal-base-merc-744-brillantsilber-m": "pal-base-merc-744-brillantsilber-m", "pal-base-vw-d5q-shadowblue-met": "pal-base-vw-d5q-shadowblue-met", "pal-base-vw-a5w-ravennablau-met": "pal-base-vw-a5w-ravennablau-met", "pal-base-merc-775-iridiumsilber-met": "pal-base-merc-775-iridiumsilber-met", "pal-base-skoda-9910-vw-c9z": "pal-base-skoda-9910-vw-c9z", "pal-base-vw-b5n-indigoblue": "pal-base-vw-b5n-indigoblue", "pal-base-toy-202-black": "pal-base-toy-202-black", "pal-base-368-d-flintgrau-saphire-blue-met": "pal-base-368-d-flintgrau-saphire-blue-met", "3m-fine-compound-09375": "3m-fine-compound-09375", "3m-ultrafina-se-50383": "3m-ultrafina-se-50383", "3m-machine-polish-09376": "3m-machine-polish-09376", "3m-extra-fine-plus-80349": "3m-extra-fine-plus-80349", "3m-fast-cut-plus-extreme-51815": "3m-fast-cut-plus-extreme-51815", "3m-fast-cut-compound-09374": "3m-fast-cut-compound-09374", "farecla-g10": "farecla-g10", "farecla-g6": "farecla-g6", "farecla-g3-paste": "farecla-g3-paste", "farecla-g360": "farecla-g360", "cartec-fast-glaze": "cartec-fast-glaze", "cartec-tar-glue-remover": "cartec-tar-glue-remover", "cartec-diamond-cut-3000": "cartec-diamond-cut-3000", "cartec-rapid-cut-4000": "cartec-rapid-cut-4000", "cartec-final-cut-9000": "cartec-final-cut-9000", "cartec-ultra-finish-12000": "cartec-ultra-finish-12000", "cartec-waxcoat": "cartec-waxcoat", "app-u200-ubs": "app-u200-ubs", "teroson-vr625": "teroson-vr625", "teroson-pu8590-600": "teroson-pu8590-600", "teroson-bond-480": "teroson-bond-480", "3m-primer-94": "3m-primer-94"};
  function pmDescBlock(p) {
    var t = TDS_IMG[p.id];
    if (!t) return '<p class="pm__desc">' + pmDesc(p.description) + '</p>';
    var src = 'img/tds/' + t + '.webp?v=20261024e', alt = esc(p.name) + ' — технічний опис';
    return '<p class="pm__desc sr-only">' + pmDesc(p.description) + '</p>' +
      '<a class="pm__tds" href="' + src + '" target="_blank" rel="noopener" aria-label="Відкрити технічний опис на весь екран" style="display:block;margin:10px 0">' +
      '<img src="' + src + '" alt="' + alt + '" loading="lazy" decoding="async" width="1080" height="960" style="display:block;width:100%;height:auto;border-radius:12px;border:1px solid #e7e4dd;background:#fff"></a>';
  }
  // опис у картці товару: «Лімітована серія — …!» на початку — виділяємо окремим рядком
  function pmDesc(d) {
    var t = uahText(d || ''), m = t.match(/^(Лімітована серія[^!]*!)\s*/);
    return m ? '<strong class="pm__ltd">' + esc(m[1]) + '</strong>' + esc(t.slice(m[0].length)) : esc(t);
  }
  function cardHTML(p, i) {
    var eager = i < 4 ? 'eager' : 'lazy'; // GB-57: на мобільному видно 2–4 картки; решта — lazy (менше запитів до LCP)
    return '<li class="card"><div class="card__in">' +
      '<div class="card__media"><button class="card__img is-ld" type="button" data-open="' + p.id + '" aria-label="' + esc(p.name) + '"><img ' + mainImg(p, SZ_CARD) + ' alt="' + esc(p.name) + '" loading="' + eager + '" decoding="async" width="400" height="400">' + promoHTML(p) + (spinOf(p) ? '<span class="spinb" title="Є обертання 360°">' + SPIN_IC + '360°</span>' : '') + '</button>' +
      favBtnHTML(p, 'favb--card') + viewsBadgeHTML(p.id, 'vw--card') + '</div>' +
      giftHTML(p, 'gift--card') +
      '<div class="card__body">' +
        '<span class="card__cat">' + esc(p.category_name) + (p.tds ? ' <span class="tdsb" title="Є технічні дані (ТДС)">ТДС</span>' : '') + (videosOf(p).length ? ' <span class="vidb" title="Є відео"><svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 13 5.22 3.48a.5.5 0 0 0 .78-.42V7.87a.5.5 0 0 0-.75-.43L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg> Відео</span>' : '') + '</span>' +
        (seoHref(p) ? '<a class="card__name" href="' + seoHref(p) + '" data-open="' + p.id + '">' + esc(p.name) + '</a>' : '<button class="card__name" type="button" data-open="' + p.id + '">' + esc(p.name) + '</button>') + // 17.12.2026 (GB-57): справжнє посилання /p/<id>/ для пошуковиків, клік — як раніше (SPA)
        '<div class="card__foot">' + pillHTML(p) + stockHTML(p) +
        (!hasPrice(p) && p.price_uah_original ? '<span class="uah">у пості: ' + esc(p.price_uah_original) + '</span>' : '') +
        '</div>' +
        (isGun(p) ? cmpBtnHTML(p, 'cmpt--card') : '') +
        '<button class="btn btn--y btn--full card__cart" type="button" data-add="' + p.id + '"><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>В кошик</button>' +
      '</div></div></li>';
  }
  var PAGE = 48, curList = [], shown = 0, io = null;

  /* ---------- картки: скелетон фото + плавна поява при прокрутці (03.10.2026) ----------
     Прогресивне покращення: картка ховається (.rv-wait) ЛИШЕ коли є IntersectionObserver і не ввімкнено
     prefers-reduced-motion; страховочний таймер показує все, що мало б бути видно. Фото: .card__img.is-ld = шимер,
     знімається на load/error (і одразу для фото з кешу). Без JS карток немає взагалі, тож прихованими вони не лишаться. */
  var RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var revealIO = null, revealQuiet = false, revealKey = null, revealQ = [], revealT = null;
  function revealOn() { return 'IntersectionObserver' in window && !RM.matches; }
  function cardShow(c, delay) {
    if (!c.classList.contains('rv-wait')) return;
    if (revealIO) revealIO.unobserve(c);
    c.classList.add('rv-anim');
    if (delay) c.style.transitionDelay = delay + 'ms';
    c.classList.remove('rv-wait');
    setTimeout(function () { c.classList.remove('rv-anim'); c.style.transitionDelay = ''; }, 650 + (delay || 0));
  }
  function revealFlush() {
    revealT = null;
    var q = revealQ.splice(0); q.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
    q.forEach(function (c, i) { cardShow(c, Math.min(i, 6) * 60); });
  }
  function revealObserve(cards) {
    if (!cards.length) return;
    if (revealQuiet || !revealOn()) return;
    if (!revealIO) {
      try {
        revealIO = new IntersectionObserver(function (en) {
          en.forEach(function (e) { if (e.isIntersecting) { revealIO.unobserve(e.target); revealQ.push(e.target); } });
          if (revealQ.length && !revealT) revealT = setTimeout(revealFlush, 16);
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
      } catch (e) { revealIO = null; return; }
    }
    cards.forEach(function (c) { c.classList.add('rv-wait'); revealIO.observe(c); });
    // страховка: якщо спостерігач «мовчить», картки у вікні все одно з'являються
    setTimeout(function () {
      var h = window.innerHeight || 800;
      cards.forEach(function (c) { if (c.classList.contains('rv-wait') && c.isConnected) { var r = c.getBoundingClientRect(); if (r.top < h && r.bottom > 0) cardShow(c, 0); } });
    }, 1800);
  }
  function imgDone(img, ok, instant) {
    var b = img.parentNode; if (!b || !b.classList || !b.classList.contains('is-ld')) return;
    if (!ok && !img.hasAttribute('data-fb') && img.getAttribute('src') !== PLACEHOLDER) { img.setAttribute('data-fb', '1'); img.src = PLACEHOLDER; return; } // зламане фото → логотип
    if (instant) b.classList.add('no-fade');
    b.classList.remove('is-ld');
    if (!ok) b.classList.add('is-err');
  }
  function imgWatch(scope) {
    $$('.card__img.is-ld img', scope).forEach(function (img) {
      if (img.complete && img.getAttribute('src')) imgDone(img, img.naturalWidth > 0, true); // з кешу або вже завантажене
    });
  }
  // load/error не спливають — ловимо на фазі захоплення для всіх карток (і для перших, і для догружених)
  document.addEventListener('load', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains('card__img')) imgDone(t, true); }, true);
  document.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains('card__img')) imgDone(t, false); }, true);

  function renderMore() {
    var next = curList.slice(shown, shown + PAGE), grid = $('#grid'), before = grid.children.length;
    grid.insertAdjacentHTML('beforeend', next.map(function (p, i) { return cardHTML(p, shown + i); }).join(''));
    var added = Array.prototype.slice.call(grid.children, before);
    imgWatch(grid);
    revealObserve(added);
    shown += next.length;
    fillPhotos();
    var more = $('#more');
    more.hidden = shown >= curList.length;
    more.textContent = 'Показати ще (' + (curList.length - shown) + ')';
  }
  /* short SEO intro line under the section title (one per category; hidden for «Усі товари» and search) */
  var CAT_INTRO = {
    odyag: 'Брендований робочий одяг для автомаляра: комбінезон PALINAL з вибором розміру.',
    sale: 'Товари з позначкою «Акція». Ціну і наявність підтверджуємо при замовленні.',
    new: 'Нові надходження з позначкою «Новинка». Ціну і наявність підтверджуємо при замовленні.',
    excl: 'Ексклюзивні та лімітовані версії з позначкою «Ексклюзив». Кількість обмежена — наявність підтверджуємо при замовленні.',
    guns: 'Фарбопульти Meiji, SATA, TUBA, NTools, ITALCO, Auarita та інших брендів — від найдорожчих до найдешевших; бренд можна обрати у фільтрі нижче. Тут також обдувні та антистатичний пістолети.',
    pps: 'Система одноразових стаканчиків PPS для фарбопульта: BarpiCAR Paint System (стакан, кришка з фільтром і вкладиш) та перехідник PPS для Meiji. Об’єм і фільтр обираються на картці.',
    pdr: 'Інструмент для ПДР — ремонту вм’ятин без фарбування: набори для витягування на клей, зворотні молотки й грибки, гачки, пневмоподушки та набори для осадження (tap-down). Ціну уточнюйте.',
    cn: 'Додаткове обладнання: фарбопульти NTools, ITALCO, Auarita, SUTU, LISSON та інші, пістолет для антигравію, набір для чистки фарбопульта, пневматична шліфмашинка й товщиномір покриттів — від найдорожчих до найдешевших.',
    pnevmo: 'Пневматичний та ручний інструмент: шліфмашинки, бормашина, кузовна ножівка, стрічковий напилок, інструмент для ПДР — ремонту вм’ятин без фарбування.',
    equip: 'Манометри й регулятори Meiji та SATA, PPS-системи та бачки, аксесуари для фарбопульта, обладнання для майстерні (пінники, помпи, мийка, фільтр повітря), інструмент для маляра й ПДР та засоби захисту.',
    acc: 'Манометри Meiji (електронний і механічний), бачки, додаткові дюзи та перехідники PPS.',
    palinal: 'Лакофарбові матеріали PALINAL від офіційного представника в Україні: 2K автоемалі та базові фарби в готових кольорах, лаки, ґрунти, розчинники, антисилікони та добавки. Шпаклівки PALINAL — у розділі «Шпаклівки».',
    lak: 'Лаки Palinal серій 223 і 923: акрилові 2K, HS і UHS, матові — є комплекти 5 л + 2,5 л затверджувача.',
    emal2k: 'Palinal автоемаль 2K Multicryl 900 у готових кольорах RAL, VW, MERC, FORD та інших — глянцеве покриття без лаку.',
    baza: 'Базові фарби Palinal під лак у готових кольорах, банка 1 л — наносяться під 2K лак.',
    grunt: 'Ґрунти Palinal: акрилові наповнювачі 5:1, «мокрий по мокрому», епоксидний, по пластику та Wash Primer.',
    shpak: 'Усі шпаклівки в одному розділі: PALINAL (універсальна, полегшена, з алюмінієм, по пластику, розпилювальна), NOVOL Professional (зі скловолокном, універсальна, з алюмінієм, фінішна, з вуглеволокном) та Roberlo.',
    rozch: 'Розчинники Palinal Multicryl (швидкий, стандартний, повільний), антисилікони та добавки для переходів.',
    savex: 'Розчинники та знежирювачі Savex (виробництво Литва): акрилові, для металіків, 646, 647 і GUN CLEANER.',
    tools: 'Інструмент для маляра: антистатичний пістолет EASY PAINT, шліфування, рубанки й бруски, шпателі, пінники й помпи, змішувальні системи Palinal та інструмент для ПДР.',
    abraz: 'Абразиви 3M, sia, Smirdex, KOVAX і APP: диски, рулони, аркуші під воду, поролонові та фінішні диски Trizact, губки, скотч-брайт і засоби для підготовки поверхні.',
    polish: 'Полірувальні пасти 3M Perfect-It, Farécla і Cartec Refinish, полірувальні круги Cartec, засоби догляду за кузовом, мікрофібра NOWAX і серветки для майстерні.',
    mask: 'Маскувальний папір NCP 45 г/м² у різних розмірах, малярні стрічки APP, 3M, Helios, SOTRO та поролонова стрічка APP 3D Tape.',
    chem: 'Поліуретанові клеї-герметики TEROSON для вклеювання скла, антигравій APP і перетворювач іржі TEROSON VR 625, антисиліконова добавка APP та змивка старої фарби PiTon.',
    seal: 'Поліуретанові клеї-герметики TEROSON для вклеювання автомобільного скла.',
    cloth: 'Серветки з мікрофібри NOWAX, плюшева мікрофібра, паперові рушники та протирочні серветки для майстерні.',
    ppe: 'Засоби захисту для маляра: нітрилові рукавички MERCATOR GoGrip PRO та малярний комбінезон Mobihel.',
    sandwox: 'Абразиви Sandwox: диски Ø150 мм, смужки, водостійкі листи, губки, рулони та підкладки. Вибір зернистості на кожній картці; у назві вказано, чи ціна за пачку, чи за 1 шт.',
    barpicar: 'Автомобільні лакофарбові матеріали BarpiCar: шпаклівки, ґрунти, лаки, розчинники, засоби для переходів, очищувачі та знежирювачі. Ціни в гривнях.',
    druk3d: 'Інструменти, виготовлені на 3D-принтері, для малярних і кузовних робіт: тримачі, маскування, освітлення та підготовка поверхні. Ціну і наявність підтверджуємо при замовленні.',
    partners: 'Пропозиції від партнерів Alex_bes. Ціну і наявність підтверджуємо при замовленні.',
    baraholka: 'Розділ «Барахолка» магазину Alex_bes.', // 23.12.2026
    rozprodazh: 'Розпродаж Alex_bes: товари зі знижкою 50%. Ціна на картці вже зі знижкою.' // 24.12.2026
  };
  var BRAND_INTRO = {
    meiji: 'Японські фарбопульти Meiji від офіційного представника в Україні: FINER-CORE, FINER III, F410, міні-джет FINER SPOT. Дюзу і систему (HVLP / SP) підберемо в Telegram.',
    sata: 'Фарбопульти SATA з технологією RP: SATAjet X DIGITAL pro та SATAjet 100 B.'
  };
  function brandName(k) {
    if (!k) return '';
    if (k === 'sandwox' && state.cat === 'abraz') return 'SANDWOX';
    var lists = [GUN_BRANDS, PT_BRANDS], L, i;
    for (L = 0; L < lists.length; L++) for (i = 0; i < lists[L].length; i++) if (lists[L][i].k === k) return lists[L][i].t;
    return '';
  }
  function listTitle() {
    if (state.cat === 'all') return CONFIG.homeTitle;
    if ((state.cat === 'guns' || state.cat === 'partners') && state.brand && state.brand !== 'other') {
      var head = state.sub ? subName(state.cat, state.sub) : (state.cat === 'guns' ? 'Фарбопульти' : (catById[state.cat] && catById[state.cat].name) || '');
      return head + ' ' + brandName(state.brand) + ' — купити в Україні | ' + CONFIG.titleName;
    }
    if (state.sub && subItem(state.cat, state.sub)) return (state.cat === 'palinal' ? 'PALINAL — ' + subName('palinal', state.sub).toLowerCase() : subName(state.cat, state.sub)) + ' — купити в Україні | ' + CONFIG.titleName;
    if (state.cat === 'sale') return 'Акції | ' + CONFIG.titleName;
    if (state.cat === 'new') return 'Новинки | ' + CONFIG.titleName;
    if (state.cat === 'excl') return 'Ексклюзив | ' + CONFIG.titleName;
    if (state.cat === 'fav') return 'Вибране | ' + CONFIG.titleName;
    return catById[state.cat].name + ' — купити в Україні | ' + CONFIG.titleName;
  }
  var EMPTY_TXT = '';
  function renderGrid() {
    var list = filtered();
    curList = list; shown = 0;
    // анімація появи — лише коли змінився розділ/сортування (не при наборі в пошуку, закритті модалки чи оновленні з Firebase)
    var rk = state.cat + '|' + state.sort; revealQuiet = revealKey !== null && rk === revealKey; revealKey = rk;
    if (revealIO) { revealIO.disconnect(); revealQ = []; }
    $('#grid').innerHTML = '';
    renderMore();
    revealQuiet = false;
    $('#empty').hidden = list.length > 0;
    // 23.10.2026 (Alex): на головній без розділу й без пошуку картки не показуємо — лише плитки розділів
    var idle = state.cat === 'all' && !state.q, rs = $('.results'); if (rs) rs.hidden = idle;
    document.body.classList.toggle('cat-idle', idle);
    var bk = $('#backcat'); if (bk) bk.hidden = idle || !!state.q;
    if (!EMPTY_TXT) EMPTY_TXT = $('#empty').textContent;
    $('#empty').textContent = state.cat === 'fav' && !state.q ? 'У вибраному поки порожньо. Натисніть сердечко на картці товару, щоб зберегти його тут.' : state.cat === 'baraholka' && !state.q ? 'Товари скоро з\'являться.' : state.cat === SALE_CAT && !state.q ? 'У розпродажі поки немає товарів.' : EMPTY_TXT; // 23.12.2026: порожня «Барахолка»
    var cn = catLabel(state.cat);
    if (state.sub && !state.q && subItem(state.cat, state.sub)) cn += ' · ' + subName(state.cat, state.sub);
    if (catKeepsBrand() && state.brand && !state.q) cn += ' · ' + brandName(state.brand);
    var title = state.cat === 'all' ? 'Усі товари' : cn;
    if (state.q) title = 'Пошук: «' + state.q + '»' + (state.cat !== 'all' ? ' · ' + cn : '');
    $('#restitle').textContent = title + ' (' + list.length + ')';
    var csh = $('#catshare'); if (csh) csh.hidden = !!state.q || state.cat === 'all' || state.cat === 'fav';
    var pc = $('#pickcta'); if (pc) pc.hidden = !!state.q || state.cat !== 'guns';
    var cc = $('#codecta'); if (cc) cc.hidden = !!state.q || !(state.cat === 'palinal' && /^(emal2k|baza)$/.test(state.sub));
    var cq = $('#codeq'); if (cq) { var qq = state.q.trim(); cq.hidden = !(qq && !list.length && /^(RAL\s?\d{4}|[A-Za-zА-Яа-яІі0-9]{2,7}([\/-][A-Za-z0-9]{1,5})?)$/.test(qq)); if (!cq.hidden) { var cqb = cq.querySelector('[data-cq-code]'); if (cqb) cqb.textContent = qq; } }
    var ci = $('#catintro'); if (ci) { var it = !state.q && ((state.cat === 'guns' && BRAND_INTRO[state.brand]) || (state.cat === 'palinal' && CAT_INTRO[state.sub]) || CAT_INTRO[state.cat]); ci.textContent = it || ''; ci.hidden = !it; }
    renderBrandBar();
    var so = $('#sort option[value="def"]'); if (so) so.textContent = state.cat === 'all' ? 'За розділами' : 'Спочатку дорожчі';
    var ct = $('#cattiles'); if (ct) ct.hidden = state.cat !== 'all' || !!state.q;
    renderHotOffers();
    renderHits();
    renderPotd();
    if (!openModalEl) document.title = listTitle();
    $$('[data-cat]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-cat') === state.cat); });
    var chip = $('.chip.on'); if (chip && chip.scrollIntoView && window.innerWidth < 900) { var c = $('#chips'); c.scrollLeft = chip.offsetLeft - 16; }
    uxHook('grid', list);
  }

  /* ---------- analytics (GoatCounter events; silently no-op if blocked) ---------- */
  var gcQueue = [], gcTimer = null, gcTries = 0;
  function gcReady() { return !!(window.goatcounter && typeof window.goatcounter.count === 'function'); }
  function gcSend(ev) { try { window.goatcounter.count(ev); } catch (e) {} }
  function gcFlush() {
    gcTimer = null;
    if (gcReady()) { var q = gcQueue; gcQueue = []; q.forEach(gcSend); return; }
    if (++gcTries > 40) { gcQueue = []; return; } // ~12 s: script blocked or offline — drop quietly
    gcTimer = setTimeout(gcFlush, 300);
  }
  function track(path, title) {
    var ev = { path: path, title: title, event: true };
    try {
      if (gcReady()) { gcSend(ev); return; }
      gcQueue.push(ev); // count.js loads async — e.g. direct #/p/… link opened before it arrived
      if (!gcTimer) { gcTries = 0; gcTimer = setTimeout(gcFlush, 300); }
    } catch (e) {}
  }

  /* ---------- власна статистика: Firestore stats/{день за Києвом} (пише js/fb.js), без cookies і персональних даних ----------
     Кожна подія — +1 до одного лічильника; views/cart/o_* рахуємо раз за сесію вкладки (дедуп у sessionStorage), не більше
     STAT_MAX записів за сесію — щоб не з'їсти ліміт безкоштовного плану (~20 тис. записів/добу). Боти й автотести не рахуються.
     Відкриття товару (p_<id>): раз на відвідувача на товар на добу (localStorage alexbes_pv, до PV_MAX/добу).
     Перегляди адміна не пишемо; суму за 365 днів показуємо бейджем лише йому (setAdminViews з js/fb.js). */
  var statWriter = null, statQ = [], STAT_MAX = 40;
  var viewAdmin = false, viewCounts = {}, statAdminReady = false, statPQ = [], PV_MAX = 80, PV_KEY = 'alexbes_pv';
  var IC_EYE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  var statSkip = (function () {
    try { return !!navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|whatsapp|telegram/i.test(navigator.userAgent || ''); } catch (e) { return true; }
  })();
  function statDay() {
    try {
      var o = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
      if (o.year && o.month && o.day) return o.year + '-' + o.month + '-' + o.day;
    } catch (e) {}
    return new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  }
  function statSend(day, field) { try { var r = statWriter(day, field); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  // field: views | cart | o_<канал> | p_<id>; dedupe: ключ дедупу (за замовчуванням = field)
  function stat(field, dedupe) {
    try {
      if (statSkip || localStorage.getItem('alexbes_nostats') === '1') return;
      var day = statDay(), key = dedupe || field, s = null;
      try { s = JSON.parse(sessionStorage.getItem('alexbes_st') || 'null'); } catch (e) {}
      if (!s || s.d !== day || !Array.isArray(s.k)) s = { d: day, k: [] };
      if (s.k.indexOf(key) >= 0 || s.k.length >= STAT_MAX) return;
      s.k.push(key); sessionStorage.setItem('alexbes_st', JSON.stringify(s));
      if (statWriter) statSend(day, field); else if (statQ.length < STAT_MAX) statQ.push([day, field]);
    } catch (e) {}
  }
  function pvTaken(id) {
    var day = statDay(), s = null;
    try { s = JSON.parse(localStorage.getItem(PV_KEY) || 'null'); } catch (e) {}
    if (!s || s.d !== day || !Array.isArray(s.k)) s = { d: day, k: [] };
    if (s.k.indexOf(id) >= 0 || s.k.length >= PV_MAX) return true;
    s.k.push(id);
    try { localStorage.setItem(PV_KEY, JSON.stringify(s)); } catch (e) {}
    return false;
  }
  function statProductNow(id) {
    if (pvTaken(id)) return;
    var day = statDay(), field = 'p_' + id;
    if (statWriter) statSend(day, field); else if (statQ.length < STAT_MAX) statQ.push([day, field]);
  }
  function flushStatPQ() {
    var q = statPQ; statPQ = [];
    if (viewAdmin) return;
    q.forEach(statProductNow);
  }
  function statProduct(id) {
    try {
      if (statSkip) return;
      try { if (localStorage.getItem('alexbes_nostats') === '1') return; } catch (e) {}
      if (!id || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return;
      if (!statAdminReady) { if (statPQ.indexOf(id) < 0) statPQ.push(id); return; }
      if (viewAdmin) return;
      statProductNow(id);
    } catch (e) {}
  }
  setTimeout(function () { if (!statAdminReady) { statAdminReady = true; flushStatPQ(); } }, 4000);
  function viewsFmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
  function viewsBadgeHTML(id, cls) {
    if (!viewAdmin) return '';
    var n = viewCounts[id] || 0;
    return '<span class="vw ' + (cls || 'vw--card') + '" title="Перегляди картки товару (видно лише вам)" aria-label="Переглядів: ' + n + '">' + svgI(IC_EYE, 13) + '<b>' + viewsFmt(n) + '</b></span>';
  }
  function ensureViewsCss() {
    if (document.getElementById('ab-views-css')) return;
    var s = document.createElement('style');
    s.id = 'ab-views-css';
    s.textContent = '.vw{display:inline-flex;align-items:center;gap:4px;padding:3px 8px 3px 6px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0;line-height:1;color:var(--text2);background:rgba(8,17,31,.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);pointer-events:none;white-space:nowrap;text-transform:none}' +
      '.vw b{font-weight:700}' +
      '.vw--card{position:absolute;left:10px;top:10px;z-index:2;margin:0}' +
      '.prem .vw--card{left:16px;top:16px}' +
      '.vw--pm,.vw--pp{position:static;margin:0;align-self:flex-start;width:max-content;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px var(--line2);color:var(--muted)}' +
      '.vw--pm b,.vw--pp b{color:var(--text2)}' +
      '@media (max-width:760px){.vw{font-size:10.5px;padding:3px 7px 3px 5px}.prem .vw--card{left:12px;top:12px}}';
    document.head.appendChild(s);
  }
  function paintViews() {
    if (viewAdmin) ensureViewsCss();
    document.body.classList.toggle('is-admin-views', viewAdmin);
    $$('#grid .card').forEach(function (card) {
      var btn = card.querySelector('[data-open]'), id = btn && btn.getAttribute('data-open');
      var media = card.querySelector('.card__media');
      var old = card.querySelector('.vw');
      if (!viewAdmin || !id || !media) { if (old) old.remove(); return; }
      var html = viewsBadgeHTML(id, 'vw--card');
      if (old) old.outerHTML = html; else media.insertAdjacentHTML('beforeend', html);
    });
    var info = $('#pm .pm__info');
    if (info) {
      var oldp = info.querySelector('.vw');
      if (!viewAdmin || !pmState.id) { if (oldp) oldp.remove(); }
      else {
        var htmlp = viewsBadgeHTML(pmState.id, 'vw--pm');
        if (oldp) oldp.outerHTML = htmlp;
        else {
          var h2 = $('#pm-name', info);
          if (h2) h2.insertAdjacentHTML('afterend', htmlp);
        }
      }
    }
  }
  function setAdminViews(on, loader) {
    viewAdmin = !!on;
    renderCats(); // 24.12.2026: порожній «Розпродаж −50%» показуємо адміну одразу, щойно відомо, що це адмін
    statAdminReady = true;
    if (!on) viewCounts = {};
    paintViews();
    flushStatPQ();
    if (on && typeof loader === 'function') {
      Promise.resolve(loader()).then(function (c) {
        if (!viewAdmin) return;
        if (c && typeof c === 'object') viewCounts = c;
        paintViews();
      }).catch(function () {});
    }
  }

  /* ---------- 17.12.2026: форма консультації на сайті ----------
     Пише orders/<id> за чинними правилами (як відгуки): text = «Консультація з сайту», name, phone, note = коментар,
     city = товар/сторінка, items = [{"consult":1}]. Бот-сповіщувач надсилає Alex «Консультація». */
  var CONSULT_MARK = 'Консультація з сайту';
  var CONSULT_FS = 'https://firestore.googleapis.com/v1/projects/alexbes-shop/databases/(default)/documents';
  var CONSULT_KEY = 'AIzaSyD5_dbpCMwmr7eu026qfqblotw1vTDkQW4';
  var CONSULT_GAP = 60000;
  function consultPageLabel() {
    try {
      var m = /^#\/p\/([^/?#]+)/.exec(location.hash || ''), p = m && byId[decodeURIComponent(m[1])];
      if (p) return String(p.name || p.id).slice(0, 200);
      if (state.q) return ('Пошук: ' + state.q).slice(0, 200);
      if (state.cat && state.cat !== 'all') return String(catLabel(state.cat) || state.cat).slice(0, 200);
    } catch (e) {}
    return 'Головна';
  }
  function openConsult() {
    var box = $('#consultmodal'); if (!box) return;
    var f = $('#csf-form');
    $('#csf-form-wrap').hidden = false; $('#csf-ok').hidden = true;
    var err = $('#csf-err'); err.hidden = true; err.textContent = '';
    if (f) {
      f.page.value = consultPageLabel();
      if (!f.name.value) { try { f.name.value = (JSON.parse(localStorage.getItem('alexbes_form') || '{}') || {}).name || ''; } catch (e) {} }
      if (!f.phone.value) { try { var ph = (JSON.parse(localStorage.getItem('alexbes_form') || '{}') || {}).phone || ''; if (ph) f.phone.value = ph; } catch (e) {} }
    }
    var tg = $('#csf-tg'); if (tg) tg.href = CONFIG.orderTelegram || 'https://t.me/alex_bespik';
    showModal('#consultmodal');
    if (f && f.name) setTimeout(function () { try { f.name.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function consultPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 10 && d[0] === '0') d = '38' + d;
    else if (d.length === 9) d = '380' + d;
    else if (d.length === 11 && d.indexOf('80') === 0) d = '3' + d;
    if (!/^380\d{9}$/.test(d)) return '';
    if (d[3] === '0' || d[3] === '1') return '';
    return '+' + d.slice(0, 3) + ' ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8, 10) + ' ' + d.slice(10, 12);
  }
  function consultErr(msg, html) {
    var err = $('#csf-err'); if (!err) return;
    if (html) err.innerHTML = msg; else err.textContent = msg;
    err.hidden = false;
  }
  function consultId() {
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', id = '', b = new Uint8Array(32);
    while (id.length < 20) { crypto.getRandomValues(b); for (var j = 0; j < b.length && id.length < 20; j++) if (b[j] < 248) id += A.charAt(b[j] % 62); }
    return id;
  }
  function sendConsult(name, phone, note, page) {
    var id = consultId(), S2 = function (v) { return { stringValue: v }; };
    var body = { writes: [{ update: { name: 'projects/alexbes-shop/databases/(default)/documents/orders/' + id, fields: {
      v: { integerValue: '1' }, items: S2(JSON.stringify([{ consult: 1, id: '_consult', name: 'Консультація', qty: 1 }])),
      name: S2(name), phone: S2(phone), note: S2(note), city: S2(page), text: S2(CONSULT_MARK), status: S2('new')
    } }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] }] };
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var to = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : 0;
    return fetch(CONSULT_FS + ':commit?key=' + CONSULT_KEY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (to) clearTimeout(to); if (!r.ok) throw new Error('HTTP ' + r.status); return id; }, function (e) { if (to) clearTimeout(to); throw e; });
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.id !== 'csf-form') return;
    e.preventDefault();
    var btn = f.querySelector('.csf__send');
    var err0 = $('#csf-err'); if (err0) { err0.hidden = true; err0.textContent = ''; }
    if (f.website && f.website.value) { $('#csf-form-wrap').hidden = true; $('#csf-ok').hidden = false; return; } // honeypot
    var name = String(f.name.value || '').trim().replace(/\s+/g, ' ').slice(0, 100);
    var phone = consultPhone(f.phone.value);
    var note = String(f.note.value || '').trim().slice(0, 1000);
    var page = String(f.page.value || consultPageLabel()).slice(0, 200);
    if (name.length < 2) { consultErr('Вкажіть ім’я.'); f.name.focus(); return; }
    if (!phone) { consultErr('Вкажіть телефон у форматі +380 XX XXX XX XX.'); f.phone.focus(); return; }
    var last = 0; try { last = +localStorage.getItem('alexbes_consult_ts') || 0; } catch (x) {}
    if (Date.now() - last < CONSULT_GAP) { consultErr('Заявку вже надіслано. Зачекайте хвилину перед повторною.'); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'Надсилаємо…'; }
    sendConsult(name, phone, note, page).then(function () {
      try { localStorage.setItem('alexbes_consult_ts', String(Date.now())); } catch (x) {}
      $('#csf-form-wrap').hidden = true; $('#csf-ok').hidden = false;
      f.note.value = '';
    }).catch(function () {
      var tg = esc(CONFIG.orderTelegram || 'https://t.me/alex_bespik');
      consultErr('Не вдалося надіслати. Зателефонуйте <a href="tel:' + esc(CONFIG.phone) + '">' + esc(CONFIG.phoneLabel) + '</a> або <a href="' + tg + '" target="_blank" rel="noopener">напишіть у Телеграм</a>.', true);
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Надіслати'; }
    });
  });

  // 18.10.2026 / 02.11.2026: «Отримати консультацію» → бот ?start=consult[_<id>] — бот одразу пише Alex у Telegram
  function consultHref() {
    var start = 'consult';
    try {
      var m = /^#\/p\/([^/?#]+)/.exec(location.hash || ''), id = m && decodeURIComponent(m[1]);
      if (id && byId[id] && /^[A-Za-z0-9_-]{1,56}$/.test(id)) start = 'consult_' + id;
    } catch (e) {}
    return CONFIG.orderBot + '?start=' + start;
  }
  // клік по кнопці/посиланню замовлення → канал
  function statClick(t) {
    var ch = null, h = (t.getAttribute('href') || '');
    if (t.hasAttribute('data-consult')) ch = 'consult';
    else if (t.hasAttribute('data-order')) ch = 'botp';
    else if (t.hasAttribute('data-botcart')) ch = 'bot';
    else if (t.hasAttribute('data-send')) ch = 'tg';
    else if (t.hasAttribute('data-wa')) ch = 'wa';
    else if (t.hasAttribute('data-viber')) ch = 'viber';
    else if (t.hasAttribute('data-ig')) ch = 'ig';
    else if (/^https:\/\/t\.me\/AlexBes_order_bot/i.test(h)) ch = 'bot';
    else if (/^https:\/\/t\.me\/alex_bespik/i.test(h) || h.indexOf(CONFIG.orderTelegram) === 0) ch = 'tg';
    else if (/^https:\/\/wa\.me\//i.test(h)) ch = 'wa';
    else if (/^viber:/i.test(h)) ch = 'viber';
    else if (/^https:\/\/ig\.me\//i.test(h)) ch = 'ig';
    else if (/^tel:/i.test(h)) ch = 'call';
    if (ch) stat('o_' + ch);
  }

  /* ---------- 08.10.2026: що додають у кошик — Firestore cart_events (пише js/fb.js; читає лише адмін) ----------
     Подія: товар (id, назва), варіант, кількість, ціна (і стара ціна, якщо знижка), розділ сайту, сторінка; js/fb.js додає
     користувача (uid + ім'я/email, якщо увійшов; інакше «Гість» + анонімний id пристрою) і серверний час.
     Захист від спаму: кліки по тому самому товару/варіанту протягом 2,5 с зливаються в одну подію (кількість сумується),
     не більше CE_MAX подій за вкладку на добу; боти/автотести й пристрій адміна («не рахувати мої відвідування») — не рахуються. */
  var cartEvWriter = null, cartEvQ = [], cartEvPend = {}, CE_MAX = 60, CE_WAIT = 2500;
  var CE_EMU = (function () { try { return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (/[?&]emu=1\b/.test(location.search) || sessionStorage.getItem('alexbes_emu') === '1'); } catch (e) { return false; } })();
  function cartSecName() {
    if (state.q) return 'Пошук';
    var c = state.cat;
    if (c === 'all') return 'Каталог (усі товари)';
    if (c === 'sale') return 'Акції';
    if (c === 'new') return 'Новинки';
    if (c === 'fav') return 'Вибране';
    return catById[c] ? catById[c].name : String(c || 'Каталог');
  }
  function cartSrc(t) {
    if (!t || !t.closest) return 'Інше';
    if (t.closest('#cmpmodal')) return 'Порівняння';
    if (t.closest('#pickmodal')) return 'Підбір фарбопульта';
    if (t.closest('.cs__card')) return 'Пошук фарби за кодом';
    if (t.closest('.rel')) return 'Разом з цим купують';
    if (t.closest('#pmbar')) return 'Картка товару (нижня панель)';
    if (t.closest('#pmodal')) return 'Картка товару · ' + cartSecName();
    if (t.closest('.card')) return cartSecName();
    return 'Інше';
  }
  function cartEvSend(ev) { try { var r = cartEvWriter(ev); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  function cartEvFlush(k) {
    var e = cartEvPend[k]; if (!e) return;
    clearTimeout(e.t); delete cartEvPend[k];
    try {
      var day = statDay(), s = null;
      try { s = JSON.parse(sessionStorage.getItem('alexbes_ce') || 'null'); } catch (x) {}
      if (!s || s.d !== day) s = { d: day, n: 0 };
      if (s.n >= CE_MAX) return;
      s.n++; try { sessionStorage.setItem('alexbes_ce', JSON.stringify(s)); } catch (x) {}
    } catch (x) {}
    var p = e.p, v = variantOf(p, e.vi), up = unitPrice(p, e.vi), uo = up != null ? unitOld(p, e.vi) : null;
    var ev = { pid: String(p.id).slice(0, 80), name: String(p.name || p.id).slice(0, 200), vi: Math.max(0, Math.min(199, e.vi | 0)),
      variant: v ? String(uahText(v.label) || '').replace(/\u00a0/g, ' ').slice(0, 100) : '', qty: Math.max(1, Math.min(999, e.qty | 0)),
      price: up != null ? toUah(up) : null, old: uo != null ? toUah(uo) : null,
      sec: String(e.src || 'Інше').slice(0, 80), page: String(e.page || '#/').slice(0, 120) };
    if (cartEvWriter) cartEvSend(ev); else if (cartEvQ.length < 20) cartEvQ.push(ev);
  }
  function cartEvent(p, vi, qty, src) {
    try {
      if (!p || (statSkip && !CE_EMU) || localStorage.getItem('alexbes_nostats') === '1') return;
      var k = p.id + ':' + (vi | 0), e = cartEvPend[k];
      if (e) { e.qty += qty; clearTimeout(e.t); } else e = cartEvPend[k] = { p: p, vi: vi | 0, qty: qty, src: src, page: location.hash || '#/' };
      e.t = setTimeout(function () { cartEvFlush(k); }, CE_WAIT);
    } catch (x) {}
  }
  // 18.10.2026: хто натиснув «Отримати консультацію» — окремий запис у cart_events (sec = CONSULT_SEC; ті самі правила Firestore):
  // товар (якщо відкрита картка) або розділ, ім'я/email покупця з акаунтом (додає js/fb.js), інакше «Гість» + id пристрою
  var CONSULT_SEC = 'Консультація';
  function consultEvent() {
    try {
      if ((statSkip && !CE_EMU) || localStorage.getItem('alexbes_nostats') === '1') return;
      var day = statDay(), s = null;
      try { s = JSON.parse(sessionStorage.getItem('alexbes_ce') || 'null'); } catch (x) {}
      if (!s || s.d !== day) s = { d: day, n: 0 };
      if (s.n >= CE_MAX) return;
      s.n++; try { sessionStorage.setItem('alexbes_ce', JSON.stringify(s)); } catch (x) {}
      var m = /^#\/p\/([^/?#]+)/.exec(location.hash || ''), p = m && byId[decodeURIComponent(m[1])];
      var ev = { pid: p ? String(p.id).slice(0, 80) : 'consult', name: String(p ? (p.name || p.id) : 'Отримати консультацію').slice(0, 200),
        vi: 0, qty: 1, price: null, old: null, sec: CONSULT_SEC,
        page: String(p ? '#/p/' + p.id : (state.q ? 'Пошук: ' + state.q : (state.cat && state.cat !== 'all' ? (catLabel(state.cat) || state.cat) : 'Головна'))).slice(0, 120) };
      if (cartEvWriter) cartEvSend(ev); else if (cartEvQ.length < 20) cartEvQ.push(ev);
    } catch (x) {}
  }
  // вкладку закривають / ховають — відправляємо те, що чекає
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') Object.keys(cartEvPend).forEach(cartEvFlush); });

  /* ---------- product modal ---------- */
  var pmState = { id: null, vi: 0, qty: 1 };
  var trackedOpen = null; // product id already counted for the current modal open
  function openProduct(id) {
    var p = byId[id]; if (!p) return;
    if (trackedOpen !== id || !openModalEl || openModalEl !== $('#pmodal')) { trackedOpen = id; track('товар/' + p.id, p.name); statProduct(p.id); }
    var swap = openModalEl && openModalEl === $('#pmodal') && pmState.id !== id; // перехід з «Разом з цим купують»
    lbHide();
    pmState = { id: id, vi: firstRealVi(byId[id]), qty: 1, gi: 0 }; // 23.12: якщо перший варіант — прибраний «без затверджувача», беремо перший справжній
    renderProduct();
    pushRecent(id);
    showModal('#pmodal');
    if (swap) { var bx = $('#pmodal .modal__box'); if (bx) bx.scrollTop = 0; }
    document.title = productTitle(p.name);
  }
  function productTitle(name) { // 09.10: як <title> статичних сторінок p/ — без ціни, до 65 символів
    var n = String(name || '').trim().replace(/([^.])\.$/, '$1').trim();
    var t = n + (n.indexOf('\u2014') >= 0 ? ', ' : ' \u2014 ') + 'купити в Чернівцях | ' + CONFIG.titleName;
    return t.length > 65 ? n + ' | ' + CONFIG.titleName : t;
  }
  function tdsHTML(p) {
    var t = p.tds; if (!t || !t.rows) return '';
    return '<details class="tds" open><summary><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg> Технічні дані (ТДС)</summary>' +
      '<dl class="tds__dl">' + t.rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<p class="tds__src">' + (t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener" data-tds-link>' + esc(t.label) + ' ↗</a>' +
      (t.edition ? ' <span>· ' + esc(t.edition) + '</span>' : '') + '<br>' : '') + '<span>Коротко нашими словами за даними технічного паспорта виробника' + (t.url ? '; у разі розбіжностей діє оригінал.' : '.') + '</span></p></details>';
  }
  function specsHTML(p) {
    var s = p.specs; if (!s || !s.rows) return '';
    return '<details class="tds specs" open><summary><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg> Технічні характеристики</summary>' +
      '<dl class="tds__dl specs__dl">' + s.rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      (s.src ? '<p class="tds__src specs__src"><span>' + esc(s.src) + '</span></p>' : '') + '</details>';
  }
  // 19.10.2026: подарунок до товару (поле gift у products.json) — рядок під фото на картці й у вікні товару
  var GIFT_IC = '<svg class="ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>';
  function giftHTML(p, cls) { return p && p.gift ? '<p class="gift ' + (cls || '') + '">' + GIFT_IC + '<span>' + esc(p.gift) + '</span></p>' : ''; }
  function galleryHTML(p) {
    var g = galleryOf(p), n = g.length;
    var zoom = g.length && !(n === 1 && g[0].src && p.photo_is_placeholder) ? '<button class="pm__zoom" type="button" data-lb-open aria-label="Відкрити фото на весь екран"><span aria-hidden="true">⤢</span></button>' : '';
    if (spinOf(p)) zoom += '<button class="pm__360" type="button" data-spin-open aria-label="Обертання 360°: подивитися товар з усіх боків">' + SPIN_IC + '<span>360°</span></button>';
    if (n <= 1) return '<div class="pm__img' + (zoom ? ' is-zoomable' : '') + '"><img ' + imgAttrs(p, g[0]) + ' alt="' + esc(p.name) + '">' + promoHTML(p) + zoom + '</div>';
    return '<div class="pm__img gal is-zoomable" data-gal>' + zoom +
      '<div class="gal__track" tabindex="0" aria-label="Фото товару, гортайте">' + g.map(function (x, i) {
        return '<div class="gal__it"><img ' + imgAttrs(p, x) + ' alt="' + esc(p.name) + ' — фото ' + (i + 1) + '"' + (i ? ' loading="lazy"' : '') + '></div>';
      }).join('') + '</div>' + promoHTML(p) +
      '<button class="gal__nav gal__nav--p" type="button" data-gal-step="-1" aria-label="Попереднє фото">‹</button>' +
      '<button class="gal__nav gal__nav--n" type="button" data-gal-step="1" aria-label="Наступне фото">›</button>' +
      '<div class="gal__dots">' + g.map(function (x, i) { return '<button type="button" data-gal-to="' + i + '" aria-label="Фото ' + (i + 1) + '"' + (i === 0 ? ' class="on"' : '') + '></button>'; }).join('') + '</div>' +
      '<span class="gal__cnt" data-gal-cnt>1 / ' + n + '</span></div>';
  }
  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
  // p.videos: static mapping from data/products.js (TikTok @alex_bespik) or the admin override from Firestore (same field)
  var TT_META = (DATA.tiktok && DATA.tiktok.videos) || {};
  function videosOf(p) {
    var M = window.AlexBesMedia; if (!M || !p || !Array.isArray(p.videos)) return [];
    return p.videos.slice(0, 5).map(function (u) {
      if (typeof u === 'string' && /^vid\/[\w-]+\.mp4$/.test(u)) return { type: 'file', url: u, poster: u.replace(/^vid\/(.+)\.mp4$/, 'img/p/$1-video.webp'), label: 'Відео', embed: '' }; // 22.10: власне відео в репозиторії
      var v = M.parseVideo(u); if (!v) return null;
      var mt = v.type === 'tiktok' && v.id && TT_META[v.id];
      if (mt && mt.thumb && !v.thumb) v.thumb = mt.thumb;
      if (mt && mt.caption) v.caption = mt.caption;
      return v;
    }).filter(Boolean);
  }
  function videosHTML(p) {
    var vs = videosOf(p); if (!vs.length) return '';
    var allV = vs.every(function (v) { return v.vertical && v.embed; });
    return '<div class="vids"><p class="vids__ttl"><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 13 5.22 3.48a.5.5 0 0 0 .78-.42V7.87a.5.5 0 0 0-.75-.43L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg> Відео</p><div class="vids__list' + (allV && vs.length > 1 ? ' vids__list--v' : '') + '">' + vs.map(function (v, i) {
      if (v.type === 'file') return '<div class="vitem vitem--file"><video class="vfile" controls playsinline webkit-playsinline preload="none" poster="' + esc(v.poster) + '" src="' + esc(v.url) + '" aria-label="' + esc('Відео: ' + p.name) + '"></video></div>';
      if (!v.embed) return '<div class="vitem vitem--link"><a class="btn btn--o btn--full vid__link" href="' + esc(v.url) + '" target="_blank" rel="noopener" data-vid-link="' + i + '">' + PLAY_SVG + ' Дивитись відео · ' + esc(v.label) + ' ↗</a></div>';
      return '<div class="vitem"><div class="vid' + (v.vertical ? ' vid--v' : '') + '" data-vid-box="' + i + '"><button class="vid__ph vid__ph--' + v.type + '" type="button" data-vid="' + i + '" aria-label="Відтворити відео ' + esc(v.label) + '">' +
        (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="' + esc(v.caption ? 'Обкладинка відео: ' + v.caption : '') + '" loading="lazy" decoding="async">' : '') +
        '<span class="vid__play" aria-hidden="true">' + PLAY_SVG + '</span><span class="vid__lbl">' + esc(v.label) + '</span></button></div>' +
        '<a class="vid__ext" href="' + esc(v.url) + '" target="_blank" rel="noopener" data-vid-link="' + i + '">' + (v.type === 'tiktok' ? 'Дивитись у TikTok' : 'Відкрити в ' + esc(v.type === 'youtube' ? 'YouTube' : v.label)) + ' ↗</a></div>';
    }).join('') + '</div></div>';
  }
  function playVideo(i) {
    var p = byId[pmState.id], v = videosOf(p)[i], box = $('[data-vid-box="' + i + '"]');
    if (!v || !box || !v.embed) return;
    box.classList.add('is-on'); if (box.parentNode) box.parentNode.classList.add('is-on');
    box.innerHTML = '<iframe src="' + esc(v.embed) + '" title="' + esc(v.label + ': ' + p.name) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    track('відео/' + p.id, 'Відео (' + v.label + '): ' + p.name);
  }
  function stopMedia() { $$('#pm iframe').forEach(function (f) { f.remove(); }); $$('#pm video.vfile').forEach(function (v) { try { v.pause(); } catch (e) {} }); }
  function galInit() {
    var g = $('#pm [data-gal]'); if (!g) return;
    var tr = $('.gal__track', g), dots = $$('.gal__dots button', g), cnt = $('[data-gal-cnt]', g), n = dots.length;
    var cur = Math.min(pmState.gi || 0, n - 1);
    function sync() {
      var i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); i = Math.max(0, Math.min(n - 1, i));
      if (i === cur && dots[i].classList.contains('on')) return;
      cur = i; pmState.gi = i;
      dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
      if (cnt) cnt.textContent = (i + 1) + ' / ' + n;
    }
    tr.addEventListener('scroll', function () { clearTimeout(tr._t); tr._t = setTimeout(sync, 60); }, { passive: true });
    if (cur) { tr.scrollLeft = cur * tr.clientWidth; dots.forEach(function (d, k) { d.classList.toggle('on', k === cur); }); if (cnt) cnt.textContent = (cur + 1) + ' / ' + n; }
  }
  /* lakmerge-20261009: варіант із власним фото (variants[i].photo) — галерея перемикається на це фото */
  function selectVariant(vi) {
    var p = byId[pmState.id]; pmState.vi = vi;
    var v = variantOf(p, vi), bv = typeof BASE === 'object' && BASE && BASE[p.id] && BASE[p.id].variants ? BASE[p.id].variants[vi] : null;
    var ph = (v && v.photo) || (bv && bv.photo);
    if (ph && /^ph:[\w-]{1,40}$/.test(ph)) { var dk = ph.slice(3) === 'main' ? p.id : p.id + '__' + ph.slice(3), g2 = galleryOf(p); for (var j = 0; j < g2.length; j++) if (g2[j].doc === dk) { pmState.gi = j; break; } } // 16.10: фото варіанта з адмінки (photos/{id}__{ключ})
    else if (ph) { var key = String(ph).split('?')[0], g = galleryOf(p); for (var i = 0; i < g.length; i++) if (g[i].src && String(g[i].src).split('?')[0] === key) { pmState.gi = i; break; } }
    renderProduct();
  }
  function galGo(to, rel) {
    var g = $('#pm [data-gal]'); if (!g) return;
    var tr = $('.gal__track', g), n = $$('.gal__it', g).length, w = tr.clientWidth;
    var i = Math.round(tr.scrollLeft / Math.max(1, w));
    var j = rel ? i + to : to; if (j < 0) j = n - 1; if (j >= n) j = 0;
    tr.scrollTo({ left: j * w, behavior: 'smooth' });
  }
  /* ---------- обертання 360° (03.10.2026) ----------
     p.spin = { dir: 'img/360/<id>/', frames: N, ext: 'webp' } — справжня серія кадрів (джерело — _work/spin_sources.json), кадри 01…NN.
     Кадри вантажаться лише після натискання «360°»: спершу кожен 4-й (можна крутити одразу), потім решта; показуємо найближчий готовий.
     Тягніть по горизонталі (миша / палець; вертикальний свайп лишається прокруткою), стрілки ←/→. Один м'який оберт-підказка
     після завантаження (без prefers-reduced-motion), зупиняється від першого дотику. */
  var PHOTO_IC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>';
  var SPIN_IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><ellipse cx="12" cy="12" rx="9.5" ry="3.6"/><path d="M12 3.2v1.6M12 19.2v1.6" opacity=".55"/><path d="M17.6 6.4l2.3.4-.6 2.2"/><path d="M19.9 6.8C18.2 5.1 15.3 4 12 4"/></svg>';
  function spinOf(p) {
    var b = p && (BASE[p.id] || p), s = b && b.spin;
    return s && typeof s.dir === 'string' && /^img\/360\/[\w-]+\/$/.test(s.dir) && s.frames > 7 && s.frames <= 120 ? s : null;
  }
  function spinSrc(s, i) { var n = String(i + 1); while (n.length < 2) n = '0' + n; return s.dir + n + '.' + (s.ext || 'webp') + (s.v ? '?v=' + s.v : ''); }
  /* 17.10.2026 (v2): плавне обертання. Спершу вантажимо всі кадри (смужка прогресу), далі один цикл requestAnimationFrame:
     позиція — дробовий кадр, на canvas малюємо два сусідні кадри з прозорістю (безперервний перехід, без різких стрибків);
     швидкість плавно розганяється / гальмує (s.auto: один оберт за s.period мс, типово 18000); перетягування — позиція м'яко
     йде за пальцем, після відпускання — інерція; через 3,5 с без дотику обертання плавно відновлюється. Без s.auto — один оберт-підказка. */
  var spin = null;
  function spinStop() {
    if (!spin) return;
    if (spin.raf) cancelAnimationFrame(spin.raf);
    clearTimeout(spin.rt);
    if (spin.auto) { pmState.spinCur = spin.pos; pmState.spinHold = spin.hold ? Date.now() + 3500 : 0; } // перемальовка (дані з Firestore, розмір) не скидає позицію і паузу
    spin.imgs.forEach(function (im) { im.onload = im.onerror = null; });
    if (spin.el && spin.el.parentNode) spin.el.parentNode.removeChild(spin.el);
    var box = $('#pm .pm__img'); if (box) box.classList.remove('is-spin');
    spin = null;
  }
  function spinMod(x, n) { return ((x % n) + n) % n; }
  function spinDraw() {
    var me = spin; if (!me || !me.ready) return;
    var n = me.n, p = spinMod(me.pos, n), i = Math.floor(p), j = (i + 1) % n, t = p - i;
    if (Math.abs(p - me.drawn) < 0.004) return;
    me.drawn = p;
    var cv = me.cv, cx = me.cx, a = me.imgs[i], b = me.imgs[j];
    if (cv.width !== a.naturalWidth) { cv.width = a.naturalWidth; cv.height = a.naturalHeight; }
    cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.drawImage(a, 0, 0);
    if (t > 0.002) { cx.globalAlpha = t; cx.drawImage(b, 0, 0); cx.globalAlpha = 1; }
    me.cur = Math.round(p) % n; me.el.setAttribute('data-frame', String(me.cur + 1));
  }
  function spinShow(i) { if (!spin) return; spin.drag = null; spin.goal = i; spin.vel = 0; } // клавіші: м'яко до кадру i
  function spinTick(t) {
    var me = spin; if (!me) return;
    var dt = me.last == null ? 16 : Math.min(64, t - me.last); me.last = t;
    if (me.ready) {
      if (me.drag && me.drag.on) { me.pos += (me.drag.goal - me.pos) * (1 - Math.exp(-dt / 55)); }
      else if (me.goal != null) { me.pos += (me.goal - me.pos) * (1 - Math.exp(-dt / 90)); if (Math.abs(me.goal - me.pos) < 0.01) { me.pos = me.goal; me.goal = null; } }
      else {
        var vt = me.hold || RM.matches ? 0 : me.auto ? me.n / me.per : (me.hintLeft > 0 ? me.n / 2600 : 0);
        me.vel += (vt - me.vel) * (1 - Math.exp(-dt / (Math.abs(vt) > Math.abs(me.vel) ? 700 : 380))); // розгін м'якший за гальмування
        me.pos += me.vel * dt;
        if (!me.auto && me.hintLeft > 0) me.hintLeft -= Math.abs(me.vel * dt);
      }
      spinDraw();
    }
    me.raf = requestAnimationFrame(spinTick);
  }
  function spinAutoOpen() { var p = byId[pmState.id], s = spinOf(p); if (s && pmState.spinOn) spinOpen(true); } // спершу завжди фото; 360° — лише після натискання «360°» (і зберігається при перемальовці)
  function spinOpen(auto) {
    var p = byId[pmState.id], s = spinOf(p), box = $('#pm .pm__img'); if (!s || !box) return;
    spinStop();
    var el = document.createElement('div');
    el.className = 'spin' + (s.auto ? ' spin--auto' : ''); el.tabIndex = 0;
    el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Обертання 360°: ' + p.name + '. Тягніть ліворуч або праворуч чи використовуйте стрілки');
    el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '359');
    el.innerHTML = '<canvas class="spin__f" role="img" aria-label="' + esc(p.name) + ' — обертання 360°" width="800" height="800"></canvas>' +
      '<span class="spin__bar" aria-hidden="true"><i></i></span>' +
      '<span class="spin__hint" aria-hidden="true">' + SPIN_IC + 'Потягніть, щоб обернути</span>' +
      '<button class="spin__x" type="button" data-spin-close aria-label="Повернутися до фото товару">' + PHOTO_IC + '<span>Фото</span></button>';
    box.appendChild(el); box.classList.add('is-spin');
    var cv = $('.spin__f', el);
    spin = { el: el, cv: cv, cx: cv.getContext && cv.getContext('2d'), s: s, n: s.frames, auto: !!s.auto, per: Number(s.period) || 18000,
      pos: auto && pmState.spinCur ? pmState.spinCur : 0, vel: 0, goal: null, drawn: -1, cur: 0, imgs: [], loaded: 0, ready: false, drag: null, hold: false, rt: 0, raf: 0, last: null, hintLeft: s.auto ? 0 : s.frames };
    if (!spin.cx) { spinStop(); return; }
    var me = spin, bar = $('.spin__bar i', el);
    if (me.auto) { var hold = (pmState.spinHold || 0) - Date.now(); if (hold > 0) { me.hold = true; el.classList.add('is-used'); me.rt = setTimeout(function () { if (me === spin && !me.drag) me.hold = false; }, hold); } }
    for (var i = 0; i < s.frames; i++) (function (i) { // усі кадри — до старту обертання
      var im = new Image(); im.decoding = 'async';
      im.onload = im.onerror = function () {
        if (me !== spin) return;
        me.loaded++; bar.style.transform = 'scaleX(' + (me.loaded / me.n) + ')';
        if (i === 0 && !me.ready) { me.cx.fillStyle = '#fff'; me.cx.fillRect(0, 0, cv.width, cv.height); cv.width = im.naturalWidth || 800; cv.height = im.naturalHeight || 800; me.cx.drawImage(im, 0, 0); }
        if (me.loaded >= me.n) { me.ready = true; el.classList.add('is-ready'); me.drawn = -1; spinDraw(); }
      };
      me.imgs[i] = im; im.src = spinSrc(s, i);
    })(i);
    me.raf = requestAnimationFrame(spinTick);
    el.addEventListener('pointerdown', spinDown);
    el.addEventListener('pointermove', spinMove);
    el.addEventListener('pointerup', spinUp);
    el.addEventListener('pointercancel', spinUp);
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); spinTouch(); spinShow(Math.round(spin.pos) + (e.key === 'ArrowLeft' ? -1 : 1) * Math.max(1, Math.round(spin.n / 36))); spinAria(); spinResume(); }
    });
    if (!auto) { try { el.focus({ preventScroll: true }); } catch (x) {} track('360/' + p.id, '360°: ' + p.name); }
  }
  function spinAria() { if (spin) spin.el.setAttribute('aria-valuenow', String(Math.round(spinMod(spin.pos, spin.n) * 360 / spin.n))); }
  function spinTouch() { if (!spin) return; spin.hold = true; spin.hintLeft = 0; clearTimeout(spin.rt); spin.el.classList.add('is-used'); }
  function spinResume() { if (!spin) return; clearTimeout(spin.rt); var me = spin; if (!me.auto) return; me.rt = setTimeout(function () { if (me === spin && !me.drag) me.hold = false; }, 3500); }
  function spinDown(e) {
    if (!spin || e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    spinTouch(); spin.goal = null;
    spin.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, f: spin.pos, goal: spin.pos, on: e.pointerType === 'mouse', lx: e.clientX, lt: performance.now(), v: 0 };
    if (e.pointerType === 'mouse') { try { spin.el.setPointerCapture(e.pointerId); } catch (x) {} spin.el.classList.add('is-drag'); spin.vel = 0; }
  }
  function spinMove(e) {
    var d = spin && spin.drag; if (!d || d.id !== e.pointerId) return;
    var dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on) { // палець: обертаємо лише після явно горизонтального руху, інакше — прокрутка сторінки
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { spin.drag = null; spinResume(); return; }
      d.on = true; spin.vel = 0; try { spin.el.setPointerCapture(e.pointerId); } catch (x) {} spin.el.classList.add('is-drag');
    }
    var w = spin.el.clientWidth || 300, k = spin.n / (w * 1.1), now = performance.now(), ddt = Math.max(1, now - d.lt);
    d.v = d.v * 0.6 + (-(e.clientX - d.lx) * k / ddt) * 0.4; d.lx = e.clientX; d.lt = now;
    d.goal = d.f - dx * k; // праворуч — проти годинникової
  }
  function spinUp(e) {
    var d = spin && spin.drag; if (!d || d.id !== e.pointerId) return;
    if (d.on) { var iv = performance.now() - d.lt < 80 ? Math.max(-0.02, Math.min(0.02, d.v)) : 0; if (Math.abs(iv) > 0.002) spin.vel = iv; else { spin.vel = 0; spin.goal = d.goal; } } // інерція після відпускання або м'яка зупинка під пальцем
    spin.drag = null; spin.el.classList.remove('is-drag'); spinAria(); spinResume();
  }
  /* ---------- повноекранний перегляд фото з зумом (03.10.2026) ----------
     Тап по головному фото в картці товару → темний лайтбокс: свайп між фото галереї, лічильник «1 / 3»,
     pinch-zoom і подвійний тап (мобільний), колесо / клік (ПК), перетягування при зумі, ✕ / Esc / «Назад».
     «Назад» на Android закриває перегляд, а не сайт: при відкритті — history.pushState({alexbesLb}), закриття — history.back().
     Фото — найкраща доступна якість: p.photo_full (якщо колись з'явиться) або те саме фото / фото з Firestore. */
  var LB_MAX = 5, LB_DBL = 2.5;
  var lb = { el: null, open: false, pushed: false, p: null, n: 0, i: 0, s: 1, tx: 0, ty: 0, ptr: {}, g: null, lastTap: null, wheelT: 0, back: null };
  function lbIsOpen() { return lb.open; }
  function lbSrcAttrs(p, g) {
    if (g && g.src && p.photo_full && (g.src === p.photo || (BASE[p.id] && g.src === BASE[p.id].photo))) return 'src="' + esc(p.photo_full) + '"';
    return imgAttrs(p, g);
  }
  function lbBuild() {
    if (lb.el) return lb.el;
    var el = document.createElement('div');
    el.className = 'lb'; el.id = 'lb'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Перегляд фото');
    document.body.appendChild(el);
    el.addEventListener('pointerdown', lbDown);
    el.addEventListener('pointermove', lbMove);
    el.addEventListener('pointerup', lbUp);
    el.addEventListener('pointercancel', lbUp);
    el.addEventListener('lostpointercapture', lbUp);
    el.addEventListener('wheel', lbWheel, { passive: false });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('keydown', function (e) { // фокус не виходить з перегляду
      if (e.key !== 'Tab') return;
      var f = $$('button:not([hidden])', el); if (!f.length) return;
      var k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    });
    lb.el = el;
    return el;
  }
  function lbOpen(i) {
    var p = byId[pmState.id]; if (!p) return;
    var g = galleryOf(p);
    if (!g.length || (g.length === 1 && g[0].src && p.photo_is_placeholder)) return;
    var el = lbBuild(), n = g.length;
    lb.p = p; lb.n = n; lb.i = Math.max(0, Math.min(n - 1, i || 0)); lb.s = 1; lb.tx = lb.ty = 0; lb.ptr = {}; lb.g = null; lb.lastTap = null;
    lb.back = document.activeElement;
    el.innerHTML = '<div class="lb__track">' + g.map(function (x, k) {
        return '<div class="lb__sl"><img class="lb__img" ' + lbSrcAttrs(p, x) + ' alt="' + esc(p.name) + (n > 1 ? ' — фото ' + (k + 1) : '') + '" draggable="false" decoding="async"></div>';
      }).join('') + '</div>' +
      '<div class="lb__top"><span class="lb__cnt" aria-live="polite"' + (n > 1 ? '' : ' hidden') + '></span>' +
      '<button class="lb__x" type="button" data-lb-close aria-label="Закрити перегляд">✕</button></div>' +
      (n > 1 ? '<button class="lb__nav lb__nav--p" type="button" data-lb-step="-1" aria-label="Попереднє фото">‹</button>' +
               '<button class="lb__nav lb__nav--n" type="button" data-lb-step="1" aria-label="Наступне фото">›</button>' : '') +
      '<p class="lb__hint">' + (matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Колесо або клік — зум · перетягуйте для огляду' : 'Два пальці або подвійний тап — зум') + '</p>';
    el.hidden = false; lb.open = true;
    document.documentElement.classList.add('lb-on');
    lbPos(true); lbApply(true);
    fillPhotos();
    try { history.pushState({ alexbesLb: 1 }, '', location.href); lb.pushed = true; } catch (e) { lb.pushed = false; }
    var x = $('.lb__x', el); if (x) x.focus({ preventScroll: true });
    track('фото/' + p.id, 'Фото на весь екран: ' + p.name);
    uxHook('lbOpen', p);
  }
  function lbHide() {
    if (!lb.open) return;
    lb.open = false; lb.pushed = false; lb.ptr = {}; lb.g = null;
    lb.el.hidden = true; lb.el.innerHTML = '';
    document.documentElement.classList.remove('lb-on');
    var tr = $('#pm [data-gal] .gal__track'); // модальна галерея — на тому ж фото, що й у перегляді
    if (tr && lb.p && lb.p.id === pmState.id) { pmState.gi = lb.i; tr.scrollLeft = lb.i * tr.clientWidth; }
    if (lb.back && lb.back.focus && lb.back.isConnected) lb.back.focus({ preventScroll: true });
  }
  function lbClose() {
    if (!lb.open) return;
    if (lb.pushed && history.state && history.state.alexbesLb) { history.back(); return; } // popstate → lbHide()
    lbHide();
  }
  window.addEventListener('popstate', function () { if (lb.open && !(history.state && history.state.alexbesLb)) lbHide(); });
  function lbSlide() { return lb.el ? $$('.lb__sl', lb.el)[lb.i] : null; }
  function lbImg() { var s = lbSlide(); return s ? $('.lb__img', s) : null; }
  function lbPos(instant, dx) { // стрічка фото: зсув на поточне фото (+ dx під пальцем)
    var tr = $('.lb__track', lb.el); if (!tr) return;
    tr.classList.toggle('is-drag', !!instant);
    tr.style.transform = 'translate3d(calc(' + (-lb.i * 100) + '% + ' + (dx || 0) + 'px),0,0)';
    var c = $('.lb__cnt', lb.el); if (c) c.textContent = (lb.i + 1) + ' / ' + lb.n;
    lb.el.classList.toggle('is-zoom', lb.s > 1.01);
    uxHook('lbPos', lb.i);
  }
  function lbClamp() {
    var im = lbImg(), sl = lbSlide(); if (!im || !sl) return;
    var mx = Math.max(0, (im.offsetWidth * lb.s - sl.clientWidth) / 2), my = Math.max(0, (im.offsetHeight * lb.s - sl.clientHeight) / 2);
    lb.tx = Math.max(-mx, Math.min(mx, lb.tx)); lb.ty = Math.max(-my, Math.min(my, lb.ty));
  }
  function lbApply(instant) {
    var im = lbImg(); if (!im) return;
    im.classList.toggle('is-anim', !instant);
    im.style.transform = 'translate3d(' + lb.tx + 'px,' + lb.ty + 'px,0) scale(' + lb.s + ')';
    lb.el.classList.toggle('is-zoom', lb.s > 1.01);
  }
  function lbPoint(cx, cy) { var r = lbSlide().getBoundingClientRect(); return { x: cx - r.left - r.width / 2, y: cy - r.top - r.height / 2 }; } // від центру слайда
  function lbZoomTo(s, cx, cy, instant) { // зум навколо точки екрана (cx, cy)
    s = Math.max(1, Math.min(LB_MAX, s));
    var pt = lbPoint(cx, cy), k = s / lb.s;
    lb.tx = pt.x - (pt.x - lb.tx) * k; lb.ty = pt.y - (pt.y - lb.ty) * k; lb.s = s;
    if (s <= 1.01) { lb.s = 1; lb.tx = lb.ty = 0; }
    lbClamp(); lbApply(instant);
  }
  function lbReset(instant) { lb.s = 1; lb.tx = lb.ty = 0; lbApply(instant); }
  function lbGo(to, rel) {
    if (!lb.open || lb.n < 2) return;
    var j = rel ? lb.i + to : to; if (j < 0) j = lb.n - 1; if (j >= lb.n) j = 0;
    if (j === lb.i) return;
    lbReset(true); lb.i = j; lbReset(true); lbPos(false);
  }
  function lbToggleZoom(cx, cy) { if (lb.s > 1.01) lbReset(false); else lbZoomTo(LB_DBL, cx, cy, false); }
  function lbPts() { return Object.keys(lb.ptr).map(function (k) { return lb.ptr[k]; }); }
  function lbDown(e) {
    if (e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    lb.ptr[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { lb.el.setPointerCapture(e.pointerId); } catch (x) {}
    var pts = lbPts();
    if (pts.length === 1) lb.g = { mode: 'one', x0: e.clientX, y0: e.clientY, tx0: lb.tx, ty0: lb.ty, t0: Date.now(), moved: false, type: e.pointerType, dir: null };
    else if (pts.length === 2) {
      var a = pts[0], b = pts[1];
      lb.g = { mode: 'pinch', d0: Math.hypot(b.x - a.x, b.y - a.y) || 1, s0: lb.s, m0: lbPoint((a.x + b.x) / 2, (a.y + b.y) / 2), tx0: lb.tx, ty0: lb.ty, moved: true };
      lbPos(true, 0);
    }
  }
  function lbMove(e) {
    var pt = lb.ptr[e.pointerId], g = lb.g; if (!pt || !g) return;
    pt.x = e.clientX; pt.y = e.clientY;
    if (g.mode === 'pinch') {
      var pts = lbPts(); if (pts.length < 2) return;
      var a = pts[0], b = pts[1], s = Math.max(1, Math.min(LB_MAX, g.s0 * Math.hypot(b.x - a.x, b.y - a.y) / g.d0));
      var m = lbPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      lb.s = s; lb.tx = m.x - (g.m0.x - g.tx0) * s / g.s0; lb.ty = m.y - (g.m0.y - g.ty0) * s / g.s0;
      lbClamp(); lbApply(true);
      return;
    }
    var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.moved && Math.abs(dx) + Math.abs(dy) > 8) g.moved = true;
    if (!g.moved) return;
    if (lb.s > 1.01) { lb.tx = g.tx0 + dx; lb.ty = g.ty0 + dy; lbClamp(); lbApply(true); return; } // перетягування зумованого фото
    if (!g.dir) g.dir = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    if (g.dir === 'x' && lb.n > 1) {
      var edge = (lb.i === 0 && dx > 0) || (lb.i === lb.n - 1 && dx < 0);
      lbPos(true, edge ? dx * 0.35 : dx);
    }
  }
  function lbUp(e) {
    var g = lb.g; if (!lb.ptr[e.pointerId]) return;
    delete lb.ptr[e.pointerId];
    var left = lbPts();
    if (!g) return;
    if (g.mode === 'pinch') {
      if (left.length === 1) { var r = left[0]; lb.g = { mode: 'one', x0: r.x, y0: r.y, tx0: lb.tx, ty0: lb.ty, t0: Date.now(), moved: true, type: e.pointerType, dir: null }; }
      else lb.g = null;
      if (lb.s <= 1.02) lbReset(false);
      return;
    }
    lb.g = null;
    if (e.type !== 'pointerup') { lbPos(false); return; }
    var dx = e.clientX - g.x0, dt = Date.now() - g.t0;
    if (!g.moved) { // тап / клік
      if (g.type === 'mouse') { lbToggleZoom(e.clientX, e.clientY); return; }
      var lt = lb.lastTap, now = Date.now();
      if (lt && now - lt.t < 320 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 30) { lb.lastTap = null; lbToggleZoom(e.clientX, e.clientY); }
      else lb.lastTap = { t: now, x: e.clientX, y: e.clientY };
      return;
    }
    if (lb.s > 1.01 || g.dir !== 'x' || lb.n < 2) { lbPos(false); return; }
    var w = lb.el.clientWidth || 1;
    if (dx < -w * 0.18 || (dx < -40 && dt < 300)) { if (lb.i < lb.n - 1) { lb.i++; lbReset(true); } }
    else if (dx > w * 0.18 || (dx > 40 && dt < 300)) { if (lb.i > 0) { lb.i--; lbReset(true); } }
    lbPos(false);
  }
  function lbWheel(e) {
    if (!lb.open || e.target.closest('button')) return;
    e.preventDefault();
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    lbZoomTo(lb.s * Math.exp(-dy * 0.0025), e.clientX, e.clientY, true);
  }
  window.addEventListener('resize', function () { if (lb.open) { lbReset(true); lbPos(true); } });
  function pmGalIndex() {
    var tr = $('#pm [data-gal] .gal__track'); if (!tr) return 0;
    return Math.max(0, Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)));
  }
  /* ---------- «🧰 Разом з цим купують» у картці товару (03.10.2026) ----------
     УСІ ПРАВИЛА — тут, у RELATED_RULES. Спрацьовує ПЕРШЕ правило (за порядком ключів), чий `when` підходить до товару.
       when:  { cats: [категорії], re: RegExp по «назва + код + опис» }            — обидві умови необов'язкові
       picks: [група, …] — група кандидатів:
         cats      — у яких категоріях шукати (без cats — у всіх)
         re / not  — RegExp, що МАЄ / НЕ МАЄ збігатися з «назва + код» кандидата
         max       — скільки взяти з групи (за замовчуванням 2)
         brandLock — кандидат з брендом у назві (Meiji, SATA, NTools…) лише до товару того ж бренду (бачки, дюзи)
         sameSeries— лише та сама серія Palinal (223 / 923 / 873…) або код кандидата згаданий в описі товару
         srcRe / srcNot — група застосовується, лише якщо товар-джерело (назва + опис) збігається / не збігається
         ifEmpty   — назва іншої групи (label): ця група лише тоді, коли та нічого не дала
     Нічого не вигадуємо: лише реальні товари каталогу (PRODUCTS після applyRemote — приховані вже прибрані),
     без «Немає в наявності» і без самого товару. Позначки ХІТ / Акція / Новинка — першими; далі «В наявності», далі решта.
     Набралось менше REL_MIN — добираємо товари в наявності з тієї ж категорії. */
  var REL_MIN = 4, REL_MAX = 8;
  var GUN_ANY = { cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'], not: /ґрунтовоч|міні|spot|0\.8/i, max: 1 };
  var HARDENER_NOT = /primer|ґрунт|шпакл|емаль|фарба|лак\b/i; // «Wash Primer … + затверджувач 009» — це ґрунт, а не затверджувач
  var RELATED_RULES = {
    gun: { when: { cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'] }, picks: [
      { label: 'дюзи', cats: ['acc'], re: /дюз|nozzle/i, brandLock: true, max: 1 },
      { label: 'фільтри / сита', re: /фільтр|ситечк|\bсито\b|strainer/i, max: 1 },
      { label: 'бачки / PPS', cats: ['acc'], re: /бач|pps/i, brandLock: true, max: 2 },
      { label: 'регулятори / манометри', cats: ['acc'], re: /манометр|регулятор/i, max: 2 },
      { label: 'миття пістолета', cats: ['savex', 'rozch', 'tools'], re: /gun\s*cleaner|миття\s+обладнання/i, max: 1 },
      { label: 'розчинник Palinal', cats: ['rozch'], re: /стандартний розчинник/i, not: /5\s*л/i, max: 1 },
      { label: 'розчинник Savex', cats: ['savex'], re: /розчинник/i, not: /металік|economy/i, max: 1 }
    ] },
    lak: { when: { cats: ['lak'] }, picks: [
      { label: 'затверджувач серії', re: /затверджувач|hardener/i, not: HARDENER_NOT, sameSeries: true, max: 2 },
      { label: 'затверджувач Palinal', re: /затверджувач|hardener/i, not: HARDENER_NOT, ifEmpty: 'затверджувач серії', max: 1 },
      { label: 'розчинник серії', cats: ['rozch'], re: /розчинник|thinner/i, sameSeries: true, max: 2, srcNot: /без (?:додавання )?розчинник/i },
      { label: 'розчинник Palinal', cats: ['rozch'], re: /^Palinal 075\.00\d0\b/i, not: /5\s*л/i, ifEmpty: 'розчинник серії', max: 2, srcNot: /без (?:додавання )?розчинник/i },
      { label: 'добавки для лаку', cats: ['rozch'], re: /955 BLEND|958\.1000M/i, max: 2 },
      Object.assign({ label: 'фарбопульт' }, GUN_ANY)
    ] },
    'grunt-epoxy': { when: { cats: ['grunt'], re: /епокс|epoxy|881\./i }, picks: [
      { label: 'розчинник для епоксиду', cats: ['rozch'], re: /^Palinal 077\b/i, max: 2 },
      { label: 'абразиви', cats: ['abraz'], re: /шліф|абразив|наждач|диск|purple|cubitron|smirdex|siawat|siaair/i, max: 2 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 },
      { label: 'ґрунтовий фарбопульт', cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'], re: /ґрунтовоч/i, max: 1 }
    ] },
    'grunt-hydro': { when: { cats: ['grunt'], re: /hydropal/i }, picks: [
      { label: 'водний знежирювач Hydropal', cats: ['rozch'], re: /hydropal/i, max: 1 },
      { label: 'абразиви', cats: ['abraz'], re: /шліф|абразив|наждач|диск|purple|cubitron|smirdex|siawat|siaair/i, max: 2 },
      { label: 'ґрунтовий фарбопульт', cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'], re: /ґрунтовоч/i, max: 1 }
    ] },
    'grunt-plastic': { when: { cats: ['grunt'], re: /пластик/i }, picks: [
      { label: 'антистатик', cats: ['tools', 'abraz', 'chem'], re: /антистатич/i, max: 1 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 2 },
      { label: 'абразиви', cats: ['abraz'], re: /шліф|абразив|наждач|диск|purple|cubitron|smirdex|siawat|siaair/i, max: 2 }
    ] },
    grunt: { when: { cats: ['grunt'] }, picks: [
      { label: 'затверджувач серії', re: /затверджувач|hardener/i, not: HARDENER_NOT, sameSeries: true, max: 1 },
      { label: 'розчинник Palinal', cats: ['rozch'], re: /^Palinal 075\.00\d0\b/i, not: /5\s*л/i, max: 2, srcNot: /wash primer|868\./i },
      { label: 'абразиви', cats: ['abraz'], re: /шліф|абразив|наждач|диск|purple|cubitron|smirdex|siawat|siaair/i, max: 2 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 },
      { label: 'ґрунтовий фарбопульт', cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'], re: /ґрунтовоч/i, max: 1 }
    ] },
    emal2k: { when: { cats: ['emal2k'] }, picks: [ // опис 075: «для 2K акрил-поліуретанових емалей, лаків і ґрунтів»
      { label: 'розчинник Palinal', cats: ['rozch'], re: /^Palinal 075\.00\d0\b/i, not: /5\s*л/i, max: 2 },
      { label: 'перехід по блиску', cats: ['rozch'], re: /955 BLEND/i, max: 1 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 },
      Object.assign({ label: 'фарбопульт' }, GUN_ANY)
    ] },
    baza: { when: { cats: ['baza'] }, picks: [ // опис бази: «Наноситься під 2K лак»
      { label: 'лак', cats: ['lak'], not: /5\s*л|мат/i, max: 2 },
      { label: 'перехід по металіку', cats: ['rozch'], re: /900\.FIX1|074\.DS/i, srcRe: /\bMET\b|металік/i, max: 2 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 },
      Object.assign({ label: 'фарбопульт' }, GUN_ANY)
    ] },
    acc: { when: { cats: ['acc'] }, picks: [ // манометри, бачки, PPS, дюзи → інші аксесуари + фарбопульти (бачок/дюза Meiji — лише до Meiji)
      { label: 'аксесуари', cats: ['acc'], max: 3 },
      { label: 'фарбопульти', cats: ['meiji', 'sata', 'china', 'tuba', 'guns2'], not: /ґрунтовоч|міні|spot|0\.8/i, brandLock: true, max: 2 }
    ] },
    // 23.10.2026: абразиви → бруски / інтерфейси / підошви; полірування → круги й пасти
    abraz: { when: { cats: ['abraz'] }, picks: [
      { label: 'бруски й підошви', cats: ['abraz'], re: /брус|рубан|підошв|інтерфейс|тарілк|frame|block|plate/i, not: /паст|paste|tack/i, max: 3 },
      { label: 'інші абразиви', cats: ['abraz'], re: /диск|рулон|папір|purple|cubitron|smirdex|siawat|siaair|губк|sponge|scotch|trizact/i, max: 2 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 },
      { label: 'липка серветка', cats: ['abraz', 'mask', 'polish'], re: /tack|липк|пилозбір/i, max: 1 }
    ] },
    'polish-pad': { when: { cats: ['polish'], re: /\bpads?\b|круг|подушк/i }, picks: [
      { label: 'пасти', cats: ['polish'], re: /паст|compound|polish|cut|glaze|finish|farecla/i, not: /\bpads?\b|круг/i, max: 3 },
      { label: 'полірувальні круги', cats: ['polish'], re: /pads?|круг|подушк/i, not: /паст|tack/i, max: 2 },
      { label: 'мікрофібра', cats: ['cloth'], max: 1 }
    ] },
    polish: { when: { cats: ['polish'], re: /паст|compound|polish|cut|glaze|finish|g10|g6|g3|g360|wax|віск/i }, picks: [
      { label: 'полірувальні круги', cats: ['polish'], re: /pads?|круг|подушк/i, not: /паст|tack/i, max: 3 },
      { label: 'пасти', cats: ['polish'], re: /паст|compound|polish|cut|glaze|finish|farecla/i, not: /\bpads?\b|круг/i, max: 2 },
      { label: 'мікрофібра', cats: ['cloth'], max: 1 }
    ] },
    shpak: { when: { cats: ['shpak'] }, picks: [
      { label: 'абразиви', cats: ['abraz'], re: /шліф|абразив|наждач|диск|purple|cubitron|smirdex|siawat|siaair/i, max: 2 },
      { label: 'знежирювач', cats: ['rozch', 'savex'], re: /знежирювач|антисилікон/i, not: /добавк|additive|hydropal/i, max: 1 }
    ] }
  };
  var REL_BRANDS = /\b(meiji|sata|ntools|devilbiss|iwata|3m)\b/i;
  function relBrand(p) { var m = String(p.name || '').match(REL_BRANDS) || String(p.brand || '').match(REL_BRANDS); return m ? m[1].toLowerCase() : ''; }
  function relSeries(p) { var m = String(p.name || '').match(/\b(\d{3})(?=[.\s])/); return m ? m[1] : ''; }
  function relCodes(p) { return (String(p.name || '') + ' ' + String(p.code || '')).match(/\b\d{3}\.[A-Z0-9]{2,}/gi) || []; }
  function relOut(p) { return /немає/i.test(p.in_stock || ''); }
  function relRank(p) { return (/^в наявності/i.test(p.in_stock || '') && hasPrice(p) ? 0 : 2) + (promoOf(p) ? 0 : 1); } // 23.10: спершу в наявності з ціною // 0 — позначка + в наявності … 3 — без позначки, наявність уточнюйте / у дорозі
  function relRuleOf(p) {
    var txt = p.name + ' ' + (p.code || '') + ' ' + (p.description || '');
    for (var k in RELATED_RULES) {
      var w = RELATED_RULES[k].when || {};
      if (w.cats && !inCats(p, w.cats)) continue;
      if (w.re && !w.re.test(txt)) continue;
      return k;
    }
    return null;
  }
  function relatedOf(p) {
    var used = {}; used[p.id] = 1;
    var pos = {}; PRODUCTS.forEach(function (x, i) { pos[x.id] = i; });
    var srcTxt = p.name + ' ' + (p.description || ''), srcFlat = srcTxt.replace(/\s+/g, '').toUpperCase();
    var ok = function (x) { return !used[x.id] && !relOut(x) && !x.hidden; };
    var byRank = function (a, b) { return relRank(a) - relRank(b) || pos[a.id] - pos[b.id]; };
    var rk = relRuleOf(p), rule = rk && RELATED_RULES[rk], groups = [], got = {};
    (rule ? rule.picks : []).forEach(function (gp) {
      if (gp.srcRe && !gp.srcRe.test(srcTxt)) return;
      if (gp.srcNot && gp.srcNot.test(srcTxt)) return;
      if (gp.ifEmpty && got[gp.ifEmpty]) return;
      var b = relBrand(p), s = relSeries(p);
      var list = PRODUCTS.filter(function (x) {
        if (!ok(x) || (gp.cats && !inCats(x, gp.cats))) return false;
        var t = x.name + ' ' + (x.code || '');
        if (gp.re && !gp.re.test(t)) return false;
        if (gp.not && gp.not.test(t)) return false;
        if (gp.brandLock && relBrand(x) && relBrand(x) !== b) return false;
        if (gp.sameSeries && !((s && relSeries(x) === s) || relCodes(x).some(function (c) { return srcFlat.indexOf(c.toUpperCase()) >= 0; }))) return false;
        return true;
      }).sort(byRank).slice(0, gp.max || 2);
      got[gp.label] = list.length;
      groups.push(list);
    });
    var out = [], more = true;
    for (var r = 0; more && out.length < REL_MAX; r++) { // по одному з кожної групи по колу — щоб було різноманітно
      more = false;
      groups.forEach(function (l) { if (l[r]) { more = true; if (!used[l[r].id] && out.length < REL_MAX) { used[l[r].id] = 1; out.push(l[r]); } } });
    }
    if (out.length < REL_MIN) {
      PRODUCTS.filter(function (x) { return x.category === p.category && ok(x) && hasPrice(x); }).sort(byRank)
        .slice(0, REL_MIN - out.length).forEach(function (x) { used[x.id] = 1; out.push(x); });
    }
    out.forEach(function (x, i) { x._ri = i; });
    out.sort(function (a, b) { return relRank(a) - relRank(b) || a._ri - b._ri; });
    return out;
  }
  function relatedHTML(p) {
    var list = relatedOf(p); if (list.length < 2) return '';
    return '<section class="rel" aria-labelledby="rel-ttl"><p class="rel__ttl" id="rel-ttl"><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="m7.5 4.27 9 5.15"/></svg> Разом з цим купують</p>' +
      '<ul class="rel__list">' + list.map(function (x) {
        var pr = unitPrice(x, 0), po = unitOld(x, 0), lb = x.variants && x.variants.length > 1 ? unitLabel(x, 0) : '', pm = promoText(x);
        var sh = seoHref(x); // 17.12.2026 (GB-57): <a href="/p/<id>/"> замість <button>, alt з назвою
        return '<li class="rel__it">' + (sh ? '<a class="rel__open" href="' + sh + '"' : '<button class="rel__open" type="button"') + ' data-open="' + esc(x.id) + '" aria-label="Відкрити: ' + esc(x.name) + '">' +
          '<span class="rel__img"><img ' + mainImg(x, SZ_SM) + ' alt="' + esc(x.name) + '" loading="lazy" decoding="async" width="200" height="200">' + (pm ? '<span class="rel__tag">' + esc(pm) + '</span>' : '') + '</span>' +
          '<span class="rel__nm">' + esc(x.name) + '</span>' +
          '<span class="rel__pr">' + (pr != null ? uah(pr) + (po != null ? ' <s class="rel__old">' + uah(po) + '</s>' : '') + (lb ? ' <small>· ' + esc(uahText(lb)) + '</small>' : '') : '<small>Ціну уточнюйте</small>') + '</span>' + (sh ? '</a>' : '</button>') +
          '<button class="rel__add" type="button" data-radd="' + esc(x.id) + '">В кошик</button></li>';
      }).join('') + '</ul></section>';
  }
  /* ---------- 24.12.2026: Meiji FINER-CORE — комплектація (1.3 HVLP / 1.3 SP / 1.5 SP) + додатки «Так / Ні» ----------
     Номери варіантів (vi) у даних НЕ змінюються: 0 = 1.3 SP, 1 = 1.3 HVLP, 2 = 1.5 SP, 3 = 1.5 HVLP (старі кошики/замовлення).
     Варіант шукаємо за підписом; якщо підписи в адмінці змінено — показуємо старий вибір. 1.5 HVLP у виборі не пропонується. */
  var FC_ID = 'meiji-finer-core';
  var FC_HVLP_ASK = false; // «наявність уточнюйте» біля 1.3 HVLP — поставити false, коли Alex підтвердить наявність
  var FC_GUN_PHOTO = 'img/p/meiji-finer-core-2.webp?v=20261017g';
  var FC_OPTS = [
    { key: '13h', t: '1.3 HVLP', s: 'базовий', ask: true },
    { key: '13s', t: '1.3 SP', s: 'універсал' },
    { key: '15s', t: '1.5 SP', s: 'лаковий' }
  ];
  var FC_ACC = [
    { id: 'meiji-cup', t: 'Бачок' },
    { id: 'pps-adapter', t: 'PPS перехідник' },
    { id: 'meiji-mard', t: 'Манометр електронний' },
    { id: 'meiji-mar', t: 'Манометр механічний' }
  ];
  function fcViByKey(p, key) {
    var vs = (p && p.variants) || [];
    for (var i = 0; i < vs.length; i++) {
      var l = String((vs[i] && vs[i].label) || '');
      var d13 = /1[.,]3/.test(l), d15 = /1[.,]5/.test(l), hv = /HVLP/i.test(l), sp = /\bSP\b/i.test(l);
      if (key === '13h' && d13 && hv) return i;
      if (key === '13s' && d13 && sp && !hv) return i;
      if (key === '15s' && d15 && sp && !hv) return i;
      if (key === '15h' && d15 && hv) return i;
    }
    return -1;
  }
  function fcOn(p) {
    if (!p || p.id !== FC_ID || !p.variants || p.variants.length < 3) return false;
    return fcViByKey(p, '13h') >= 0 && fcViByKey(p, '13s') >= 0 && fcViByKey(p, '15s') >= 0;
  }
  function fcKeyOfVi(p, vi) {
    for (var i = 0; i < FC_OPTS.length; i++) if (fcViByKey(p, FC_OPTS[i].key) === vi) return FC_OPTS[i].key;
    return null;
  }
  function fcLabel(p, vi) { // людський підпис варіанта для «Обрано», кошика, замовлення
    if (!p || p.id !== FC_ID) return null;
    var k = fcKeyOfVi(p, vi); if (!k) return null;
    var o = FC_OPTS.filter(function (x) { return x.key === k; })[0];
    return o.t + ' · ' + o.s;
  }
  function fcAccOk(id) { var a = byId[id]; return !!(a && !a.hidden && !/немає/i.test(a.in_stock || '') && a.price_eur != null); }
  function fcAccSel() { // вибрані доступні додатки
    if (!pmState || pmState.id !== FC_ID || !fcOn(byId[FC_ID])) return [];
    var s = pmState.fcAcc || {};
    return FC_ACC.filter(function (a) { return s[a.id] && fcAccOk(a.id); });
  }
  function fcAccSumUah(list) { return list.reduce(function (s, a) { return s + toUah(byId[a.id].price_eur); }, 0); }
  function fcTotalUah() { // ціна вибраного варіанта + додатки (за 1 комплект)
    var p = byId[FC_ID], up = unitPrice(p, pmState.vi);
    if (up == null) return null;
    return toUah(up) + fcAccSumUah(fcAccSel());
  }
  function fcAccSumUahIds(ids) { return ids.reduce(function (s, x) { return s + toUah(byId[x].price_eur); }, 0); }
  function fcImg(src) { return '<span class="fc__ph"><img src="' + esc(src) + '" alt="" width="52" height="52" loading="lazy" decoding="async"></span>'; }
  function fcPhotoOf(a) { var g = galleryOf(a)[0]; return (g && g.src) || a.photo || ''; }
  function fcPickerHTML(p) {
    var sel = fcAccSel(), accU = fcAccSumUah(sel);
    var curKey = fcKeyOfVi(p, pmState.vi);
    var h = '<div class="fc" data-fc><div class="vars__t">Комплектація</div><div class="fc__opts" role="radiogroup" aria-label="Комплектація">';
    FC_OPTS.forEach(function (o) {
      var vi = fcViByKey(p, o.key), on = curKey === o.key;
      h += '<button type="button" class="fc__o' + (on ? ' on' : '') + '" data-var="' + vi + '" role="radio" aria-checked="' + on + '">' +
        fcImg(FC_GUN_PHOTO) +
        '<span class="fc__tx"><b>' + o.t + '</b><span class="fc__sub">' + o.s + '</span>' + (o.ask && FC_HVLP_ASK ? '<span class="fc__ask">наявність уточнюйте</span>' : '') + '</span>' +
        '<span class="fc__dot" aria-hidden="true"></span></button>';
    });
    h += '</div>';
    if (!curKey && pmState.vi >= 0) { var ov = variantOf(p, pmState.vi); h += '<p class="fc__old muted small">Цієї комплектації (' + esc(uahText((ov && ov.label) || '')) + ') більше немає у виборі — оберіть одну з трьох.</p>'; }
    h += '<div class="fc__at">Додатково</div><div class="fc__accs">';
    FC_ACC.forEach(function (a) {
      var ap = byId[a.id], ok = fcAccOk(a.id), on = ok && sel.indexOf(a) >= 0;
      var ph = ap ? fcPhotoOf(ap) : '';
      h += '<div class="fc__a' + (on ? ' on' : '') + (ok ? '' : ' fc__a--off') + '">' + (ph ? fcImg(ph) : '<span class="fc__ph"></span>') +
        '<span class="fc__tx"><b>' + a.t + '</b><span class="fc__pr">' + (ok ? '+ ' + fmtUah(toUah(ap.price_eur)).replace(/ /g, '\u00a0') : 'немає в наявності') + '</span></span>' +
        '<span class="fc__yn" role="radiogroup" aria-label="' + a.t + '">' +
          '<button type="button" class="fc__y' + (!on ? ' on' : '') + '" data-fc-acc="' + a.id + '" data-fc-v="0" role="radio" aria-checked="' + !on + '"' + (ok ? '' : ' disabled') + '>Ні</button>' +
          '<button type="button" class="fc__y' + (on ? ' on' : '') + '" data-fc-acc="' + a.id + '" data-fc-v="1" role="radio" aria-checked="' + on + '"' + (ok ? '' : ' disabled') + '>Так</button>' +
        '</span></div>';
    });
    h += '</div>';
    var up = unitPrice(p, pmState.vi), kl = fcLabel(p, pmState.vi);
    if (up != null) {
      h += '<p class="vars__sel fc__sel muted small">Обрано: ' + esc(kl || uahText((variantOf(p, pmState.vi) || {}).label || '')) +
        (sel.length ? ' + ' + sel.map(function (a) { return a.t.toLowerCase().replace(/^pps/, 'PPS'); }).join(', ') : '') +
        ' — ' + fmtUah(toUah(up) + accU).replace(/ /g, '\u00a0') + (sel.length ? ' за комплект' : '') + '</p>';
    }
    return h + '</div>';
  }
  function fcAddAccToCart(qty) { // додатки — окремими рядками наявних товарів
    var sel = fcAccSel(), names = [];
    sel.forEach(function (a) {
      var l = cart.filter(function (x) { return x.id === a.id && (x.vi | 0) === 0; })[0];
      if (l) l.qty += qty; else cart.push({ id: a.id, vi: 0, qty: qty });
      stat('cart', 'cart:' + a.id + ':0');
      names.push(a.t.toLowerCase().replace(/^pps/, 'PPS'));
    });
    if (sel.length) { saveCart(); updateBadges(true); }
    return names;
  }
  function renderProduct() {
    spinStop();
    var p = byId[pmState.id];
    var vtl = (BASE[p.id] && BASE[p.id].variant_title) || p.variant_title || ''; // 17.10: назва вибору (напр. «Колір») — підпис над кнопками варіантів
    var axes = BASE[p.id] && BASE[p.id].variant_axes, nAx = axes ? axes.reduce(function (m, a) { return m * a.o.length; }, 1) : 0;
    if (fcOn(p)) { vars = fcPickerHTML(p); } // 24.12: FINER-CORE — комплектація + додатки
    else     if (axes && p.variants && p.variants.length === nAx) { // 23.10.2026: окремі вибори (напр. Дюза / Голова); variants — усі комбінації по порядку осей
      var cur = [], r = Math.max(0, pmState.vi); for (var ai = axes.length - 1; ai >= 0; ai--) { cur[ai] = r % axes[ai].o.length; r = Math.floor(r / axes[ai].o.length); }
      var noSel = pmState.vi < 0;
      var idxOf = function (c) { return c.reduce(function (s, x, k) { return s * axes[k].o.length + x; }, 0); };
      var vars = axes.map(function (a, ai) {
        return '<div class="vars__t">' + esc(a.t) + '</div><div class="vars vars--ax" role="radiogroup" aria-label="' + esc(a.t) + '">' + a.o.map(function (o, oi) {
          if (noHardLabel(o)) return ''; // 23.12: «Без затверджувача» прибрано
          var c = cur.slice(); c[ai] = oi; var on = !noSel && cur[ai] === oi;
          return '<button type="button" class="var' + (on ? ' on' : '') + '" data-var="' + idxOf(c) + '" role="radio" aria-checked="' + on + '">' + esc(o) + '</button>';
        }).join('') + '</div>';
      }).join('') + (noSel ? '<p class="vars__sel muted small">Оберіть варіант</p>' : '<p class="vars__sel muted small">Обрано: ' + esc(uahText(p.variants[pmState.vi].label)) + (p.variants[pmState.vi].price_eur != null ? ' — ' + uah(p.variants[pmState.vi].price_eur) : ' — ціну уточнюйте') + '</p>') + (p.hardener_note ? '<p class="vars__sel muted small">' + esc(p.hardener_note) + '</p>' : '');
    } else
    var vars = p.variants ? (vtl ? '<div class="vars__t">' + esc(vtl) + '</div>' : '') + '<div class="vars" role="radiogroup" aria-label="' + esc(vtl || 'Варіант') + '">' + p.variants.map(function (v, i) {
      if (v && noHardLabel(v.label)) return '';
      var vpr = v.price_eur != null ? '<b>' + uah(v.price_eur) + (oldOf(v) != null ? ' <s class="var__old">' + uah(oldOf(v)) + '</s>' : '') + '</b>' : '';
      return '<button type="button" class="var' + (i === pmState.vi ? ' on' : '') + '" data-var="' + i + '" role="radio" aria-checked="' + (i === pmState.vi) + '">' + esc(uahText(v.label)) + vpr + '</button>';
    }).join('') + '</div>' + (p.hardener_note ? '<p class="vars__sel muted small">' + esc(p.hardener_note) + '</p>' : '') : '';
    var upNow = unitPrice(p, pmState.vi);
    var fcExtra = fcOn(p) && upNow != null ? fcAccSumUah(fcAccSel()) : 0; // 24.12: додатки FINER-CORE
    if (fcExtra) upNow = upNow + fcExtra / CONFIG.uahRate;
    var pmOld = upNow != null ? unitOld(p, pmState.vi) : null;
    var price = upNow != null ? '<span class="pill' + (pmOld != null ? ' pill--sale' : '') + '" style="font-size:22px;padding:7px 16px">' + uah(upNow) + ((fcLabel(p, pmState.vi) || unitLabel(p, pmState.vi)) ? ' <small>· ' + esc(uahText((fcLabel(p, pmState.vi) || unitLabel(p, pmState.vi)))) + '</small>' : '') + '</span>' + oldHTML(pmOld, upNow, 'pold--pm')
      : '<span class="pill pill--ask" style="font-size:16px;padding:7px 16px">Ціну уточнюйте</span>' + ((fcLabel(p, pmState.vi) || unitLabel(p, pmState.vi)) ? ' <small class="muted">· ' + esc(uahText((fcLabel(p, pmState.vi) || unitLabel(p, pmState.vi)))) + '</small>' : '') + (p.price_uah_original ? ' <span class="muted small">у пості: ' + esc(p.price_uah_original) + '</span>' : '');
    var src = (p.source || []).filter(function (u) { return /^https:\/\/t\.me\//.test(u); })[0];
    var tgAsk = 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/alex_bes_shoping') + '&text=' + encodeURIComponent('Вітаю! Цікавить: ' + p.name + (hasPrice(p) ? '' : ' — яка ціна?'));
    $('#pm').innerHTML =
      galleryHTML(p) + giftHTML(p, 'gift--pm') +
      '<div class="pm__info">' +
        '<span class="pm__cat">' + esc(p.category_name) + '</span>' +
        '<h2 id="pm-name">' + esc(p.name) + '</h2>' +
        viewsBadgeHTML(p.id, 'vw--pm') +
        '<div class="pm__tools">' + favBtnHTML(p, 'favb--pm') + '<button class="pmt" type="button" data-share="' + esc(p.id) + '" aria-label="Поділитися: ' + esc(p.name) + '">' + svgI(IC.share, 19) + '<span>Поділитися</span></button></div>' +
        '<div>' + price + '</div>' + vars +
        stockHTML(p) +
        '<div class="pm__buy"><div class="qty"><button type="button" data-q="-1" aria-label="Менше">−</button><input id="pmq" type="number" min="1" value="' + pmState.qty + '" aria-label="Кількість"><button type="button" data-q="1" aria-label="Більше">+</button></div>' +
        '<button class="btn btn--y" type="button" data-addpm><svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg> Додати в кошик</button>' + (isGun(p) ? cmpBtnHTML(p, 'btn cmpt--pm') : '') + '</div>' +
        pmDescBlock(p) + videosHTML(p) + relatedHTML(p) + // 04.10: ціна → варіанти → наявність → кількість + кошик → опис → «Разом з цим купують» // 04.10: кількість + кошик одразу після опису, «Разом з цим купують» — під ними
        '<button class="btn btn--1c btn--full" type="button" data-quick="' + esc(p.id) + '">' + svgI(IC.bolt, 18) + 'Купити в один клік</button>' +
        '<div class="cactions">' +
          '<a class="btn btn--bot btn--full" href="' + CONFIG.whatsapp + '" target="_blank" rel="noopener" data-waq="' + esc(p.id) + '">' + svgI(IC.wa, 18) + 'Замовити в WhatsApp</a>' +
          '<a class="btn btn--bot btn--full" href="' + CONFIG.orderTelegram + '" target="_blank" rel="noopener" data-tgq="' + esc(p.id) + '"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.63l-19 6.5a.5.5 0 0 0-.02.93l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/></svg> Замовити в Telegram</a>' +
        '</div>' +
        specsHTML(p) + tdsHTML(p) + (p.mix_html || "") +
        (p.price_note || src ? '<p class="pm__note">' + esc(uahText(p.price_note || '')) + (src ? (p.price_note ? ' · ' : '') + '<a href="' + src + '" target="_blank" rel="noopener">пост у каналі</a>' : '') + '</p>' : '') +
        pmBarHTML(p) +
      '</div>';
    galInit();
    spinAutoOpen();
    pmBarWatch();
    fillPhotos();
    uxHook('product', p);
  }

  /* ---------- cart ---------- */
  function cartCount() { return cart.reduce(function (s, l) { return s + l.qty; }, 0); }
  function addToCart(id, vi, qty, src) {
    vi = vi || 0; qty = Math.max(1, qty || 1);
    if (vi < 0 || noHardVi(byId[id], vi)) { if (byId[id]) askVariant(byId[id]); return; } // 23.12: варіант не обрано або прибраний «без затверджувача»
    var l = cart.filter(function (x) { return x.id === id && x.vi === vi; })[0];
    if (l) l.qty += qty; else cart.push({ id: id, vi: vi, qty: qty });
    lastOrder = null; saveCart(); updateBadges(true);
    stat('cart', 'cart:' + id + ':' + vi);
    var p = byId[id];
    cartEvent(p, vi, qty, src);
    toast('Додано: ' + p.name + (variantOf(p, vi) ? ' (' + (fcLabel(p, vi) || uahText(variantOf(p, vi).label)) + ')' : ''));
  }
  function updateBadges(bump) {
    var n = cartCount();
    $$('[data-cart-count]').forEach(function (b) { b.textContent = n; b.hidden = n === 0; });
    var nf = favList().length; // «Вибране» у нижньому меню
    $$('[data-fav-count]').forEach(function (b) { b.textContent = nf > 99 ? '99+' : nf; b.hidden = nf === 0; });
    if (bump && n) {
      $$('.cartbtn, [data-open-cart] .tab__ico').forEach(function (el) {
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      });
    }
  }
  // кошик → start-параметр бота: c_<індекс36>-<к-сть>[-<варіант>]_..._m<невідомі> (ліміт Telegram 64 символи)
  // 19.10.2026: стабільний код товару для посилань у бот (замість позиції в списку): FNV-1a(id) % 36^4 у base36, 4 символи
  function cartCode(id) { var x = 0x811c9dc5 >>> 0, s = String(id); for (var k = 0; k < s.length; k++) x = Math.imul(x ^ (s.charCodeAt(k) & 255), 0x01000193) >>> 0; x = x % 1679616; return ('0000' + x.toString(36)).slice(-4); }
  function botCartTokens(room) { // "_<i36>-<qty>[-<vi>]…[_m<N>]": токени займають ≤ room символів, решта рахується в _m
    var out = '', miss = 0;
    cart.forEach(function (l) {
      var tok = l.id ? '_k' + cartCode(l.id) + '-' + Math.max(1, l.qty | 0) + (byId[l.id] && byId[l.id].variants ? '-' + (l.vi | 0) : '') : null;
      if (tok && (out + tok).length <= room) out += tok; else miss++;
    });
    return out + (miss ? '_m' + miss : '');
  }
  function botCartPayload() { var t = botCartTokens(57); return t ? 'c' + t : 'order'; }
  /* Повне замовлення для бота: документ orders/<id> у Firestore (пише js/fb.js) + посилання t.me/<бот>?start=o_<id><токени кошика>.
     Токени кошика в тому ж посиланні — запасний варіант, якщо документ не записався. */
  var orderWriter = null; // function (id, data) -> Promise; ставить js/fb.js, коли Firebase завантажився
  /* ---------- 16.10.2026 / 02.11.2026: знижка в кошику ----------
     Правила Firestore не дозволяють нових полів у orders/* і users/*, тож дані знижки й uid
     пишемо службовим елементом {id:'_acct', uid, discountPct, discountAmount, totalBeforeDiscount, total, …} у JSON-рядку items
     (адмінка й бот його розпізнають і не показують як товар).
     02.11.2026: автоматичну «5% за реєстрацію» прибрано. Діє лише:
       1) персональна знижка клієнта (адмінка → «Клієнти» → картка → products/_discs, ключ p+телефон);
       2) промокод (products/_cfg.codes). Не сумуються — береться більша.
     03.12.2026 (Alex): відсоток рахується лише з товарів поза розділом «Фарбопульти/пістолети» (категорія guns). */
  var acct = null, MYORD = 'alexbes_myorders_', CLIENT_DISCS = {}, phoneDiscT = 0;
  function myOrders(uid) { var a = load(MYORD + uid, []); return Array.isArray(a) ? a : []; }
  function normPhoneUA_d(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length === 10 && d[0] === '0') d = '38' + d;
    if (d.length === 9) d = '380' + d;
    if (d.length === 11 && d.indexOf('80') === 0) d = '3' + d;
    return d.length >= 9 ? d : '';
  }
  function clientDiscNow() {
    var phone = normPhoneUA_d(form.phone || (acct && acct.phone) || '');
    if (!phone) return null;
    var pct = CLIENT_DISCS['p' + phone];
    return (pct >= 1 && pct <= 90) ? (pct | 0) : null;
  }
  /* 16.10.2026: промокоди (адмінка -> products/_cfg). Код — SHA-256 (h), перевірка в браузері. */
  var PCODE_KEY = 'alexbes_pcode';
  var DISC_GUNS_NOTE = 'На фарбопульти знижка не діє'; // 03.12.2026 (Alex): промокод і персональна знижка — на все, крім розділу «Фарбопульти/пістолети»
  function codeNow() {
    var c = load(PCODE_KEY, null); if (!c || !c.h) return null;
    var d = (SETTINGS.codes || []).filter(function (x) { return x && x.h === c.h && !x.off && (!x.until || x.until > Date.now()); })[0];
    return d && d.pct >= 1 && d.pct <= 90 ? { code: c.code, pct: d.pct | 0, until: d.until || 0 } : null;
  }
  function discExempt(p) { return !!(p && inCatX(p, 'guns')); }
  // 24.12.2026: на товари «Розпродаж −50%» не діють персональна знижка, промокод, «знижка бонусами» і списання бонусів (знижки не складаються)
  function saleExempt(p) { return !!(p && p.sale50); } // категорія guns після оверрайду Firestore; PPS/аксесуари в інших розділах — зі знижкою
  function cartDiscParts(lines) {
    var sum = 0, guns = 0, ask = 0, sale = 0;
    (lines || cart).forEach(function (l) {
      var p = byId[l.id], up = unitPrice(p, l.vi), qty = Math.max(1, Math.min(9999, l.qty | 0));
      if (up == null) { ask++; return; }
      var line = toUah(up) * qty;
      sum += line;
      if (discExempt(p)) guns += line;
      if (saleExempt(p)) sale += line;
    });
    return { sum: sum, guns: guns, sale: sale, eligible: Math.max(0, sum - guns - sale), ask: ask };
  }
  /* 18.12.2026 (t1349u, Alex): зареєстрований покупець обирає в кошику одне з двох:
       «Зібрати бонуси»   — без знижки (ні персональної, ні за промокодом), бонуси за замовлення нараховуються після «Оплачено»;
       «Отримати знижку» — знижка одразу (персональна / промокод, а якщо їх немає — бонуси, які були б нараховані), нових бонусів 0.
     Вибір зберігається на пристрої. Типово: «Отримати знижку», якщо в клієнта є персональна знижка або промокод (ціна як раніше), інакше «Зібрати бонуси».
     У замовленні (_acct) пишемо bonusMode: 'earn' | 'disc'; адмінка при 'disc' не нараховує бонуси. Гість — як раніше (лише знижка, без вибору). */
  var BON_MODE_KEY = 'alexbes_bon_mode';
  function bonMode() {
    if (!acct || !acct.uid) return '';
    var v = load(BON_MODE_KEY, null);
    if (v === 'earn' || v === 'disc') return v;
    return (clientDiscNow() || codeNow()) ? 'disc' : 'earn';
  }
  function discRaw(parts) {
    var cl = clientDiscNow() || 0, pc = codeNow(), pct = Math.max(cl, pc ? pc.pct : 0);
    if (!pct) return null;
    var byCode = !!(pc && pc.pct > cl);
    var base = Math.max(0, parts.eligible != null ? parts.eligible : parts.sum || 0);
    return {
      pct: pct,
      amount: Math.floor(base * pct / 100),
      code: byCode ? pc.code : '',
      label: byCode ? ('за промокодом ' + pc.code) : 'персональна',
      kind: byCode ? 'promo' : 'client',
      base: base,
      guns: parts.guns || 0,
      sum: parts.sum || 0
    };
  }
  // знижка «за рахунок бонусів»: стільки, скільки бонусів було б нараховано за це замовлення без знижки й без списання (ті самі правила для фарбопультів)
  function bonusAsDisc(parts) {
    var amt = parts && parts.qlines ? bonusEarnLines(parts.qlines, 0, 0) : bonusEarnLines(cart, 0, 0);
    if (!amt) return null;
    var sum = parts && parts.sum || 0;
    return { pct: 0, amount: Math.min(amt, sum), code: '', label: 'бонусами', kind: 'bonus', base: sum, guns: 0, sum: sum };
  }
  function discInfo(parts) {
    if (!parts) parts = cartDiscParts();
    if (typeof parts === 'number') parts = { sum: parts, eligible: parts, guns: 0 };
    var mode = bonMode();
    if (mode === 'earn') return null;
    var d = discRaw(parts);
    // 20.12.2026 (t1384u): увімкнено «Списати бонуси» → списуємо накопичені бонуси з балансу, а не «знижку бонусами» (2,3% від замовлення)
    if (mode === 'disc' && !(d && d.amount > 0)) return (bonSpendWanted() ? null : bonusAsDisc(parts)) || d;
    return d;
  }
  function discAmt(parts) { var d = discInfo(parts); return d ? d.amount : 0; }
  function discTxt(di) { return di.kind === 'bonus' ? 'Знижка бонусами' : 'Знижка ' + di.pct + '% ' + di.label; }
  function acctMeta(parts, withBonus) {
    if (typeof parts === 'number') parts = { sum: parts, eligible: parts, guns: 0 };
    var d = discInfo(parts);
    if ((!acct || !acct.uid) && !d) return null;
    var m = { id: '_acct', uid: acct && acct.uid ? String(acct.uid).slice(0, 128) : '' };
    if (d && d.amount > 0) {
      var sum = parts && parts.sum != null ? parts.sum : d.sum;
      m.discountPct = d.pct; m.discountAmount = d.amount; m.totalBeforeDiscount = sum; m.total = sum - d.amount;
      m.discountLabel = String(d.label || '').slice(0, 80); m.discountKind = d.kind || '';
      m.discountBase = d.base; m.discountGuns = d.guns || 0;
      if (d.code) m.promoCode = String(d.code).slice(0, 40);
    }
    if (m.uid) { // 17.12.2026 (GB-54): заявка на бонуси — адмінка й бот перевіряють її за реальним балансом
      var bSum = parts && parts.sum != null ? parts.sum : 0, bD = m.discountAmount || 0, bs = withBonus ? bonusSpend(parts, d) : 0;
      if (bs > 0) { m.bonusSpend = bs; m.totalBeforeBonus = bSum - bD; m.total = bSum - bD - bs; }
      var be = parts && parts.qlines ? bonusEarnLines(parts.qlines, bD, bs) : (parts === cartPartsRef ? bonusEarnCart(bD, bs) : bonusEarn(bSum - bD - bs)); if (be > 0) m.bonusEarn = be;
      var bm = bonMode(); m.bonusMode = bm; // 18.12.2026 (t1349u): вибір «бонуси / знижка»
      if (bm === 'disc') { m.bonusEarn = 0; m.bonusAccrual = 0; }
    }
    return m;
  }
  /* ---------- 17.12.2026 (GB-54): бонуси для зареєстрованих ----------
     Нараховуємо частку від фактично сплаченої суми (після знижки й списаних бонусів), округлення вниз; 1 бонус = 1 грн.
     Баланс клієнт НЕ пише: products/_b-<sha256(uid)> (hidden, JSON у description) пише лише адмінка (правила: products/* — тільки адмін).
     Сайт лише читає баланс і передає в _acct заявку bonusSpend/bonusEarn; адмінка і бот перевіряють її за реальним балансом.
     Замовлення в записі — за хешем id (сам id не світимо: за ним читається замовлення).
     Формат запису: { b: доступно, e: всього нараховано, p: { ключ: { e, s, t } } — очікують, d: { ключ: [e, s, позначка] } — оброблені,
     h: [[час, №, зміна, тип, коментар]] — історія, t: остання зміна }. */
  var cartPartsRef = null;
  var _S = window.ALEXBES_SITE || {};
  var BON_MIN_SPEND = Math.max(0, Number(_S.bon_min_spend) || 777);
  var BON_PCT = (Number(_S.bon_pct) > 0 && Number(_S.bon_pct) <= 50) ? Number(_S.bon_pct) : 2.3, BON_USE_KEY = 'alexbes_bon_use', bonLoader = null, bonSt = { uid: '', L: null, t: 0, busy: false }, bonListeners = [];
  function bonDocId(uid) { return sha256hex('alexbes-b:' + uid).then(function (h) { return '_b-' + h; }); }
  function bonOrdKey(oid) { return sha256hex('alexbes-o:' + oid).then(function (h) { return h.slice(0, 16); }); }
  function bonParse(d) {
    var L = null; try { L = JSON.parse((d && d.description) || 'null'); } catch (e) { L = null; }
    if (!L || typeof L !== 'object') L = {};
    return { b: Math.max(0, L.b | 0), e: Math.max(0, L.e | 0), p: L.p && typeof L.p === 'object' ? L.p : {}, d: L.d && typeof L.d === 'object' ? L.d : {}, h: Array.isArray(L.h) ? L.h : [], t: +L.t || 0 };
  }
  function bonLocal() { // замовлення з цього пристрою, яких адмінка ще не внесла в запис балансу
    var L = bonSt.L || bonParse(null), out = [];
    if (!acct || !acct.uid) return out;
    myOrders(acct.uid).forEach(function (r) { if (r && r.k && (r.bs || r.be) && !L.p[r.k] && !L.d[r.k] && Date.now() - (r.t || 0) < 90 * 864e5) out.push(r); });
    return out;
  }
  function bonusNow() {
    if (!acct || !acct.uid || bonSt.uid !== acct.uid || !bonSt.L) return null;
    var L = bonSt.L, res = 0, pend = 0;
    Object.keys(L.p).forEach(function (k) { var x = L.p[k] || {}; res += Math.max(0, x.s | 0); pend += Math.max(0, x.e | 0); });
    bonLocal().forEach(function (r) { res += Math.max(0, r.bs | 0); pend += Math.max(0, r.be | 0); });
    return { avail: Math.max(0, L.b - res), pend: pend, total: L.e, hist: L.h, t: L.t, bal: L.b, local: bonLocal() };
  }
  function bonNotify() { if (openModalEl && openModalEl === $('#cmodal')) renderCart(); bonListeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function bonusLoad(force) {
    if (!acct || !acct.uid || !bonLoader) return;
    var uid = acct.uid;
    if (bonSt.uid !== uid) bonSt = { uid: uid, L: null, t: 0, busy: false };
    if (bonSt.busy || (!force && Date.now() - bonSt.t < 60000)) return;
    bonSt.busy = true;
    bonDocId(uid).then(function (id) { return bonLoader(id); }).then(function (d) {
      if (bonSt.uid !== uid) return;
      bonSt.L = bonParse(d); bonSt.t = Date.now(); bonSt.busy = false; bonNotify();
    }, function () { if (bonSt.uid === uid) { bonSt.busy = false; bonSt.t = Date.now(); } });
  }
  function bonUseOn() { return load(BON_USE_KEY, false) === true; }
  // 20.12.2026 (t1384u): клієнт хоче списати накопичені бонуси (галочка «Списати бонуси» / кнопка «Придбати за бонуси») і баланс це дозволяє
  function bonSpendWanted() {
    if (!bonUseOn() || !acct || !acct.uid) return false;
    var b = bonusNow();
    return !!b && b.avail >= BON_MIN_SPEND;
  }
  // скільки списати: не більше доступного і не більше суми до сплати за товари поза «Фарбопультами» (після знижки)
  function bonusSpend(parts, di) {
    var b = bonusNow(); if (!b || !b.avail || !bonUseOn() || !parts) return 0;
    if (b.avail < BON_MIN_SPEND) return 0; // 17.12.2026 (Alex, 16:48): списати можна від 777 бонусів
    var cap = Math.max(0, (parts.sum || 0) - (parts.sale || 0) - (di ? di.amount : 0)); // 18.12.2026 (t1352u/t1353u): списання бонусів діє на всі товари, включно з фарбопультами // 24.12.2026: крім товарів «Розпродаж −50%»
    return Math.max(0, Math.min(b.avail, cap)) | 0;
  }
  // ставка: персональна знижка клієнта в % (products/_discs), якщо вона є, — замість 2,3% (17.12.2026, Alex; 18.12.2026 стандартна ставка 3% → 2,3%); для всіх товарів, фарбопульти теж
  function bonusRate() { return clientDiscNow() || BON_PCT; }
  // персональний % Alex змінює в адмінці — перечитуємо products/_discs перед показом кошика / кабінету, щоб не брати старе значення
  var discsLoader = null, discsT = 0, discsBusy = false;
  function discsRefresh() {
    if (!discsLoader || discsBusy || Date.now() - discsT < 15000) return;
    discsBusy = true;
    discsLoader().then(function (d) {
      discsBusy = false; discsT = Date.now();
      var next = {};
      try { var dm = JSON.parse((d && d.description) || '{}'); if (dm && typeof dm === 'object') Object.keys(dm).forEach(function (k) { var v = dm[k] | 0; if (k && v >= 1 && v <= 90) next[k] = v; }); } catch (e) {}
      if (JSON.stringify(next) !== JSON.stringify(CLIENT_DISCS)) { CLIENT_DISCS = next; if (openModalEl && openModalEl === $('#cmodal')) renderCart(); bonListeners.forEach(function (f) { try { f(); } catch (x) {} }); }
    }, function () { discsBusy = false; discsT = Date.now(); });
  }
  function bonusEarn(paid) { return acct && acct.uid ? Math.max(0, Math.floor(Math.max(0, paid) * bonusRate() / 100 + 1e-9)) : 0; } // +1e-9: 2,3% дає дробові артефакти (напр. 68.99999999999999)
  /* 17.12.2026 (Alex, 16:46): фарбопульти (розділ guns) з ціною за одиницю від 15 000 грн — бонуси максимум за стандартною ставкою (з 18.12.2026 — 2,3%)
     (ставка = min(ставка клієнта, стандартна ставка)); решта позицій — за ставкою клієнта. Особиста знижка на всі товари розділу guns
     не діє, як і раніше (discExempt) — для пультів до 15 000 грн нічого не змінюється. */
  var BON_GUN_MIN = Math.max(0, Number(_S.bon_gun_min) || 15000);
  function bonusGunCap(p, upUah) { return discExempt(p) && upUah >= BON_GUN_MIN; }
  // lines: кошик або [{id, up (грн за од.), qty}]; знижка й списані бонуси розподіляються на позиції поза guns (пропорційно)
  function bonusEarnLines(lines, dAmt, bs) {
    if (!acct || !acct.uid) return 0;
    var rate = bonusRate(), cap = Math.min(rate, BON_PCT), elig = 0, rows = [];
    (lines || []).forEach(function (l) {
      var p = byId[l.id], up = l.up != null ? l.up : (function () { var u = unitPrice(p, l.vi); return u != null ? toUah(u) : null; })();
      if (up == null) return;
      var line = up * Math.max(1, Math.min(9999, l.qty | 0)), ex = discExempt(p), sl = saleExempt(p);
      rows.push({ line: line, ex: ex, cap: bonusGunCap(p, up), sl: sl });
      if (!ex && !sl) elig += line;
    });
    var cut = Math.max(0, (dAmt || 0) + (bs || 0)), tot = rows.reduce(function (s, r) { return s + r.line; }, 0), pts = 0;
    var onElig = elig > 0 && cut <= elig;
    rows.forEach(function (r) {
      var paid = r.sl ? 0 : onElig ? (r.ex ? r.line : r.line - cut * r.line / elig) : (tot > 0 ? r.line - cut * r.line / tot : 0); // 24.12.2026: за товари розпродажу бонуси не нараховуються
      pts += Math.max(0, paid) * (r.cap ? cap : rate) / 100;
    });
    return Math.max(0, Math.floor(pts + 1e-9));
  }
  function bonusEarnCart(dAmt, bs) { return bonMode() === 'disc' ? 0 : bonusEarnLines(cart, dAmt, bs); }
  function bonW(n) { n = Math.abs(n) % 100; var l = n % 10; return n > 10 && n < 20 ? 'бонусів' : l === 1 ? 'бонус' : l >= 2 && l <= 4 ? 'бонуси' : 'бонусів'; }
  function metaOfData(data) { try { var a = JSON.parse(data.items); for (var i = 0; i < a.length; i++) if (a[i] && a[i].id === '_acct') return a[i]; } catch (e) {} return null; }
  function sha256hex(t) {
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return Promise.reject(new Error('no crypto'));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function normCode(t) { return String(t || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function applyCode(raw) {
    var code = normCode(raw);
    if (!code) { save(PCODE_KEY, null); renderCart(); return; }
    sha256hex('alexbes:' + code).then(function (h) {
      save(PCODE_KEY, { code: code, h: h });
      var c = codeNow();
      if (!c) { save(PCODE_KEY, null); pcodeMsg = 'Промокод «' + code + '» недійсний або його термін минув'; }
      else pcodeMsg = '';
      renderCart();
      if (c) { var gp = cartDiscParts(); toast(gp.guns && !gp.eligible ? 'Промокод прийнято. ' + DISC_GUNS_NOTE : 'Промокод застосовано: \u2212' + c.pct + '%'); }
    }).catch(function () { pcodeMsg = 'Не вдалося перевірити промокод у цьому браузері'; renderCart(); });
  }
  var pcodeMsg = '';
  function rememberOrder(id, data) {
    if (!acct || !acct.uid) return;
    var uid = acct.uid, m = data ? metaOfData(data) : null, r = { id: id, t: Date.now() };
    if (m && m.uid === uid && (m.bonusSpend || m.bonusEarn)) { r.bs = m.bonusSpend | 0; r.be = m.bonusEarn | 0; }
    var a = myOrders(uid); a.unshift(r); save(MYORD + uid, a.slice(0, 100));
    if (r.bs || r.be) bonOrdKey(id).then(function (k) { var b = myOrders(uid); b.forEach(function (x) { if (x && x.id === id) x.k = k; }); save(MYORD + uid, b); if (r.bs) save(BON_USE_KEY, false); bonNotify(); }, function () {});
  }
  function genOrderId() {
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', id = '';
    var c = window.crypto || window.msCrypto;
    while (id.length < 20) {
      var buf = new Uint8Array(32);
      if (c && c.getRandomValues) c.getRandomValues(buf); else for (var k = 0; k < 32; k++) buf[k] = Math.floor(Math.random() * 256);
      for (var j = 0; j < buf.length && id.length < 20; j++) if (buf[j] < 248) id += A.charAt(buf[j] % 62); // без зсуву розподілу
    }
    return id;
  }
  function clipS(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function siteOrderData(orderId) {
    var items = [], sum = 0, ask = 0;
    cart.forEach(function (l) {
      var p = byId[l.id], v = variantOf(p, l.vi), up = unitPrice(p, l.vi);
      var vl = v ? v.label : (p.price_label || '');
      var it = { id: clipS(p.id, 80), name: clipS(p.name, 300), qty: Math.max(1, Math.min(9999, l.qty | 0)), price_uah: up != null ? toUah(up) : null };
      if (vl) it.variant = clipS(uahText(vl).replace(/\u00a0/g, ' '), 200);
      if (up != null) sum += toUah(up) * it.qty; else ask++;
      items.push(it);
    });
    var json = JSON.stringify(items);
    while (json.length > 14500 && items.length > 1) { items.pop(); json = JSON.stringify(items); } // ліміт правил — решта є в text
    cartPartsRef = cartDiscParts();
    var meta = acctMeta(cartPartsRef, true);
    var pay = payOf();
    // Правила Firestore не дозволяють окремого поля payment у orders/* — пишемо в службовий _acct (як ch) і в text.
    if (pay) {
      if (!meta) meta = { id: '_acct', uid: acct && acct.uid ? String(acct.uid).slice(0, 128) : '' };
      meta.payment = pay;
    }
    if (orderId && window.AlexBesInvoice && window.AlexBesInvoice.nextNo) {
      if (!meta) meta = { id: '_acct', uid: acct && acct.uid ? String(acct.uid).slice(0, 128) : '' };
      meta.invoiceNo = window.AlexBesInvoice.nextNo(orderId);
    }
    if (meta) { items.push(meta); json = JSON.stringify(items); }
    if (meta && (meta.discountAmount || meta.bonusSpend)) sum = meta.total;
    return {
      v: 1, items: json, count: cart.length, total_uah: Math.min(1e9, sum), ask: ask,
      text: clipS(orderText(), 6000),
      name: clipS(form.name, 100), phone: clipS(form.phone, 40), city: clipS(form.city, 200), note: clipS(form.note, 1000)
    };
  }
  // null — Firebase не готовий або запис не стартував: тоді працює звичайне посилання c_… (href кнопки)
  function siteOrderLink() {
    if (!orderWriter || !cart.length) return null;
    var id = genOrderId(), data;
    try { data = siteOrderData(id); } catch (e) { return null; }
    var snap = cart.map(function (l) { return { id: l.id, vi: l.vi, qty: l.qty }; }), stxt = orderText(), isnap = invoiceSnap();
    var p = orderWriter(id, data);
    if (!p || typeof p.then !== 'function') return null;
    // 08.10.2026: якщо запис не підтверджено за ORDER_WAIT (немає зв'язку) або відхилено — клієнт бачить у кошику повідомлення
    // з іншими способами (бот з кошиком у посиланні, Telegram, дзвінок). Якщо запис усе ж пройде пізніше — звичайне «Дякуємо!».
    var settled = false, to = setTimeout(function () { if (!settled) orderFailShow('тайм-аут'); }, ORDER_WAIT);
    p.then(function () {
      settled = true; clearTimeout(to); orderFail = null; rememberOrder(id, data);
      stat('o_botok', 'o_botok:' + id); // «Оформлено»: +1 ЛИШЕ після того, як orders/<id> збережено (кожне замовлення окремо)
      track('бот/кошик-firestore', 'Замовлення з кошика передано боту'); formChanged('order'); invoiceRemember(id, data, isnap); orderPlaced(id, snap, stxt, metaOfData(data));
    }, function (e) {
      settled = true; clearTimeout(to);
      try { console.warn('order doc not saved', e && e.code); } catch (x) {}
      orderFailShow(e && e.code ? e.code : 'помилка запису'); // кошик НЕ чистимо
    });
    return CONFIG.orderBot + '?start=o_' + id + botCartTokens(36); // 2+20+≤36+_mN ≤ 64
  }
  /* 19.10.2026: замовлення через месенджер (Telegram особисто, WhatsApp, Viber, Instagram, копіювання) теж зберігаємо
     в orders/<id> — адмінка «Замовлення» і бот бачать його. Канал — поле ch у службовому елементі _acct (нових полів
     правила Firestore не дозволяють). Той самий кошик + дані протягом 30 хв — не дублюємо. */
  var MSG_ORD_KEY = 'alexbes_msgorder', msgOrderShown = null;
  function saveMsgOrder(ch) {
    try {
      if (!orderWriter || !cart.length) return;
      var key = cartHash() + '|' + [form.name, form.phone, form.city, form.note, payOf()].join('|');
      var prev = load(MSG_ORD_KEY, null);
      if (prev && prev.k === key && Date.now() - prev.t < 30 * 6e4) return prev.id || null;
      var id = genOrderId(), data = siteOrderData(id), items = JSON.parse(data.items), m = null;
      for (var i = 0; i < items.length; i++) if (items[i] && items[i].id === '_acct') m = items[i];
      if (!m) { m = { id: '_acct', uid: acct && acct.uid ? String(acct.uid).slice(0, 128) : '' }; items.push(m); }
      m.ch = String(ch).slice(0, 30);
      data.items = JSON.stringify(items);
      var p = orderWriter(id, data);
      save(MSG_ORD_KEY, { k: key, t: Date.now(), id: id });
      if (!p || typeof p.then !== 'function') return null;
      p.then(function () {
        rememberOrder(id, data); invoiceRemember(id, data, invoiceSnap()); msgOrderShown = id; stat('o_botok', 'o_botok:' + id); track('месенджер/' + ch, 'Замовлення збережено (' + ch + ')');
        if (openModalEl && openModalEl === $('#cmodal')) renderCart();
      }, function (e) { save(MSG_ORD_KEY, null); try { console.warn('msg order not saved', e && e.code); } catch (x) {} });
      return id;
    } catch (e) {}
    return null;
  }

  // 18.12.2026 (Alex): при натисканні Telegram / Viber / WhatsApp у кошику замовлення одразу йде з сайту (без натискання «Надіслати» в месенджері)
  function submitChannelOrder(ch) {
    if (!cart.length) return;
    var id = genOrderId(), data;
    try { data = siteOrderData(id); } catch (e) { toast('Не вдалося оформити замовлення'); return; }
    var items = [];
    try { items = JSON.parse(data.items || '[]'); } catch (e) {}
    var m = null;
    for (var i = 0; i < items.length; i++) if (items[i] && items[i].id === '_acct') m = items[i];
    if (!m) { m = { id: '_acct', uid: acct && acct.uid ? String(acct.uid).slice(0, 128) : '' }; items.push(m); }
    m.ch = String(ch).slice(0, 30);
    data.items = JSON.stringify(items);
    var snap = cart.map(function (l) { return { id: l.id, vi: l.vi, qty: l.qty }; }), stxt = orderText(), isnap = invoiceSnap();
    invoiceRemember(id, data, isnap);
    if (!orderWriter) {
      rememberOrder(id, data);
      orderPlaced(id, snap, stxt, metaOfData(data));
      return id;
    }
    var p = orderWriter(id, data);
    if (!p || typeof p.then !== 'function') {
      rememberOrder(id, data);
      orderPlaced(id, snap, stxt, metaOfData(data));
      return id;
    }
    var settled = false, to = setTimeout(function () { if (!settled) orderFailShow('тайм-аут'); }, ORDER_WAIT);
    p.then(function () {
      settled = true; clearTimeout(to); orderFail = null; rememberOrder(id, data);
      stat('o_botok', 'o_botok:' + id);
      track('месенджер/' + ch, 'Замовлення оформлено (' + ch + ')');
      formChanged('order');
      invoiceRemember(id, data, isnap);
      orderPlaced(id, snap, stxt, metaOfData(data));
    }, function (e) {
      settled = true; clearTimeout(to);
      try { console.warn('channel order not saved', ch, e && e.code); } catch (x) {}
      orderFailShow(e && e.code ? e.code : 'помилка запису');
    });
    return id;
  }

  // 17.12.2026 (Alex: «В тг і ватс ап також щоб приходило клієнту»): до тексту замовлення в Telegram / WhatsApp — реквізити, квитанція і посилання на накладну
  function msgTextWithPay(id) {
    var txt = orderText();
    try {
      if (!id || !window.AlexBesInvoice || !cart.length) return txt;
      var inv = window.AlexBesInvoice.build(id, siteOrderData(id), invoiceSnap());
      return txt + '\n' + window.AlexBesInvoice.msgBlock(inv, location.origin + '/nakladna.html?id=' + encodeURIComponent(id));
    } catch (e) { return txt; }
  }
  /* ---------- очищення кошика після замовлення (03.10.2026) ----------
     1) замовлення збережено в Firestore (кнопка «Бот для замовлень») → прибираємо з кошика саме замовлені позиції і показуємо «Дякуємо!»;
     2) надсилання через месенджер / копіювання / дзвінок — сайт не знає, чи дійшло: ставимо позначку і при поверненні питаємо «Очистити кошик?» */
  var lastOrder = null; // { id, text, t } — для екрана «Дякуємо!» у кошику
  // 17.12.2026: реквізити для оплати + видаткова накладна (js/invoice.js) — знімок позицій на момент оформлення
  function invoiceSnap() {
    return cart.map(function (l) {
      var p = byId[l.id] || {}, v = variantOf(p, l.vi), up = unitPrice(p, l.vi);
      return { id: l.id, vi: l.vi, qty: Math.max(1, l.qty | 0), name: p.name || l.id, variant: v ? v.label : (p.price_label || ''), unit: up != null ? toUah(up) : null };
    });
  }
  function invoiceRemember(id, data, snap) { try { if (window.AlexBesInvoice) window.AlexBesInvoice.remember(window.AlexBesInvoice.build(id, data, snap)); } catch (e) {} }
  // замовлення через месенджер: кошик не очищається одразу — показуємо реквізити й накладну над кошиком (і при поверненні з месенджера, до 30 хв)
  function msgInvoiceHTML() {
    try {
      if (!window.AlexBesInvoice) return '';
      var inv = window.AlexBesInvoice.last(); if (!inv || Date.now() - inv.t > 30 * 60000) return '';
      if (!msgOrderShown) { var pm = load(PENDING_KEY, null); if (!pm) return ''; msgOrderShown = inv.id; }
      if (msgOrderShown !== inv.id) return '';
      return '<div class="cpayinv"><p class="cpayinv__h">Замовлення №' + esc(inv.no) + ' прийнято</p>' + window.AlexBesInvoice.html(inv.id) + '</div>';
    } catch (e) { return ''; }
  }
  function invoiceHTML(id) { try { return window.AlexBesInvoice ? window.AlexBesInvoice.html(id) : ''; } catch (e) { return ''; } }
  function orderNo(id) { return window.AlexBesInvoice && window.AlexBesInvoice.noOf ? window.AlexBesInvoice.noOf(id) : String(id).slice(-6); }
  function orderPlaced(id, snap, text, meta) {
    snap.forEach(function (s) {
      for (var i = 0; i < cart.length; i++) if (cart[i].id === s.id && cart[i].vi === s.vi) {
        if (cart[i].qty > s.qty) cart[i].qty -= s.qty; else cart.splice(i, 1); // додали ще після замовлення — залишок лишається
        break;
      }
    });
    saveCart(); updateBadges(); dropPending(); promptHide();
    lastOrder = { id: id, text: text, t: Date.now(), bs: meta && meta.bonusSpend | 0, be: meta && meta.bonusEarn | 0 };
    if (openModalEl && openModalEl === $('#cmodal')) renderCart();
    else toast('Замовлення №' + orderNo(id) + ' прийнято. Кошик очищено');
  }
  var PENDING_KEY = 'alexbes_cart_pending';
  function cartHash() { var j = JSON.stringify(allLines()), h = 5381; for (var i = 0; i < j.length; i++) h = ((h << 5) + h + j.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + j.length; }
  function markPending() { if (cart.length) save(PENDING_KEY, { h: cartHash(), t: Date.now(), no: false }); }
  function dropPending() { try { localStorage.removeItem(PENDING_KEY); } catch (e) {} delete mem[PENDING_KEY]; }
  function pendingNow() { // позначка актуальна: < 7 днів, кошик той самий, «Ні, залишити» ще не натискали
    var m = load(PENDING_KEY, null); if (!m || !m.t) return null;
    if (!cart.length || m.h !== cartHash() || Date.now() - m.t > 7 * 864e5) { dropPending(); return null; }
    return m.no ? null : m;
  }
  var CP_ICON = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/><path d="m9.3 14.2 1.9 1.9 3.6-3.8"/></svg>';
  function promptHide() { var el = $('#cprompt'); if (el) { el.classList.remove('on'); setTimeout(function () { if (!el.classList.contains('on')) el.hidden = true; }, 260); } }
  function checkPending() {
    var m = pendingNow(); if (!m) { promptHide(); return; }
    var el = $('#cprompt');
    if (!el) {
      el = document.createElement('div'); el.id = 'cprompt'; el.className = 'cprompt'; el.hidden = true;
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'cprompt-t'); el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    if (!el.hidden) return;
    var n = cartCount();
    el.innerHTML = '<span class="cprompt__ico">' + CP_ICON + '</span><div class="cprompt__b"><p class="cprompt__t" id="cprompt-t">Замовлення оформлено?</p>' +
      '<p class="cprompt__s">Ви надсилали замовлення з кошика (' + n + ' шт). Очистити кошик?</p>' +
      '<div class="cprompt__a"><button class="btn btn--y" type="button" data-cp-yes>Так, очистити</button><button class="btn btn--o" type="button" data-cp-no>Ні, залишити</button></div></div>';
    el.hidden = false; void el.offsetWidth; el.classList.add('on');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-cp-yes], [data-cp-no], #cartbody a[href^="tel:"]') : null; if (!t) return;
    if (t.hasAttribute('data-cp-yes')) {
      cart = []; saveCart(); updateBadges(); dropPending(); promptHide(); lastOrder = null; orderFail = null; // невідомі зараз позиції (orphans) не чіпаємо
      if (openModalEl && openModalEl === $('#cmodal')) renderCart();
      toast('Кошик очищено'); track('кошик/очищено-після-замовлення', 'Кошик очищено після замовлення');
    } else if (t.hasAttribute('data-cp-no')) {
      var m = load(PENDING_KEY, null); if (m) { m.no = true; save(PENDING_KEY, m); } promptHide();
    } else markPending(); // дзвінок з кошика
  });
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt >= 8000) setTimeout(checkPending, 600); // повернулись із месенджера
  });
  setTimeout(checkPending, 3500); // після завантаження (і синхронізації кошика з акаунтом)
  /* 08.10.2026: замовлення з кошика не збереглося (немає зв'язку / відхилено) — зрозуміле повідомлення в кошику з іншими способами */
  var ORDER_WAIT = 15000, orderFail = null; // { t, why }
  var OF_WARN = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5"/><circle cx="12" cy="16.8" r=".7" fill="currentColor"/></svg>';
  var OF_BOT = '<path d="M12 4v3"/><circle cx="12" cy="3.2" r=".9"/><rect x="4.5" y="7" width="15" height="11.5" rx="3.5"/><circle cx="9.3" cy="12.6" r="1.2"/><circle cx="14.7" cy="12.6" r="1.2"/><path d="M2.5 12v2.5M21.5 12v2.5"/>';
  function orderFailShow(why) {
    if (!cart.length) return;
    orderFail = { t: Date.now(), why: String(why || '') };
    track('бот/кошик-помилка', 'Замовлення з кошика не збереглося (' + orderFail.why + ')');
    if (openModalEl && openModalEl === $('#cmodal')) { renderCart(); var bx = $('#cmodal .modal__box'); if (bx) bx.scrollTop = 0; return; }
    if (location.hash === '#cart') { renderCart(); showModal('#cmodal'); return; }
    if (!/^#\/p\//.test(location.hash)) lastListHash = location.hash || '#/';
    location.hash = '#cart';
  }
  function orderFailHTML() {
    return '<div class="cfail" role="alert">' +
      '<div class="cfail__h"><span class="cfail__ico">' + OF_WARN + '</span><div>' +
        '<h3 class="cfail__t">Замовлення не збереглося на сайті</h3>' +
        '<p class="cfail__s">Схоже, зв’язок із сервером перервався, тому бот міг не отримати ваш кошик. Товари залишилися в кошику — завершіть замовлення зручним способом:</p>' +
      '</div></div>' +
      '<div class="cfail__a">' +
        '<a class="btn btn--bot btn--full" href="' + CONFIG.whatsapp + '?text=' + encodeURIComponent(orderText()) + '" target="_blank" rel="noopener" data-ofail="wa">' + svgI(IC.wa, 18) + 'Написати в WhatsApp</a>' +
        '<a class="btn btn--y" href="' + CONFIG.orderTelegram + '?text=' + encodeURIComponent(orderText()) + '" target="_blank" rel="noopener" data-ofail="tg">' + svgI(IC.tg, 18) + 'Написати в Telegram</a>' +
        '<a class="btn btn--o" href="tel:' + CONFIG.phone + '" data-ofail="call">' + svgI(IC.phone, 18) + 'Подзвонити</a>' +
      '</div>' +
      '<p class="cfail__n">Телефон: <a href="tel:' + CONFIG.phone + '">' + CONFIG.phoneLabel + '</a>. Уже надіслали замовлення? <button class="cfail__lnk" type="button" data-cp-yes>Очистити кошик</button></p>' +
    '</div>';
  }
  /* 18.12.2026: «Отримувати статус у Telegram» — підключення @AlexBes_order_bot (для клієнта з акаунтом — прив’язка start=u_<uid>, для гостя — start=site) */
  var TG_PLANE_SVG = '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 2.9c.9-.3 1.6.2 1.4 1.4Z"/></svg>';
  function tgStatusHTML(done) {
    var uid = acct && acct.uid ? String(acct.uid) : '';
    var start = /^[A-Za-z0-9_-]{1,62}$/.test(uid) ? 'u_' + uid : 'site';
    return '<p class="tgtgl' + (done ? ' tgtgl--done' : '') + '"><a href="https://t.me/AlexBes_order_bot?start=' + encodeURIComponent(start) + '" target="_blank" rel="noopener">' +
      TG_PLANE_SVG + '<span>Отримувати статус у Telegram</span></a></p>';
  }
  function orderDoneHTML() {
    var o = lastOrder, no = orderNo(o.id);
    var fullMsg = o.text + '\n\nЗамовлення №' + no;
    try {
      var oinv = window.AlexBesInvoice && window.AlexBesInvoice.get ? window.AlexBesInvoice.get(o.id) : null;
      if (oinv && window.AlexBesInvoice.msgBlock) {
        fullMsg += '\n' + window.AlexBesInvoice.msgBlock(oinv, location.origin + '/nakladna.html?id=' + encodeURIComponent(o.id));
      }
    } catch (e) {}
    return '<div class="cdone"><span class="cdone__ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"/><path d="m7.8 12.3 2.8 2.8 5.6-5.8"/></svg></span>' +
      '<h3 class="cdone__t">Дякуємо! Замовлення №' + esc(no) + ' прийнято</h3>' +
      '<p class="cdone__s">Ми зв’яжемося з вами, щоб підтвердити ціну, наявність і доставку. Кошик очищено.</p>' +
      invoiceHTML(o.id) +
      (o.bs || o.be ? '<div class="cdone__bon">' + (o.bs ? '<p><span>Списано бонусів</span><b>\u2212' + o.bs + '</b></p>' : '') +
        (o.be ? '<p><span>Нараховано бонусів</span><b>+' + o.be + '</b></p><small>Стануть доступні після оплати замовлення. Баланс — у кабінеті.</small>' : '') + '</div>' : '') +
      '<div class="cactions">' +
        '<a class="btn btn--bot btn--full" href="' + CONFIG.whatsapp + '?text=' + encodeURIComponent(fullMsg) + '" target="_blank" rel="noopener">' + svgI(IC.wa, 18) + 'Надіслати також у WhatsApp</a>' +
        '<a class="btn btn--y btn--full" href="' + CONFIG.orderTelegram + '?text=' + encodeURIComponent(fullMsg) + '" target="_blank" rel="noopener"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.63l-19 6.5a.5.5 0 0 0-.02.93l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/></svg> Написати в Telegram</a>' +
        '<a class="btn btn--o" href="tel:' + CONFIG.phone + '"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Подзвонити</a>' +
        '<button class="btn btn--o" type="button" data-close>До каталогу</button>' +
      '</div>' + tgStatusHTML(true) + '</div>';
  }
  var PAY_FULL = (_S.pay_full_lbl && String(_S.pay_full_lbl).trim()) || 'Повна оплата';
  var PAY_COD = (_S.pay_cod_lbl && String(_S.pay_cod_lbl).trim()) || 'По передоплаті, накладеним платежем';
  function payOf() {
    var v = form.payment || '';
    return (v === PAY_FULL || v === PAY_COD) ? v : '';
  }
  function needPayment() {
    if (payOf()) return false;
    var box = document.querySelector('#cartbody .cpay');
    if (box) {
      box.classList.add('cpay--err');
      if (box.scrollIntoView) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      var first = box.querySelector('input[name="cpay"]');
      if (first && first.focus) try { first.focus({ preventScroll: true }); } catch (e) {}
    }
    toast('Оберіть, будь ласка, спосіб оплати.');
    return true;
  }
  function payChoiceHTML() {
    var cur = payOf();
    function opt(val) {
      return '<label class="cpay__opt"><input type="radio" name="cpay" data-f="payment" value="' + esc(val) + '"' + (cur === val ? ' checked' : '') + '><span>' + esc(val) + '</span></label>';
    }
    return '<fieldset class="cpay full"><legend>Спосіб оплати <span class="cpay__req">обов’язково</span></legend>' +
      '<div class="cpay__opts" role="radiogroup" aria-required="true" aria-label="Спосіб оплати">' +
      opt(PAY_FULL) + opt(PAY_COD) + '</div></fieldset>';
  }
  function orderText() {
    var lines = [(_S.order_greet && String(_S.order_greet).trim()) || ('Вітаю! Хочу замовити (з сайту ' + CONFIG.siteName + '):'), ''];
    var sum = 0, ask = 0;
    cart.forEach(function (l, i) {
      var p = byId[l.id], v = variantOf(p, l.vi), up = unitPrice(p, l.vi);
      var nm = p.name + (v ? ' (' + (fcLabel(p, l.vi) || v.label) + ')' : (p.price_label ? ' (' + p.price_label + ')' : ''));
      nm = uahText(nm).replace(/\u00a0/g, ' ');
      if (up != null) { sum += toUah(up) * l.qty; lines.push((i + 1) + '. ' + nm + ' — ' + l.qty + ' шт × ' + uahTxt(up) + ' = ' + fmtUah(toUah(up) * l.qty)); }
      else { ask++; lines.push((i + 1) + '. ' + nm + ' — ' + l.qty + ' шт — ціну уточнити'); }
    });
    lines.push('');
    var di = discInfo(cartDiscParts()), dsc = di ? di.amount : 0;
    if (dsc) lines.push('Сума: ' + fmtUah(sum), discTxt(di) + ': −' + fmtUah(dsc) + (di.guns ? ' (на фарбопульти не діє)' : ''), 'Разом зі знижкою: ' + fmtUah(sum - dsc) + (ask ? ' + ' + ask + ' поз. з ціною на уточненні' : ''));
    else { lines.push('Разом: ' + fmtUah(sum) + (ask ? ' + ' + ask + ' поз. з ціною на уточненні' : '')); if (di && di.guns) lines.push(DISC_GUNS_NOTE); }
    var bsT = bonusSpend(cartDiscParts(), di), beT = bonusEarnCart(dsc, bsT), bmT = bonMode();
    if (bsT) lines.push('Списано бонусів: −' + fmtUah(bsT), 'До сплати: ' + fmtUah(sum - dsc - bsT));
    if (bmT === 'earn') lines.push('Вибір: зібрати бонуси' + (beT ? ' — +' + beT + ' після оплати' : ''));
    else if (bmT === 'disc') lines.push('Вибір: отримати знижку — нові бонуси за це замовлення не нараховуються');
    else if (beT) lines.push('Бонуси за замовлення: +' + beT + ' (після оплати)');
    var gf = giftOf(sum - dsc); if (gf && gf.ok) lines.push('+ ' + gf.txt + ' (замовлення від ' + fmtUah(gf.min) + ')');
    var f = form;
    if (f.name) lines.push("Ім'я: " + f.name);
    if (f.phone) lines.push('Телефон: ' + f.phone);
    if (f.city) lines.push('Місто / доставка: ' + f.city);
    if (f.note) lines.push('Коментар: ' + f.note);
    if (payOf()) lines.push('Спосіб оплати: ' + payOf());
    lines.push('', (_S.order_end && String(_S.order_end).trim()) || 'Прошу підтвердити ціну та наявність 🙏');
    return lines.join('\n');
  }
  var I_TAG = '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';
  // 23.10.2026: прогрес до подарунка. Налаштування «Подарунок» в адмінці (products/_site): gift_on / gift_min / gift_txt; за замовчуванням увімкнено, 25000 грн (з 23.11.2026)
  var I_GIFT = '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>';
  function giftCfg() {
    var S = window.ALEXBES_SITE || {}; if (S.gift_on === false) return null;
    var m = parseInt(String(S.gift_min || '').replace(/\D/g, ''), 10);
    return { min: m > 0 ? m : 25000, txt: (typeof S.gift_txt === 'string' && S.gift_txt.trim()) || 'Подарунок від Alex_bes' };
  }
  function giftOf(total) { var g = giftCfg(); if (!g) return null; g.ok = total >= g.min; g.left = Math.max(0, g.min - total); g.pct = Math.min(100, total / g.min * 100); return g; }
  function giftLow(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function cgiftHTML(total) {
    var g = giftOf(total); if (!g || total <= 0) return '';
    var dflt = /^подарунок\s/i.test(g.txt), nb = fmtUah(g.left).replace(/ /g, '\u00a0');
    var msg = g.ok ? (dflt ? 'Ви отримуєте ' + esc(giftLow(g.txt)) : 'Ви отримуєте: ' + esc(g.txt))
      : 'Ще <b>' + nb + '</b> до ' + (dflt ? esc(giftLow(g.txt).replace(/^подарунок/, 'подарунка')) : 'подарунка: ' + esc(g.txt));
    return '<div class="cgift' + (g.ok ? ' cgift--ok' : '') + '">' + I_GIFT + '<div class="cgift__b"><p class="cgift__t">' + msg + '</p>' +
      '<div class="cgift__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(g.pct) + '"><span style="width:' + g.pct.toFixed(1) + '%"></span></div></div></div>';
  }
  function cdiscHTML(sum, ask) {
    var nb = function (n) { return fmtUah(n).replace(/ /g, '\u00a0'); }, parts = cartDiscParts(), di = discInfo(parts), d = di ? di.amount : 0;
    var pc = load(PCODE_KEY, null), pcOn = codeNow();
    var pcode = (SETTINGS.codes || []).some(function (x) { return x && !x.off; }) || pc ? '<form class="pcode" data-pcode novalidate><label class="sr-only" for="pcode-in">Промокод</label>' +
      '<input id="pcode-in" name="pcode" autocomplete="off" autocapitalize="characters" maxlength="40" placeholder="Промокод" value="' + esc(pcOn ? pcOn.code : '') + '">' +
      (pcOn ? '<button type="button" class="pcode__x" data-pcode-x aria-label="Прибрати промокод">' + I_TAG + 'Прибрати</button>' : '<button type="submit" class="pcode__go">Застосувати</button>') +
      (pcodeMsg ? '<p class="pcode__m" role="alert">' + esc(pcodeMsg) + '</p>' : pcOn && di && di.kind === 'client' ? '<p class="pcode__m">Персональна знижка більша — діє вона (знижки не сумуються)</p>' : '') + '</form>' : '';
    var askT = ask ? ' <span class="muted small">(+ ' + ask + ' поз. на уточненні)</span>' : '';
    var gift = cgiftHTML(sum - d);
    var gunN = (di && di.guns > 0) ? '<p class="cdisc__n">' + esc(DISC_GUNS_NOTE) + '</p>' : '';
    var bs = bonusSpend(parts, di), bon = cbonHTML(parts, bs, sum - d - bs);
    return gift + pcode + (d || bs ? '<div class="ctotal ctotal--sub"><span>Сума</span><b>' + nb(sum) + '</b></div>' : '') +
      bmodeHTML(parts) +
      (d ? '<div class="cdisc"><span>' + I_TAG + (di.kind === 'bonus' ? 'Знижка бонусами' : 'Знижка ' + di.pct + '% ' + esc(di.label)) + '</span><b>\u2212' + nb(d) + '</b></div>' : '') +
      gunN + bon.row +
      '<div class="ctotal"><span>Разом' + askT + '</span><b>' + nb(sum - d - bs) + '</b></div>' + bon.note;
  }
  // 17.12.2026 (GB-54): бонуси в кошику — гостю підказка з реєстрацією, зареєстрованому перемикач «Списати бонуси» і скільки нарахуємо
  var I_BON = '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.2 9.7c0-1.2 1.2-2 2.8-2s2.8.8 2.8 2-1.2 1.7-2.8 2.1-2.8 1-2.8 2.2 1.2 2 2.8 2 2.8-.8 2.8-2"/></svg>';
  function cbonHTML(parts, bs, pay) {
    var nb = function (n) { return fmtUah(n).replace(/ /g, '\u00a0'); };
    if (acct && acct.uid) discsRefresh();
    if (!acct || !acct.uid) return { row: '', note: '<div class="cbon cbon--guest">' + I_BON + '<p>Зареєструйся і отримуй бонуси за кожну покупку</p><button class="btn btn--o cbon__reg" type="button" data-open-acct data-acct-view="signup">Зареєструватися</button></div>' };
    bonusLoad();
    var b = bonusNow(), row = '', note = '', be = bonusEarnCart(discAmt(parts), bs);
    if (b && b.avail > 0 && b.avail < BON_MIN_SPEND) {
      row = '<div class="cbon cbon--use cbon--lock">' + I_BON + '<span class="cbon__t">Списати бонуси<small>Використати бонуси можна від ' + BON_MIN_SPEND + ' бонусів. У вас: ' + b.avail + '</small></span></div>';
    } else if (b && (b.avail > 0 || bs > 0)) {
      row = '<label class="cbon cbon--use">' + '<input type="checkbox" data-bon-use' + (bonUseOn() ? ' checked' : '') + '>' +
        '<span class="cbon__t">Списати бонуси<small>Доступно ' + b.avail + ' ' + bonW(b.avail) + ' (1 бонус = 1 грн)</small></span>' +
        '<b>' + (bs ? '\u2212' + nb(bs) : '') + '</b></label>';
    }
    if (be > 0) note = '<p class="cbon__e">' + I_BON + '<span>За це замовлення <b>+' + be + ' ' + bonW(be) + '</b>. Нарахуємо після оплати замовлення.</span></p>';
    else if (bonMode() === 'disc') note = '<p class="cbon__e">' + I_BON + '<span>Обрано «Отримати знижку» — нові бонуси за це замовлення не нараховуються.</span></p>';
    return { row: row, note: note };
  }
  // 18.12.2026 (t1349u): вибір «Зібрати бонуси» / «Отримати знижку» (лише зареєстрованим)
  function bmodeHTML(parts) {
    var mode = bonMode(); if (!mode) return '';
    var nb = function (n) { return fmtUah(n).replace(/ /g, '\u00a0'); };
    var bs = bonusSpend(parts, discInfo(parts));
    var earn = bonusEarnLines(cart, 0, bs);
    var draw = discRaw(parts), dd = draw && draw.amount > 0 ? draw.amount : (bonusAsDisc(parts) || { amount: 0 }).amount;
    function opt(v, t, sub) {
      return '<button type="button" class="bmode__b' + (mode === v ? ' on' : '') + '" data-bmode="' + v + '" role="radio" aria-checked="' + (mode === v) + '"><b>' + t + '</b><small>' + sub + '</small></button>';
    }
    return '<div class="bmode"><p class="bmode__t">' + I_BON + '<span>Бонуси чи знижка — оберіть одне</span></p><div class="bmode__opts" role="radiogroup" aria-label="Бонуси чи знижка">' +
      opt('earn', 'Зібрати бонуси', earn > 0 ? '+' + earn + ' ' + bonW(earn) + ' після оплати' : 'бонуси після оплати') +
      opt('disc', 'Отримати знижку', dd > 0 ? '\u2212' + nb(dd) + ' зараз, без нових бонусів' : 'знижка зараз, без нових бонусів') +
      '</div></div>';
  }
  // 23.10.2026: маска +380 XX XXX XX XX (порожнє поле лишається порожнім)
  function maskPhone(v) {
    var d = String(v || '').replace(/\D/g, ''); if (!d) return '';
    if (d.indexOf('380') === 0) d = d.slice(3); else if (d.indexOf('80') === 0) d = d.slice(2); else if (d[0] === '0') d = d.slice(1);
    d = d.slice(0, 9); var o = '+380';
    if (d.length) o += ' ' + d.slice(0, 2); if (d.length > 2) o += ' ' + d.slice(2, 5); if (d.length > 5) o += ' ' + d.slice(5, 7); if (d.length > 7) o += ' ' + d.slice(7, 9);
    return o;
  }
  function cartVarHTML(p, l, i) {
    var vs = p.variants || [];
    if (vs.length > 1) {
      return '<label class="citem__vl"><span class="sr-only">Варіант</span><select class="citem__var" data-cvi="' + i + '" aria-label="Варіант: ' + esc(p.name) + '">' +
        vs.map(function (v, k) {
          if (p.id === FC_ID && fcOn(p) && !fcKeyOfVi(p, k) && k !== (l.vi | 0)) return ''; // 24.12: FINER-CORE 1.5 HVLP не пропонуємо; у старому кошику лишається видимим
          if (v && noHardLabel(v.label) && k !== (l.vi | 0)) return ''; // 23.12: прибраний варіант не пропонуємо; у старому кошику, де він уже обраний, лишається видимим
          var lb = fcLabel(p, k) || uahText((v && v.label) || ('Варіант ' + (k + 1)));
          var pr = v && v.price_eur != null ? ' — ' + uah(v.price_eur) : '';
          return '<option value="' + k + '"' + (k === (l.vi | 0) ? ' selected' : '') + '>' + esc(lb + pr) + '</option>';
        }).join('') + '</select></label>';
    }
    var lab = uahText((variantOf(p, l.vi) || {}).label || p.price_label || '');
    return lab ? '<div class="citem__v">' + esc(lab) + '</div>' : '';
  }
  function setCartVariant(i, vi) {
    vi = Math.max(0, vi | 0);
    var line = cart[i];
    if (!line || (line.vi | 0) === vi) return;
    var other = -1;
    for (var j = 0; j < cart.length; j++) if (j !== i && cart[j].id === line.id && (cart[j].vi | 0) === vi) { other = j; break; }
    if (other >= 0) { cart[other].qty += line.qty; cart.splice(i, 1); } else line.vi = vi;
    saveCart(); updateBadges(); renderCart();
  }
  /* 28.12.2026 (Alex): «Очистити увесь кошик» у верху товарів кошика — під індикатором кроків, над першим товаром */
  var cartClearAsk = false;
  var CC_TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.5 7h15"/><path d="M6.5 7l.9 12.2a1.3 1.3 0 0 0 1.3 1.3h6.6a1.3 1.3 0 0 0 1.3-1.3L17.5 7"/><path d="M9.5 7V4.8a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8V7"/><path d="M10.3 11v5.5M13.7 11v5.5"/></svg>';
  function cartClearBarHTML() {
    if (!cart.length) { cartClearAsk = false; return ''; }
    if (cartClearAsk) {
      var n = cartCount();
      return '<div class="acct__cc acct__cc--ask cclear cclear--ask" data-cclear role="group" aria-label="Підтвердження очищення кошика">' +
        '<p class="acct__cc-q">Очистити увесь кошик (' + n + ' шт.)?</p>' +
        '<div class="acct__cc-a"><button type="button" class="btn acct__cc-yes" data-cclear-yes>Так, очистити</button>' +
        '<button type="button" class="btn btn--o" data-cclear-no>Скасувати</button></div></div>';
    }
    return '<div class="acct__cc cclear" data-cclear><button type="button" class="acct__cc-btn" data-cclear-ask>' + CC_TRASH + '<span>Очистити увесь кошик</span></button></div>';
  }
  function renderCart() {
    var body = $('#cartbody');
    if (!cart.length && lastOrder && Date.now() - lastOrder.t < 30 * 60000) { body.innerHTML = orderDoneHTML(); return; }
    if (!cart.length) {
      body.innerHTML = '<div class="cempty"><svg class="ico cempty__ico" viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>Кошик порожній.<br>Додайте товари з каталогу — і надішліть замовлення в Telegram.<br><br><button class="btn btn--y" type="button" data-close>До каталогу</button></div>';
      return;
    }
    var sum = 0, ask = 0, saved = 0;
    var items = cart.map(function (l, i) {
      var p = byId[l.id], v = variantOf(p, l.vi), up = unitPrice(p, l.vi), uo = up != null ? unitOld(p, l.vi) : null;
      if (up != null) sum += toUah(up) * l.qty; else ask++;
      if (uo != null) saved += (toUah(uo) - toUah(up)) * l.qty;
      return '<li class="citem"><img ' + mainImg(p, SZ_SM) + ' alt="" loading="lazy" decoding="async" width="72" height="72">' +
        '<div><div class="citem__n">' + esc(p.name) + '</div>' +
        ((p.variants || []).length > 1 ? '' : cartVarHTML(p, l, i)) +
        '<div class="citem__p">' + (up != null ? uah(up) + ' × ' + l.qty : 'Ціну уточнюйте') + (uo != null ? oldHTML(uo, up, 'pold--sm') : '') + '</div>' +
        (up != null && l.qty > 1 ? '<div class="citem__t">' + fmtUah(toUah(up) * l.qty).replace(/ /g, '\u00a0') + '</div>' : '') + '</div>' +
        '<div class="citem__r"><div class="qty"><button type="button" data-cq="' + i + '" data-d="-1" aria-label="Менше">−</button><input type="number" min="1" value="' + l.qty + '" data-ci="' + i + '" aria-label="Кількість"><button type="button" data-cq="' + i + '" data-d="1" aria-label="Більше">+</button></div>' +
        '<button class="rm" type="button" data-rm="' + i + '">видалити</button></div>' +
        ((p.variants || []).length > 1 ? cartVarHTML(p, l, i) : '') + '</li>';
    }).join('');
    var fail = orderFail && Date.now() - orderFail.t < 30 * 60000 ? orderFailHTML() : '';
    var minv = msgInvoiceHTML();
    body.innerHTML = fail + minv + cstepsHTML() + cartClearBarHTML() + '<div class="csec" data-csec="1"><ul class="citems">' + items + '</ul>' +
      cdiscHTML(sum, ask) +
      (saved > 0 ? '<div class="csave"><span>Ваша економія зі знижками</span><b>\u2212' + fmtUah(saved).replace(/ /g, '\u00a0') + '</b></div>' : '') +
      '<p class="cnote">Ціни в гривнях. Остаточну ціну, наявність, доставку та оплату підтверджуємо в Telegram або телефоном.</p></div>' +
      '<div class="csec" data-csec="2"><h3 class="csec__ttl"><span>2</span>Ваші дані</h3>' +
      '<div class="cform">' +
        '<label>Ім’я<input data-f="name" value="' + esc(form.name || '') + '" autocomplete="name"></label>' +
        '<label>Телефон<input data-f="phone" value="' + esc(maskPhone(form.phone || '')) + '" type="tel" inputmode="tel" autocomplete="tel" placeholder="+380 __ ___ __ __" maxlength="17"></label>' +
        payChoiceHTML() +
        '<label class="full cnp">Місто та відділення Нової пошти <span class="muted small">(необов’язково)</span><input data-f="city" value="' + esc(form.city || '') + '" placeholder="Наприклад: Чернівці, відділення №5" maxlength="200" autocomplete="off"></label>' +
        '<details class="cmore full"' + (form.note ? ' open' : '') + '><summary>Додати коментар</summary><div class="cform cform--more">' +
        '<label class="full">Коментар<textarea data-f="note" rows="2" placeholder="Дюза, система, питання…">' + esc(form.note || '') + '</textarea></label>' +
        '</div></details>' +
      '</div>' +
      '<div class="cactions cactions--big">' +
        (_S.show_wa === false ? '' : '<button class="btn btn--bot btn--full" type="button" data-wa>' + svgI(IC.wa, 18) + 'Замовити в WhatsApp</button>') +
        (_S.show_tg_btn === false ? '' : '<button class="btn btn--y btn--full" type="button" data-send><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14.54 21.69a.5.5 0 0 0 .94-.03l6.5-19a.5.5 0 0 0-.64-.63l-19 6.5a.5.5 0 0 0-.02.93l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/></svg> Замовити в Telegram</button>') +
        (_S.show_viber === false ? '' : '<button class="btn btn--bot btn--full" type="button" data-viber>' + svgI(IC.chat, 18) + 'Замовити у Viber</button>') +
      '</div></div>' +
      '<div class="csec" data-csec="3"><h3 class="csec__ttl"><span>3</span>Інші способи</h3>' +
      '<details class="preview preview--top"><summary><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.86.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.85z"/></svg> Текст замовлення</summary><pre id="otext"></pre></details>' +
      '<div class="cactions">' +
        '<button class="btn btn--o" type="button" data-copy><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg> Скопіювати текст</button>' +
        '<a class="btn btn--o btn--full" href="tel:' + CONFIG.phone + '"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> Подзвонити ' + CONFIG.phoneLabel + '</a>' +
      '</div>' +
      '<p class="cnote" style="margin-top:10px">Оберіть зручний спосіб. У Telegram текст замовлення підставиться сам — просто натисніть «Надіслати».</p></div>' +
      CTRUST_HTML + tgStatusHTML(false);
    $('#otext').textContent = orderText();
    fillPhotos();
  }
  /* преміум-кошик (03.10.2026): індикатор кроків + рядок довіри — лише відображення, логіка замовлення без змін */
  var CSTEPS = ['Кошик', 'Дані', 'Інше'];
  function cstepsHTML() {
    return '<ol class="csteps" aria-label="Кроки оформлення">' + CSTEPS.map(function (n, i) {
      return '<li><button type="button" class="cstep' + (i === 0 ? ' on' : '') + '" data-cstep="' + (i + 1) + '"' + (i === 0 ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '</span>' + n + '</button></li>';
    }).join('') + '</ol>';
  }
  function cstepSet(n) {
    $$('#cartbody [data-cstep]').forEach(function (b) { var k = +b.getAttribute('data-cstep'); b.classList.toggle('on', k === n); b.classList.toggle('done', k < n); if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  var CTRUST_HTML = '<ul class="ctrust">' +
    '<li><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z"/><path d="m8.8 12.2 2.2 2.2 4.4-4.6"/></svg>Офіційний представник Meiji і PALINAL</li>' +
    '<li><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/></svg>Нова пошта</li>' +
  '</ul>';
  document.addEventListener('focusin', function (e) { var s = e.target.closest && e.target.closest('#cartbody [data-csec]'); if (s) cstepSet(+s.getAttribute('data-csec')); });
  function copyText(t) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); return ok;
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
  }

  /* ---------- modal helpers ---------- */
  var openModalEl = null, lastFocus = null;
  function showModal(sel) {
    if (openModalEl && openModalEl !== $(sel)) openModalEl.hidden = true;
    if (openModalEl !== $(sel)) lastFocus = document.activeElement; // повторний показ тієї ж модалки (інший товар) — фокус повертаємо туди, звідки її відкрили
    openModalEl = $(sel); openModalEl.hidden = false; document.body.style.overflow = 'hidden';
    var x = openModalEl.querySelector('.modal__x'); if (x) x.focus({ preventScroll: true });
  }
  function hideModal() {
    sheetClose();
    if (!openModalEl) return;
    lbHide();
    stopMedia(); spinStop();
    openModalEl.hidden = true; openModalEl = null; document.body.style.overflow = ''; trackedOpen = null;
    document.title = listTitle();
    if (/^#\/p\/|^#cart|^#compare|^#pick|^#code/.test(location.hash)) history.replaceState(null, '', lastListHash);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  var tt;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 2600); }

  /* ---------- «Підібрати фарбопульт» (#pick): 4 кроки -> 1–3 фарбопульти з каталогу ----------
     Дюзи та витрата повітря — лише з характеристик товарів (gun_specs.py / data). Загальні рекомендації дюз:
     база 1,2–1,3 · лак 1,3–1,4 · ґрунт 1,6–1,8 · дрібний ремонт — міні-пістолет. */
  var PK_MAT = {
    base: { t: 'База', s: 'базове покриття під лак', nz: '1,2–1,3 мм' },
    clear: { t: 'Лак', s: 'прозорий лак, фінішний шар', nz: '1,3–1,4 мм' },
    primer: { t: 'Ґрунт', s: 'ґрунти й наповнювачі', nz: '1,6–1,8 мм' },
    spot: { t: 'Дрібний ремонт', s: 'локальне підфарбовування', nz: 'міні-пістолет' }
  };
  var PK_AIR = [{ k: 250, t: 'До 250 л/хв', s: 'невеликий компресор' }, { k: 350, t: '250–350 л/хв', s: 'середній компресор' }, { k: 9999, t: 'Понад 350 л/хв', s: 'потужний компресор' }, { k: 0, t: 'Не знаю', s: 'підберемо без цього' }];
  var PK_BUD = [{ k: 'lo', lo: 0, hi: 5000, t: 'До 5 000 грн' }, { k: 'mid', lo: 5000, hi: 16000, t: '5 000–16 000 грн' }, { k: 'hi', lo: 16000, hi: 30000, t: '16 000–30 000 грн' }, { k: 'top', lo: 30000, hi: 1e9, t: 'Без обмежень', s: 'преміум-клас' }];
  var PK_BR = [{ k: 'meiji', t: 'Meiji', s: 'Японія' }, { k: 'sata', t: 'SATA', s: 'Німеччина' }, { k: 'china', t: 'Бюджетні', s: 'доступна ціна' }, { k: 'any', t: 'Будь-який', s: 'головне — результат' }];
  // u: для чого підходить (за призначенням і дюзами з характеристик); a: витрата повітря, л/хв (з даних виробника; null — не вказана); n: дюзи
  var PK_GUNS = [
    { id: 'meiji-finer-core', u: { base: 1, clear: 1 }, a: 300, an: 'SP — 300 · HVLP — 380 л/хв', n: '1,3 або 1,5 мм (SP / HVLP)' },
    { id: 'sata-jet-x-pro', u: { base: 1, clear: 1 }, a: 330, n: '1,2 або 1,3 мм' },
    { id: 'meiji-f410', u: { base: 1, clear: 1, primer: 1 }, a: { base: 280, clear: 290, primer: 325 }, an: { base: '1,2 — 270 · 1,3 — 280 л/хв', clear: '1,4 — 290 л/хв', primer: '1,8 — 325 л/хв' }, n: '1,0–2,5 мм (серія EV)', nf: { base: '1,2 або 1,3 мм', clear: '1,4 мм', primer: '1,8 мм' } },
    { id: 'meiji-finer-3', u: { clear: 1 }, a: 220, n: '1,4 мм' },
    { id: 'meiji-finer-2-plus-g14', u: { base: 1, clear: 1 }, a: 220, n: '1,4 мм (бічний бачок)', alt: { base: 'Дюза 1,4 мм — за даними Meiji, для баз металік і перламутр' } },
    { id: 'meiji-finer-core-black', u: { base: 1, clear: 1 }, a: 300, an: 'SP — 300 · HVLP — 380 л/хв', n: '1,3 або 1,5 мм (SP / HVLP)' },
    { id: 'meiji-finer-core-liberty-walk', u: { base: 1, clear: 1 }, a: 300, an: 'SP — 300 · HVLP — 380 л/хв', n: '1,3 або 1,5 мм (SP / HVLP)' },
    { id: 'meiji-finer-core-sv17', u: { base: 1 }, a: 275, n: '1,7 мм', alt: { base: 'Для водних баз і HS-матеріалів (дюза 1,7 мм)' } },
    { id: 'sata-100b', u: { primer: 1 }, a: 290, n: '1,4 мм (RP) — для ґрунтів і наповнювачів' },
    { id: 'spi-pro-te20-sticker-bomb', u: { base: 1, clear: 1 }, a: 300, n: '1,3 мм' },
    { id: 'ntools-5000b-upgrades', u: { base: 1, clear: 1 }, a: null, n: '1,3 мм (HVLP)' },
    { id: 'gun-hvlp-13', u: { base: 1, clear: 1 }, a: null, n: '1,3 мм (HVLP)' },
    { id: 'gun-pps-set', u: { base: 1, clear: 1, primer: 1 }, a: null, n: '1,3 · 1,4 · 1,7 · 1,8 мм (PPS)', nf: { base: '1,3 мм', clear: '1,4 мм', primer: '1,7 або 1,8 мм' } },
    { id: 'gun-primer-17-pps', u: { primer: 1 }, a: null, n: '1,7 мм (PPS)' },
    { id: 'meiji-finer-spot', u: { spot: 1 }, a: 80, n: '1,2 мм (міні-джет)' },
    { id: 'ntools-mini-5002', u: { spot: 1 }, a: 200, n: '1,2 мм (HVLP, міні)' }
  ];
  var PK_IC = {
    base: '<path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
    clear: '<path d="M12 3.2c3.4 4.1 5.6 7.2 5.6 10.1a5.6 5.6 0 0 1-11.2 0c0-2.9 2.2-6 5.6-10.1Z"/><path d="M9.6 14.2a2.6 2.6 0 0 0 2.2 2.4"/>',
    primer: '<rect x="3" y="4" width="18" height="6.5" rx="1.2"/><rect x="3" y="13.5" width="8" height="6.5" rx="1.2"/><rect x="13" y="13.5" width="8" height="6.5" rx="1.2"/>',
    spot: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    air: '<path d="M3 8.5h11a3 3 0 1 0-3-3"/><path d="M3 12.5h15a3 3 0 1 1-3 3"/><path d="M3 16.5h7"/>',
    bud: '<rect x="2.5" y="6" width="19" height="12.5" rx="2.2"/><path d="M2.5 10h19"/><path d="M6.5 15h4"/>',
    brand: '<path d="M12 2.8 14.6 8l5.7.8-4.1 4 1 5.7-5.2-2.7-5.1 2.7 1-5.7-4.2-4 5.8-.8L12 2.8Z"/>',
    ok: '<path d="m5 12.5 4.2 4.2L19 7"/>', warn: '<path d="M12 8v5"/><circle cx="12" cy="16.5" r=".6" fill="currentColor"/><path d="M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    back: '<path d="M15 5 8 12l7 7"/>', tg: '<path fill="currentColor" stroke="none" d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 2.9c.9-.3 1.6.2 1.4 1.4Z"/>'
  };
  function pkIc(k, sz) { return '<svg viewBox="0 0 24 24" width="' + (sz || 24) + '" height="' + (sz || 24) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + PK_IC[k] + '</svg>'; }
  var pk = { step: 0, mat: null, air: null, bud: null, br: null };
  var PK_STEPS = [
    { key: 'mat', ic: 'base', q: 'Що будете фарбувати?', opts: function () { return Object.keys(PK_MAT).map(function (k) { return { v: k, t: PK_MAT[k].t, s: PK_MAT[k].s, ic: k }; }); } },
    { key: 'air', ic: 'air', q: 'Скільки повітря дає ваш компресор?', note: 'Витрата повітря фарбопульта — з даних виробника. Компресор краще мати із запасом.', opts: function () { return PK_AIR.map(function (o) { return { v: o.k, t: o.t, s: o.s, ic: 'air' }; }); } },
    { key: 'bud', ic: 'bud', q: 'Який бюджет на фарбопульт?', opts: function () { return PK_BUD.map(function (o) { return { v: o.k, t: o.t, s: o.s || '', ic: 'bud' }; }); } },
    { key: 'br', ic: 'brand', q: 'Якому бренду надаєте перевагу?', opts: function () { return PK_BR.map(function (o) { return { v: o.k, t: o.t, s: o.s, ic: 'brand' }; }); } }
  ];
  function pkGroup(p) { var s = p.sub || p.category; return s === 'meiji' ? 'meiji' : s === 'sata' ? 'sata' : 'china'; }
  function pkPick() {
    var mat = pk.mat, bud = PK_BUD.filter(function (b) { return b.k === pk.bud; })[0] || PK_BUD[3];
    var out = [];
    PK_GUNS.forEach(function (g, i) {
      var p = byId[g.id]; if (!p || !g.u[mat]) return;
      var air = g.a && typeof g.a === 'object' ? g.a[mat] : g.a, price = hasPrice(p) ? toUah(unitPrice(p, 0)) : null, miss = [];
      if (pk.air && air && air > pk.air) miss.push('Потрібно ' + air + ' л/хв повітря — більше, ніж дає ваш компресор');
      if (price != null && price > bud.hi) miss.push('Дорожче за обраний бюджет');
      if (pk.br !== 'any' && pkGroup(p) !== pk.br) miss.push('Інший бренд');
      var inBand = price == null || price >= bud.lo ? 0 : 1;
      out.push({ g: g, p: p, air: air, miss: miss, score: miss.length * 10 + inBand * 3 + (g.alt && g.alt[mat] ? 4 : 0) + (/^в наявності/i.test(p.in_stock || '') ? 0 : 1), i: i });
    });
    out.sort(function (a, b) { return a.score - b.score || a.i - b.i; });
    return out.slice(0, 3);
  }
  function renderPick() {
    var body = $('#pickbody'); if (!body) return;
    if (pk.step < PK_STEPS.length) {
      var st = PK_STEPS[pk.step];
      body.innerHTML = '<div class="pk__top">' +
        (pk.step ? '<button class="pk__back" type="button" data-pk-back aria-label="Назад">' + pkIc('back', 20) + '</button>' : '<span class="pk__back pk__back--ph"></span>') +
        '<div class="pk__prog" aria-hidden="true">' + PK_STEPS.map(function (s, i) { return '<span class="' + (i <= pk.step ? 'on' : '') + '"></span>'; }).join('') + '</div>' +
        '<span class="pk__cnt">Крок ' + (pk.step + 1) + ' з ' + PK_STEPS.length + '</span></div>' +
        '<h3 class="pk__q">' + st.q + '</h3>' +
        '<div class="pk__opts">' + st.opts().map(function (o) {
          var on = String(pk[st.key]) === String(o.v);
          return '<button class="pk__opt' + (on ? ' on' : '') + '" type="button" data-pk-v="' + esc(String(o.v)) + '"><span class="pk__ic">' + pkIc(o.ic) + '</span><span class="pk__ot"><b>' + esc(o.t) + '</b>' + (o.s ? '<span>' + esc(o.s) + '</span>' : '') + '</span></button>';
        }).join('') + '</div>' +
        (st.note ? '<p class="pk__note">' + esc(st.note) + '</p>' : '');
      return;
    }
    var res = pkPick(), m = PK_MAT[pk.mat], exact = res.length && !res[0].miss.length;
    var html = '<div class="pk__top"><button class="pk__back" type="button" data-pk-back aria-label="Назад">' + pkIc('back', 20) + '</button><div class="pk__prog" aria-hidden="true">' + PK_STEPS.map(function () { return '<span class="on"></span>'; }).join('') + '</div><span class="pk__cnt">Готово</span></div>' +
      '<h3 class="pk__q">' + (exact ? 'Вам підійде' : 'Точного збігу немає — найближчі варіанти') + '</h3>' +
      '<p class="pk__sum">' + esc(m.t) + ' · рекомендована дюза: <b>' + esc(m.nz) + '</b></p><div class="pk__res">';
    html += res.map(function (r, k) {
      var p = r.p, g = r.g, nz = g.nf && g.nf[pk.mat] ? g.nf[pk.mat] : g.n, an = g.an && typeof g.an === 'object' ? g.an[pk.mat] : g.an;
      return '<div class="pk__card' + (k === 0 && !r.miss.length ? ' pk__card--top' : '') + '">' +
        '<button class="pk__img" type="button" data-open="' + esc(p.id) + '" aria-label="' + esc(p.name) + '"><img ' + mainImg(p, SZ_SM) + ' alt="' + esc(p.name) + '" width="200" height="200" loading="lazy"></button>' +
        '<div class="pk__cb"><button class="pk__name" type="button" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
        '<div class="pk__price">' + pillHTML(p) + '</div>' +
        '<ul class="pk__facts"><li><span>Дюза</span>' + esc(nz) + '</li><li><span>Повітря</span>' + (an ? esc(an) : r.air ? r.air + ' л/хв' : 'уточнюйте в Telegram') + '</li></ul>' +
        (g.alt && g.alt[pk.mat] ? '<p class="pk__hint">' + esc(g.alt[pk.mat]) + '</p>' : '') + (r.miss.length ? '<p class="pk__miss">' + pkIc('warn', 15) + esc(r.miss.join(' · ')) + '</p>' : '<p class="pk__ok">' + pkIc('ok', 15) + 'Підходить за всіма параметрами</p>') +
        '</div></div>';
    }).join('');
    html += '</div><div class="pk__end"><a class="btn btn--bot btn--full" href="' + esc(CONFIG.orderTelegram + '?text=' + encodeURIComponent('Вітаю! Підбираю фарбопульт: ' + m.t.toLowerCase() + ', компресор — ' + (PK_AIR.filter(function (o) { return o.k === pk.air; })[0] || PK_AIR[3]).t.toLowerCase() + ', бюджет — ' + (PK_BUD.filter(function (o) { return o.k === pk.bud; })[0] || PK_BUD[3]).t.toLowerCase() + '. Варіанти з сайту: ' + res.map(function (r) { return r.p.name; }).join('; ') + '. Підкажіть, будь ласка, що краще взяти.')) + '" target="_blank" rel="noopener" data-pk-tg>' + pkIc('tg', 18) + '<span>Уточнити в Telegram</span></a>' +
      '<button class="btn btn--o btn--full" type="button" data-pk-again>Пройти ще раз</button>' +
      '<p class="pk__note">Підбір орієнтовний: дюзу й систему під ваш матеріал і компресор підкажемо в Telegram.</p></div>';
    body.innerHTML = html;
    track('підбір/' + pk.mat, 'Підбір фарбопульта: ' + [pk.mat, pk.air, pk.bud, pk.br].join(' / ') + ' → ' + res.map(function (r) { return r.p.id; }).join(', '));
  }
  function pickClick(t) {
    if (t.hasAttribute('data-pk-v')) {
      var st = PK_STEPS[pk.step], v = t.getAttribute('data-pk-v');
      pk[st.key] = st.key === 'air' ? +v : v; pk.step++; renderPick();
      var bx = $('#pickmodal .modal__box'); if (bx) bx.scrollTop = 0;
      return true;
    }
    if (t.hasAttribute('data-pk-back')) { pk.step = Math.max(0, pk.step - 1); renderPick(); return true; }
    if (t.hasAttribute('data-pk-again')) { pk = { step: 0, mat: null, air: null, bud: null, br: null }; renderPick(); return true; }
    return false;
  }

  /* ---------- routing ---------- */
  function route() {
    var h = location.hash || '#/';
    sheetClose();
    var m;
    if ((m = h.match(/^#\/p\/([\w-]+)/))) {
      var avi = PROD_ALIAS[m[1]] && !byId[m[1]] ? PROD_ALIAS_VI[m[1]] : null; // lakmerge-20261009
      if (PROD_ALIAS[m[1]] && !byId[m[1]]) { h = '#/p/' + PROD_ALIAS[m[1]]; try { history.replaceState(null, '', h); } catch (e) {} m = h.match(/^#\/p\/([\w-]+)/); }
      if (!$('#grid').children.length) renderGrid(); // direct product link: have the catalog ready behind the modal
      if (byId[m[1]]) { openProduct(m[1]); if (avi != null && variantOf(byId[m[1]], avi)) selectVariant(avi); return; }
      if (openModalEl) { openModalEl.hidden = true; openModalEl = null; document.body.style.overflow = ''; } // unknown/hidden product (maybe loads from Firestore later)
      return;
    }
    if (h === '#cart') { renderCart(); showModal('#cmodal'); return; }
    if (h === '#code') { renderCode(); showModal('#codemodal'); track('код-фарби', 'Фарба за кодом: відкрито'); var ci0 = $('#cs-code'); if (ci0 && window.innerWidth > 760) setTimeout(function () { ci0.focus({ preventScroll: true }); }, 60); return; }
    if (h === '#pick') { renderPick(); showModal('#pickmodal'); track('підбір', 'Підбір фарбопульта: відкрито'); return; }
    if (h === '#compare') { if (!$('#grid').children.length) renderGrid(); renderCompare(); showModal('#cmpmodal'); track('порівняння', 'Порівняння фарбопультів (' + cmpList().length + ')'); return; }
    if (openModalEl) { stopMedia(); openModalEl.hidden = true; openModalEl = null; document.body.style.overflow = ''; }
    trackedOpen = null;
    if (h === '#how') { $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === 'how'); }); return; }
    var navOn = /^#\/c\/sale/.test(h) ? 'sale' : /^#\/c\/fav/.test(h) ? 'fav' : 'catalog';
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === navOn); });
    var prevCat = state.cat;
    var prevBrand = state.brand, prevSub = state.sub; state.brand = ''; state.sub = '';
    var CRE = /^#\/c\/([\w-]+)(?:\/([\w-]+))?(?:\/([\w-]+))?/;
    if (/^#\/c\/sandwox(\/|$)/.test(h)) { // 24.12.2026: старий розділ «Абразиви SANDWOX» -> об'єднані абразиви з фільтром бренду SANDWOX
      var sw = ({ disk: 'discs', roll: 'sheets', sheet: 'sheets' })[(h.match(/^#\/c\/sandwox\/([\w-]+)/) || [])[1]] || '';
      var swh = '#/c/abraz/' + (sw ? sw + '/' : '') + 'sandwox';
      try { history.replaceState(null, '', swh); } catch (e) {} h = swh;
    }
    if (/^#\/c\/(cn|china|pnevmo|equip)(\/|$)/.test(h)) { try { history.replaceState(null, '', '#/c/budget'); } catch (e) {} h = '#/c/budget'; } // 17.11: старі посилання «Додаткове обладнання» / «Інструменти» / «Додаткове обладнання» -> «Додаткове обладнання»
    if ((m = h.match(CRE)) && CAT_ALIAS[m[1]] && (!catById[m[1]] || !catById[m[1]].count)) { // 16.10: «ПДР» без видимих товарів -> «Додаткове обладнання · ПДР» // старі посилання: розділи фарбопультів, Palinal-розділи
      var al = CAT_ALIAS[m[1]], nh = '#/c/' + al[0] + (al[1] ? '/' + al[1] : '');
      try { history.replaceState(null, '', nh); } catch (e) {}
      h = nh; m = h.match(CRE);
    }
    if (m && m[1] === SALE_CAT && catById[SALE_CAT] && !(catById[SALE_CAT].count > 0) && !isAdmDevice()) m = null; // порожній розпродаж покупцю не показуємо
    if (m && ((catById[m[1]] && (catById[m[1]].count > 0 || catTileVisible(catById[m[1]]))) || m[1] === 'sale' || m[1] === 'new' || m[1] === 'fav')) { // 08.10: розділ без видимих товарів (напр. «ПДР», усі hidden) -> «Усі товари» // 08.10: #/c/excl більше немає -> «Усі товари»
      state.cat = m[1];
      [m[2], m[3]].forEach(function (seg) {
        if (!seg) return;
        if (subItem(m[1], seg)) state.sub = seg;
        else if (m[1] === 'guns' && GUN_BRANDS.some(function (b) { return b.k === seg; })) state.brand = (seg === 'other' || GUN_MAIN_BRANDS.indexOf(seg) >= 0) ? seg : 'other'; // старі посилання ntools/italco/auarita -> «Інші виробники»
        else if (m[1] === 'partners' && PT_BRANDS.some(function (b) { return b.k === seg; })) state.brand = seg;
        else if (m[1] === 'abraz' && seg === 'sandwox') state.brand = seg;
      });
    } else state.cat = 'all';
    if (prevCat === 'fav' || state.cat === 'fav') { renderCats(); }
    renderRecent();
    lastListHash = h;
    renderGrid();
    var wantScroll = !catScrollSkip && (catScrollPending || (routedOnce && (prevCat !== state.cat || prevBrand !== state.brand || prevSub !== state.sub)));
    catScrollPending = catScrollSkip = false; routedOnce = true;
    var tbx = $('.results .toolbar'); if (wantScroll && prevCat !== state.cat && !state.q && state.cat !== 'all' && tbx && tbx.getBoundingClientRect().height) { scrollToEl(tbx); wantScroll = false; } // 23.10: до кнопки «До розділів»
    if (wantScroll) { var sbx = $('#subbar'); if (prevCat !== state.cat && !state.sub && !state.q && sbx && !sbx.hidden && sbx.getBoundingClientRect().height) scrollToEl(sbx); else scrollToResults(); } // 16.10: клік на розділ із типами -> спершу сітка типів; вибір типу -> товари
  }

  /* ---------- вибір розділу → плавно до товарів цього розділу (а не на верх сторінки) ---------- */
  var routedOnce = false, catScrollPending = false, catScrollSkip = false;
  function reducedMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function stickyOffset() { // висота того, що липне до верху екрана (шапка зараз не sticky — враховується лише якщо знову стане)
    var off = 0;
    ['.hdr', '#chips'].forEach(function (sel) {
      var el = $(sel); if (!el) return;
      var cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (!r.height || cs.display === 'none') return;
      if (cs.position === 'sticky') off = Math.max(off, (parseFloat(cs.top) || 0) + r.height);
      else if (cs.position === 'fixed' && r.top < window.innerHeight / 2) off = Math.max(off, r.bottom);
    });
    return off;
  }
  function scrollToEl(el) {
    var hd = $('.hdr'), y1 = el.getBoundingClientRect().top + window.scrollY, off = (hd && hd.classList.contains('hdr--auto') && y1 > window.scrollY) ? 0 : stickyOffset(); // шапка, що ховається при прокрутці вниз, не заважає
    var top = Math.max(0, Math.round(y1 - off - 12)), y0 = window.scrollY, rm = reducedMotion();
    window.scrollTo({ top: top, behavior: rm ? 'instant' : 'smooth' });
    if (!rm && Math.abs(top - y0) > 4) setTimeout(function () { if (Math.abs(window.scrollY - y0) < 2) window.scrollTo({ top: top, behavior: 'instant' }); }, 180);
  }
  function scrollToResults() {
    var bar = $('.results .toolbar'), card = $('#grid > li'), el = bar || card || $('#grid');
    if (!el) return;
    var off = stickyOffset() + 12, y = el.getBoundingClientRect().top + window.scrollY - off;
    if (card && el !== card) { var cy = card.getBoundingClientRect().top + window.scrollY - off; if (cy - y > window.innerHeight * 0.4) y = cy; } // довгий інтро розділу — одразу до першої картки
    var top = Math.max(0, Math.round(y)), y0 = window.scrollY, rm = reducedMotion();
    window.scrollTo({ top: top, behavior: rm ? 'instant' : 'smooth' });
    // страховка: Chrome інколи «глушить» програмну плавну прокрутку (напр. після закриття аркуша) — тоді просто стрибок
    if (!rm && Math.abs(top - y0) > 4) setTimeout(function () { if (Math.abs(window.scrollY - y0) < 2) window.scrollTo({ top: top, behavior: 'instant' }); }, 180);
  }
  function isCatHref(h) { return h === '#/' || h === '' || /^#\/c\/[\w-]+(\/[\w-]+)?$/.test(h); }

  /* ---------- порівняння фарбопультів (до 3 шт., localStorage) ----------
     Характеристики НЕ вигадуємо: лише те, що є в назві, описі та p.specs.rows товару. Немає значення — «—». */
  var CMP_MAX = 3, CMP_KEY = 'alexbes_compare';
  var GUN_CATS = { meiji: 1, sata: 1, china: 1, guns2: 1 }; // підгрупи (p.sub) розділу «guns»: Meiji / SATA / бюджетні (NTools тощо) / ITALCO, Auarita; 'air' — обдувні, антигравій, антистатик
  var NOT_GUN = { 'sata-qmr-5500': 1 }; // аксесуари — без кнопки «Порівняти»
  function isGun(p) { return !!p && !!GUN_CATS[p.sub || p.category] && !NOT_GUN[p.id]; }
  var cmpIds = (function () { var a = load(CMP_KEY, []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }).slice(0, CMP_MAX) : []; })();
  function cmpList() { return cmpIds.filter(function (id) { return isGun(byId[id]); }); }
  function cmpHas(id) { return cmpList().indexOf(id) >= 0; }
  function cmpSave() { cmpIds = cmpList(); save(CMP_KEY, cmpIds); }
  var N_RE = '\\d+(?:[.,]\\d+)?';
  var LOW = '[а-яіїєґ\'’ʼ]*';
  function specRows(p, labelRe, skipRe) { return ((p.specs && p.specs.rows) || []).filter(function (r) { return r && labelRe.test(r[0]) && !(skipRe && skipRe.test(r[0])); }); }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
  function comma(s) { return String(s).replace('.', ','); }
  function numOf(s) { return parseFloat(String(s).replace(',', '.')); }
  // числа з одиницею в рядку специфікації: "SP — 2,0 бар · HVLP — 1,8 бар (…)", "1,0 — 200 · … · 2,5 — 340 мм", "1,5–2,0 бар"
  function numVals(v, unitRe) {
    v = String(v).replace(/\([^)]*\)/g, ' ');
    var re = new RegExp('(?:\\b(SP|HVLP|LVLP|RP)\\s*[—–-]\\s*)?(?:^|[^\\d.,])(' + N_RE + ')(?:\\s*[–-]\\s*(' + N_RE + '))?(?=\\s*(?:' + unitRe + ')?\\s*(?:·|;|,\\s|$))', 'g');
    var out = [], m;
    while ((m = re.exec(v))) out.push({ pre: m[1] || '', a: m[2], b: m[3] || '' });
    return out;
  }
  function fmtVals(vals, unit) {
    if (!vals.length) return '';
    if (vals.every(function (x) { return x.pre && !x.b; })) return uniq(vals.map(function (x) { return x.pre + ' ' + x.a; })).join(' · ') + ' ' + unit;
    var singles = uniq(vals.filter(function (x) { return !x.b; }).map(function (x) { return x.a; }));
    var ranges = uniq(vals.filter(function (x) { return x.b; }).map(function (x) { return x.a + '–' + x.b; }));
    var s = '';
    if (singles.length > 2) {
      var ns = singles.map(numOf), lo = singles[ns.indexOf(Math.min.apply(null, ns))], hi = singles[ns.indexOf(Math.max.apply(null, ns))];
      s = lo + '–' + hi;
    } else s = singles.join(' / ');
    if (s && ranges.length) return s + ' ' + unit + ' (діапазон ' + ranges.join(', ') + ')';
    return (s || ranges.join(', ')) + ' ' + unit;
  }
  function rowNum(p, labelRe, unitRe, unit, skipRe) {
    var vals = [];
    specRows(p, labelRe, skipRe).forEach(function (r) { vals = vals.concat(numVals(r[1], unitRe)); });
    return fmtVals(vals, unit);
  }
  function descNum(p, re, unit) { var m = String(p.description || '').match(re); return m ? (m[1] ? 'до ' : '') + comma(m[2]) + ' ' + unit : ''; } // re: (до)? (число)
  function gunSpecs(p) {
    var name = String(p.name || ''), desc = String(p.description || ''), rows = (p.specs && p.specs.rows) || [];
    var all = name + ' . ' + desc + ' . ' + rows.map(function (r) { return r[0] + ': ' + r[1]; }).join(' . ');
    var S = {};
    // система розпилу
    var sysSrc = name + ' . ' + desc + ' . ' + specRows(p, /систем|виконан|модель|серія/i).map(function (r) { return r[0] + ' ' + r[1]; }).join(' . ');
    var SYS = [['HVLP', /\bHVLP\b/], ['LVLP', /\bLVLP\b/], ['RP', /\bRP\b/], ['Trans-Tech', /\bTrans[- ]?Tech\b/i], ['SP', /\bSP\b/], ['EV', /\bEV\b/], ['EVW', /\bEVW\b/]];
    S.system = SYS.filter(function (s) { return s[1].test(sysSrc); }).map(function (s) { return s[0]; }).join(' · '); // фіксований порядок
    // дюза / сопло, мм
    var nz = [];
    function addNz(s) { var x = numOf(s); if (x >= 0.2 && x <= 3.5) nz.push(x); }
    specRows(p, /дюз|сопл/i).forEach(function (r) { (String(r[1]).match(/\d[.,]\d/g) || []).forEach(addNz); });
    var nm, nre = /(?:^|[\s(\/])(\d[.,]\d)(?=$|[\s)\/,])/g; while ((nm = nre.exec(name))) addNz(nm[1]);
    var NZ1 = '\\d[.,]\\d', dre = new RegExp('(?:дюз|сопл)' + LOW + '\\s*(?:[—:–-]\\s*)?(?:від\\s+)?(' + NZ1 + '(?:\\s*(?:мм)?\\s*(?:,\\s|\\/|·|або|та|і|до|–|-)\\s*' + NZ1 + ')*)', 'gi');
    while ((nm = dre.exec(desc))) (nm[1].match(/\d[.,]\d/g) || []).forEach(addNz);
    nz = uniq(nz).sort(function (a, b) { return a - b; });
    S.nozzle = nz.map(function (x) { return x.toFixed(1).replace('.', ','); }).join(' / ');
    // подача фарби
    var feed = [];
    if (/гравітац/i.test(all)) feed.push('гравітаційна');
    var pos = (name + ' . ' + desc + ' . ' + specRows(p, /подача|бачок/i).map(function (r) { return r[1]; }).join(' . ')).match(/(верхн|бічн|нижн)[а-яії]*\s+(?:пластиков[а-яії]*\s+)?бач/i);
    if (pos) feed.push({ 'верхн': 'верхній бачок', 'бічн': 'бічний бачок', 'нижн': 'нижній бачок' }[pos[1].toLowerCase()]);
    S.feed = feed.join(', ');
    // бачок: комплектація, об'єм, з'єднання
    var cupRow = specRows(p, /^бачок/i).map(function (r) { return r[1]; }).join(' . ');
    var cup = [];
    if (/без\s+бачка/i.test(desc)) cup.push('без бачка');
    else if (/не\s+входить/i.test(cupRow)) cup.push('не входить');
    else if (/у\s+комплекті[^.]{0,40}бач|бач[а-яії]*[^.]{0,30}у\s+комплекті|комплектує[^.]{0,40}бачк/i.test(desc + ' . ' + rows.map(function (r) { return r[1]; }).join(' . '))) cup.push('у комплекті');
    else if (/опційно/i.test(cupRow)) cup.push('опційно');
    var vol = cupRow.match(/(\d+(?:[.,]\d+)?)\s*л(?![а-яіїєґa-z])/i); if (vol) cup.push(comma(vol[1]) + ' л');
    if (/\bQCC\b/.test(all)) cup.push('QCC');
    if (/перехідник\s+PPS/i.test(desc)) cup.push('перехідник PPS — опція'); else if (/\bPPS\b/.test(all)) cup.push('PPS');
    S.cup = cup.join(' · ');
    // тиск, витрати, факел, відстань, вага
    S.pressure = rowNum(p, /тиск/i, 'бар', 'бар') || descNum(p, /тиск\S*\s+(до\s+)?(\d+(?:[.,]\d+)?)\s*бар/i, 'бар');
    S.air = rowNum(p, /витрата\s+повітря/i, 'л\\/хв', 'л/хв') || descNum(p, /витрат\S*\s+повітря\s+(до\s+)?(\d+(?:[.,]\d+)?)\s*л\/хв/i, 'л/хв');
    S.paint = rowNum(p, /витрата\s+фарби/i, 'мл\\/хв', 'мл/хв');
    S.width = rowNum(p, /ширина\s+факела/i, 'мм', 'мм');
    S.dist = rowNum(p, /відстань/i, 'мм', 'мм');
    var wRows = specRows(p, /^вага/i);
    S.weight = rowNum(p, /^вага/i, 'г', 'г') || descNum(p, /ваг[аиу]\s+()(\d+)\s*г(?![а-яіїєґ])/i, 'г');
    if (S.weight && wRows.some(function (r) { return /корпус/i.test(r[0]); })) S.weight += ' (корпус)';
    // водні фарби (рядок «Бачок» не враховуємо — там мова про бачок, а не пістолет)
    var noCup = name + ' . ' + desc + ' . ' + rows.filter(function (r) { return !/^бачок/i.test(r[0]); }).map(function (r) { return r[0] + ': ' + r[1]; }).join(' . ');
    S.water = (specRows(p, /водні\s+фарби/i).some(function (r) { return /^так/i.test(r[1]); }) || /для\s+водн|водн[а-яії]*\s+(?:та|і)\s+сольвентн|водні\s+бази|водних\s+баз|підходить\s+для\s+водн/i.test(noCup)) ? 'так' : '';
    // особливості
    var feat = [];
    if (/міні-?джет/i.test(all)) feat.push('міні-джет');
    if (/ґрунтовоч/i.test(name + desc) || specRows(p, /призначення/i).some(function (r) { return /ґрунт/i.test(r[1]); })) feat.push('для ґрунтів');
    if (/локальн/i.test(all)) feat.push('локальний ремонт');
    if (/цифров\S*\s+(?:манометр|блок)/i.test(all)) feat.push('цифровий манометр');
    if (/розрізн\S*\s+дюз/i.test(all)) feat.push('розрізна дюза');
    if (/MMFT/.test(all)) feat.push('MMFT');
    S.feat = feat.join(', ');
    return S;
  }
  var CMP_ROWS = [
    ['system', 'Система'], ['nozzle', 'Дюза, мм'], ['feed', 'Подача фарби'], ['cup', 'Бачок'], ['pressure', 'Тиск'],
    ['air', 'Витрата повітря'], ['paint', 'Витрата фарби'], ['width', 'Ширина факела'], ['dist', 'Відстань розпилення'],
    ['weight', 'Вага'], ['water', 'Водні фарби'], ['feat', 'Особливості']
  ];
  function cmpBtnHTML(p, cls) {
    var on = cmpHas(p.id);
    return '<button class="cmpt' + (cls ? ' ' + cls : '') + (on ? ' on' : '') + '" type="button" data-cmp="' + esc(p.id) + '" aria-pressed="' + on + '" title="Порівняти фарбопульти (до ' + CMP_MAX + ')">' + (on ? '✓ У порівнянні' : '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg> Порівняти') + '</button>';
  }
  function cmpSync() {
    var list = cmpList(), n = list.length;
    $$('[data-cmp]').forEach(function (b) {
      var on = list.indexOf(b.getAttribute('data-cmp')) >= 0;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? '✓ У порівнянні' : '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg> Порівняти';
    });
    var bar = $('#cmpbar');
    if (bar) { $$('[data-cmp-count]', bar).forEach(function (x) { x.textContent = n; }); bar.hidden = n === 0; }
    document.body.classList.toggle('has-cmpbar', n > 0);
  }
  function toggleCmp(id) {
    var p = byId[id]; if (!isGun(p)) return;
    var list = cmpList(), i = list.indexOf(id);
    if (i >= 0) { list.splice(i, 1); cmpIds = list; cmpSave(); cmpSync(); toast('Прибрано з порівняння'); }
    else {
      if (list.length >= CMP_MAX) { toast('Можна порівняти до ' + CMP_MAX + ' фарбопультів — приберіть один'); return; }
      list.push(id); cmpIds = list; cmpSave(); cmpSync(); toast('Додано до порівняння (' + list.length + '/' + CMP_MAX + ')');
    }
    if (openModalEl && openModalEl === $('#cmpmodal')) renderCompare();
  }
  function renderCompare() {
    var body = $('#cmpbody'); if (!body) return;
    var list = cmpList().map(function (id) { return byId[id]; });
    if (!list.length) {
      body.innerHTML = '<div class="cempty"><svg class="ico cempty__ico" viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>Ще нічого не обрано.<br>Натисніть «Порівняти» на картці фарбопульта — можна до ' + CMP_MAX + ' шт.<br><br><a class="btn btn--y" href="#/c/guns">До фарбопультів</a></div>';
      return;
    }
    var specs = list.map(gunSpecs), n = list.length;
    var head = '<div class="cmp__l cmp__l--h">Фарбопульт</div>' + list.map(function (p) {
      return '<div class="cmp__h">' +
        '<button class="cmp__rm" type="button" data-cmp-rm="' + esc(p.id) + '" aria-label="Прибрати «' + esc(p.name) + '» з порівняння">✕</button>' +
        '<button class="cmp__img" type="button" data-open="' + esc(p.id) + '" aria-label="' + esc(p.name) + '"><img ' + mainImg(p, SZ_SM) + ' alt="' + esc(p.name) + '" width="200" height="200"></button>' +
        '<span class="cmp__cat">' + esc(p.category_name) + '</span>' +
        '<button class="cmp__name" type="button" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
        '<div class="cmp__price">' + pillHTML(p) + '</div>' +
        '<button class="btn btn--y cmp__add" type="button" data-add="' + esc(p.id) + '"><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg> В кошик</button>' +
      '</div>';
    }).join('');
    var rowsHTML = CMP_ROWS.filter(function (r) { return specs.some(function (s) { return s[r[0]]; }); }).map(function (r) {
      return '<div class="cmp__l">' + esc(r[1]) + '</div>' + specs.map(function (s) {
        return '<div class="cmp__v' + (s[r[0]] ? '' : ' cmp__v--na') + '">' + esc(s[r[0]] || '—') + '</div>';
      }).join('');
    }).join('');
    var stock = '<div class="cmp__l">Наявність</div>' + list.map(function (p) { return '<div class="cmp__v">' + stockHTML(p) + '</div>'; }).join('');
    body.innerHTML = (n < 2 ? '<p class="cmp__hint">Додайте ще ' + (n === 1 ? 'один-два фарбопульти' : '') + ' — кнопка «Порівняти» на картці товару.</p>' : '') +
      '<div class="cmp" style="--n:' + n + '">' + head + rowsHTML + stock + '</div>' +
      '<p class="cnote cmp__note">Характеристики — з опису товару та даних виробника на сайті; «—» означає, що даних немає. Дюзу, систему та комплектацію уточнюйте в Telegram.</p>' +
      '<div class="cmp__acts"><button class="btn btn--o" type="button" data-cmp-clear><svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg> Очистити</button><a class="btn btn--y" href="#/c/guns">+ Додати ще</a></div>';
    fillPhotos();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t) {
      if (e.target.hasAttribute && e.target.hasAttribute('data-close')) { hideModal(); return; }
      if (!lb.open && e.target.closest && e.target.closest('#pm .pm__img.is-zoomable') && !e.target.closest('.spin')) lbOpen(pmGalIndex()); // тап по головному фото → повний екран
      return;
    }
    if (t.hasAttribute('data-lb-close')) { lbClose(); return; }
    if (t.hasAttribute('data-lb-step')) { lbGo(+t.getAttribute('data-lb-step'), true); return; }
    if (t.hasAttribute('data-lb-open')) { lbOpen(pmGalIndex()); return; }
    if (t.hasAttribute('data-spin-open')) { pmState.spinOn = true; spinOpen(); return; }
    if (t.hasAttribute('data-spin-close')) { pmState.spinOn = false; pmState.spinCur = 0; pmState.spinHold = 0; spinStop(); var sb = $('#pm .pm__360'); if (sb) sb.focus({ preventScroll: true }); return; }
    statClick(t);
    if (t.hasAttribute('data-close')) { e.preventDefault(); hideModal(); return; }
    if (t.hasAttribute('data-map')) { track('карта', 'Як доїхати (Google Maps, ST Service)'); return; } // repair banner: link opens Google Maps in a new tab
    if (t.hasAttribute('data-consult')) { e.preventDefault(); consultEvent(); track('консультація', 'Отримати консультацію (форма)'); openConsult(); return; } // 17.12.2026: форма на сайті → orders/* → бот пише Alex; без «Старт» // 02.11.2026: бот ?start=consult — одразу сповіщає Alex
    if (t.hasAttribute('data-order')) { var op = byId[t.getAttribute('data-order')]; if (op) track('замовити/' + op.id, 'Замовити: ' + op.name); return; } // no preventDefault: link opens the bot as usual
    if (t.hasAttribute('data-open')) { if (t.tagName === 'A') { if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); } location.hash = '#/p/' + t.getAttribute('data-open'); return; } // GB-57: <a href="/p/<id>/"> відкриває картку в SPA; Ctrl/⌘-клік — статична сторінка
    if (t.hasAttribute('data-add')) {
      e.preventDefault(); e.stopPropagation();
      var p = byId[t.getAttribute('data-add')];
      if (!p) return;
      addToCart(p.id, firstRealVi(p), 1, cartSrc(t)); // 22.11: перший / типовий варіант; змінити можна в кошику // 23.12: без прибраного «без затверджувача»
      t.classList.add('is-added'); setTimeout(function () { t.classList.remove('is-added'); }, 700);
      return;
    }
    if (t.hasAttribute('data-radd')) {
      e.preventDefault(); e.stopPropagation();
      var rp = byId[t.getAttribute('data-radd')];
      if (rp) { addToCart(rp.id, firstRealVi(rp), 1, cartSrc(t)); t.classList.add('is-added'); setTimeout(function () { t.classList.remove('is-added'); }, 700); }
      return;
    } // «Разом з цим купують»: в кошик без закриття картки (перший варіант; зміна в кошику)
    if (t.hasAttribute('data-var')) { selectVariant(+t.getAttribute('data-var')); return; }
    if (t.hasAttribute('data-gal-step')) { galGo(+t.getAttribute('data-gal-step'), true); return; }
    if (t.hasAttribute('data-gal-to')) { galGo(+t.getAttribute('data-gal-to'), false); return; }
    if (t.hasAttribute('data-vid')) { playVideo(+t.getAttribute('data-vid')); return; }
    if (t.hasAttribute('data-vid-link')) { var vp = byId[pmState.id]; if (vp) track('відео/' + vp.id, 'Відео (посилання): ' + vp.name); return; }
    if (t.hasAttribute('data-q')) { pmState.qty = Math.max(1, (parseInt($('#pmq').value, 10) || 1) + +t.getAttribute('data-q')); $('#pmq').value = pmState.qty; return; }
    if (t.hasAttribute('data-addpm')) { pmState.qty = Math.max(1, parseInt($('#pmq').value, 10) || 1); if (fcOn(byId[pmState.id]) && !fcKeyOfVi(byId[pmState.id], pmState.vi)) { toast('Оберіть, будь ласка, комплектацію'); return; } addToCart(pmState.id, pmState.vi, pmState.qty, cartSrc(t)); if (fcOn(byId[pmState.id])) { var fcn = fcAddAccToCart(pmState.qty); if (fcn.length) toast('Додано: ' + byId[pmState.id].name + ' + ' + fcn.join(', ')); } return; }
    if (t.hasAttribute('data-fc-acc')) { if (t.disabled) return; pmState.fcAcc = pmState.fcAcc || {}; pmState.fcAcc[t.getAttribute('data-fc-acc')] = t.getAttribute('data-fc-v') === '1'; var sc0 = $('#pmodal .modal__box'), st0 = sc0 ? sc0.scrollTop : 0; renderProduct(); if (sc0) sc0.scrollTop = st0; var nb = $('#pm [data-fc-acc="' + t.getAttribute('data-fc-acc') + '"][data-fc-v="' + t.getAttribute('data-fc-v') + '"]'); if (nb && t.matches(':focus-visible')) nb.focus({ preventScroll: true }); return; }
    if (t.hasAttribute('data-cmp')) { toggleCmp(t.getAttribute('data-cmp')); return; }
    if (t.hasAttribute('data-cmp-rm')) { var ri = cmpIds.indexOf(t.getAttribute('data-cmp-rm')); if (ri >= 0) cmpIds.splice(ri, 1); cmpSave(); cmpSync(); renderCompare(); return; }
    if (t.hasAttribute('data-cmp-clear')) { cmpIds = []; cmpSave(); cmpSync(); if (openModalEl && openModalEl === $('#cmpmodal')) renderCompare(); toast('Порівняння очищено'); return; }
    if (pickClick(t)) return;
    if (t.hasAttribute('data-open-pick')) { e.preventDefault(); if (location.hash !== '#pick') { if (!/^#\/p\/|^#cart|^#compare|^#code/.test(location.hash)) lastListHash = location.hash || '#/'; location.hash = '#pick'; } else { renderPick(); showModal('#pickmodal'); } return; }
    if (t.hasAttribute('data-open-cmp')) { e.preventDefault(); if (location.hash !== '#compare') { if (!/^#\/p\/|^#cart/.test(location.hash)) lastListHash = location.hash || '#/'; location.hash = '#compare'; } else { renderCompare(); showModal('#cmpmodal'); } return; }
    if (t.hasAttribute('data-cclear-ask')) { cartClearAsk = true; renderCart(); var y = $('#cartbody [data-cclear-yes]'); if (y) y.focus({ preventScroll: true }); return; }
    if (t.hasAttribute('data-cclear-no')) { cartClearAsk = false; renderCart(); var b = $('#cartbody [data-cclear-ask]'); if (b) b.focus({ preventScroll: true }); return; }
    if (t.hasAttribute('data-cclear-yes')) {
      cartClearAsk = false;
      if (window.AlexBes && AlexBes.clearCart) AlexBes.clearCart(); else { cart = []; orphans = []; saveCart(); updateBadges(); renderCart(); }
      toast('Кошик очищено'); track('кошик/очищено-кнопкою', 'Кошик очищено кнопкою');
      return;
    }
    if (t.hasAttribute('data-open-cart')) { cartClearAsk = false; e.preventDefault(); if (location.hash !== '#cart') { if (!/^#\/p\//.test(location.hash)) lastListHash = location.hash || '#/'; location.hash = '#cart'; } else { renderCart(); showModal('#cmodal'); } return; }
    if (t.hasAttribute('data-cstep')) { var cs = +t.getAttribute('data-cstep'), sec = $('#cartbody [data-csec="' + cs + '"]'), box = $('#cmodal .modal__box'); cstepSet(cs); if (sec && box) box.scrollTo({ top: Math.max(0, sec.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12), behavior: 'smooth' }); return; }
    if (t.hasAttribute('data-cq')) { var i = +t.getAttribute('data-cq'); cart[i].qty = Math.max(1, cart[i].qty + +t.getAttribute('data-d')); saveCart(); updateBadges(); renderCart(); return; }
    if (t.hasAttribute('data-rm')) { cart.splice(+t.getAttribute('data-rm'), 1); saveCart(); updateBadges(); renderCart(); return; }
    if (t.hasAttribute('data-botcart')) {
      if (needPayment()) { e.preventDefault(); return; }
      var bu = null;
      try { bu = siteOrderLink(); } catch (err) { bu = null; }
      if (!bu) { t.setAttribute('href', CONFIG.orderBot + '?start=' + botCartPayload()); track('бот/кошик', 'Бот для замовлень (кошик)'); markPending(); return; } // звичайне посилання
      e.preventDefault();
      var bw = window.open(bu, '_blank'); // синхронно в обробнику кліку — не блокується
      if (bw) { try { bw.opener = null; } catch (err) {} } else location.href = bu;
      t.setAttribute('href', bu);
      return;
    }
    if (t.hasAttribute('data-send') || t.hasAttribute('data-wa') || t.hasAttribute('data-viber')) {
      if (needPayment()) { e.preventDefault(); return; }
      var dch = t.hasAttribute('data-send') ? 'telegram-personal' : (t.hasAttribute('data-wa') ? 'whatsapp' : 'viber');
      var ordId = submitChannelOrder(dch);
      var mtxt = msgTextWithPay(ordId);
      if (t.hasAttribute('data-send')) {
        var tgu = CONFIG.orderTelegram + '?text=' + encodeURIComponent(mtxt);
        var tw = window.open(tgu, '_blank'); if (!tw) location.href = tgu;
        return;
      }
      if (t.hasAttribute('data-wa')) {
        var wau = CONFIG.whatsapp + '?text=' + encodeURIComponent(mtxt);
        var ww = window.open(wau, '_blank'); if (!ww) location.href = wau;
        return;
      }
      if (t.hasAttribute('data-viber')) {
        var vmob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        copyText(mtxt).then(function (ok) { toast(ok ? 'Текст замовлення скопійовано — вставте його в чат' : 'Скопіюйте текст замовлення з розділу «Текст замовлення»'); });
        location.href = vmob ? 'viber://forward?text=' + encodeURIComponent(mtxt) : 'viber://chat?number=' + encodeURIComponent(String(CONFIG.phone || '+380995264262'));
        return;
      }
      return;
    }
    if (t.hasAttribute('data-copy') || t.hasAttribute('data-ig')) {
      if (needPayment()) { e.preventDefault(); return; }
      markPending();
    }
    if (t.hasAttribute('data-ig')) saveMsgOrder('instagram'); else if (t.hasAttribute('data-copy')) saveMsgOrder('copy'); // спитаємо «Очистити кошик?», коли повернуться
    if (t.hasAttribute('data-copy')) { copyText(orderText()).then(function (ok) { toast(ok ? 'Текст замовлення скопійовано' : 'Не вдалося скопіювати — виділіть текст нижче'); if (!ok) $('.preview').open = true; }); return; }
    if (t.hasAttribute('data-ig')) {
      copyText(orderText()).then(function (ok) { toast(ok ? 'Instagram не підставляє текст сам — він уже скопійований, просто вставте в чат' : 'Відкрийте «Текст замовлення» і скопіюйте вручну'); if (!ok) $('.preview').open = true; });
      window.open(CONFIG.instagram, '_blank', 'noopener');
      return;
    }
    // 08.10.2026: старий обробник [data-share] (Telegram з текстом замовлення) прибрано — він спрацьовував і на кнопці «Поділитися» товару
    if (t.id === 'more') { renderMore(); return; }
    if (t.hasAttribute('data-brand')) {
      // brand logo cards: Meiji -> category, Palinal -> search across all Palinal categories
      e.preventDefault();
      var bq = t.getAttribute('data-brand-q') || '', bh = t.getAttribute('href') || '#/';
      $('#q').value = bq; state.q = bq;
      if ((location.hash || '#/') !== bh) history.pushState(null, '', bh);
      catScrollPending = true; route();
      return;
    }
    if (t.hasAttribute('data-back-cats') || (t.closest('.ctiles, #chips, #catlist') && t.getAttribute('href') === location.hash && /^#\/c\//.test(location.hash))) { // назад до плиток; повторний тап по відкритому розділу — теж
      e.preventDefault(); catScrollSkip = true; location.hash = '#/'; setTimeout(function () { var ct = $('#cattiles'); if (ct && !ct.hidden && ct.offsetParent) scrollToEl(ct); else window.scrollTo({ top: 0, behavior: 'smooth' }); }, 60); return;
    }
    if (t.hasAttribute('data-go-chips')) { e.preventDefault(); var to = t.getAttribute('data-go-chips') || '#/'; var same = location.hash === to || (to === '#/' && location.hash === '');
      if (to === '#/') { // «Каталог» у нижньому меню → до списку розділів (чіпів)
        if (!same) { catScrollSkip = true; location.hash = to; }
        setTimeout(function () { var c = $('#chips'); if (c && c.getBoundingClientRect().height) window.scrollTo({ top: Math.max(0, Math.round(c.getBoundingClientRect().top + window.scrollY - stickyOffset() - 12)), behavior: reducedMotion() ? 'instant' : 'smooth' }); else scrollToResults(); }, 80);
      } else if (same) scrollToResults(); else { catScrollPending = true; location.hash = to; }
      return; }
    if (t.tagName === 'A' && !t.target && !t.hasAttribute('data-focus-search') && isCatHref(t.getAttribute('href') || '')) { // чіпи, бокове меню, банери, текстові посилання на розділи
      var ch = t.getAttribute('href'), cur = location.hash || '#/';
      if (ch === cur || (ch === '' && cur === '#/')) scrollToResults(); else catScrollPending = true;
    }
    if (t.hasAttribute('data-focus-search')) { e.preventDefault(); if (location.hash !== '#/' && !/^#\/c\//.test(location.hash)) location.hash = '#/'; window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(function () { $('#q').focus(); }, 250); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.hasAttribute('data-cvi')) { setCartVariant(+t.getAttribute('data-cvi'), t.value); return; }
    if (t && t.getAttribute && t.getAttribute('data-f') === 'payment') {
      form.payment = t.value; save('alexbes_form', form);
      var o = $('#otext'); if (o) o.textContent = orderText();
      var box = t.closest && t.closest('.cpay'); if (box) box.classList.remove('cpay--err');
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'q') { state.q = t.value.trim(); renderGridSearch(); return; }
    if (t.hasAttribute('data-f')) { var fk = t.getAttribute('data-f'); if (fk === 'phone') { var mv = maskPhone(t.value); if (mv !== t.value) t.value = mv; } form[fk] = t.value; save('alexbes_form', form); var o = $('#otext'); if (o) o.textContent = orderText(); if (fk === 'payment') { var box = t.closest && t.closest('.cpay'); if (box) box.classList.remove('cpay--err'); } if (fk !== 'note') formChanged('input'); if (fk === 'phone' && CLIENT_DISCS && Object.keys(CLIENT_DISCS).length) { clearTimeout(phoneDiscT); phoneDiscT = setTimeout(function () { if (openModalEl && openModalEl === $('#cmodal')) renderCart(); }, 450); } return; }
    if (t.hasAttribute('data-ci')) { var i = +t.getAttribute('data-ci'); cart[i].qty = Math.max(1, parseInt(t.value, 10) || 1); saveCart(); updateBadges(); var o2 = $('#otext'); if (o2) o2.textContent = orderText(); return; }
  });
  function renderGridSearch() {
    // search is global (all categories) like the reference; category chip resets to "all"
    if (state.q && state.cat !== 'all') { state.cat = 'all'; history.replaceState(null, '', '#/'); lastListHash = '#/'; }
    renderGrid();
    if (state.q && window.scrollY > $('#catalog').offsetTop + 200) $('#catalog').scrollIntoView({ behavior: 'smooth' });
  }
  $('#sort').addEventListener('change', function () { state.sort = this.value; renderGrid(); });
  document.addEventListener('keydown', function (e) {
    if (lb.open) { // повноекранний перегляд фото
      if (e.key === 'Escape') { e.preventDefault(); lbClose(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); lbGo(e.key === 'ArrowLeft' ? -1 : 1, true); }
      else if (e.key === '+' || e.key === '=' || e.key === '-') { var r = lb.el.getBoundingClientRect(); lbZoomTo(lb.s * (e.key === '-' ? 1 / 1.5 : 1.5), r.left + r.width / 2, r.top + r.height / 2, false); }
      return;
    }
    if (e.key === 'Escape') { hideModal(); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && openModalEl && openModalEl === $('#pmodal') && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) { if (spin) { spinTouch(); spinShow(Math.round(spin.pos) + (e.key === 'ArrowLeft' ? -1 : 1) * Math.max(1, Math.round(spin.n / 36))); spinAria(); spinResume(); } else galGo(e.key === 'ArrowLeft' ? -1 : 1, true); }
  });
  window.addEventListener('hashchange', route);

  /* ---------- Firebase bridge (js/fb.js is optional: if it never loads, everything above works from static data) ---------- */
  var BASE = {}; ALL_STATIC.forEach(function (p) { BASE[p.id] = p; });
  // 17.12.2026 (GB-57): адреса статичної сторінки товару (лише ті, що в sitemap; партнерські/приховані — без посилання)
  var NOSEO = { 'gun-mini-08': 1, 'pdr-hook': 1 };
  function seoHref(p) { var b = p && BASE[p.id]; return b && b.category !== 'partners' && !b.hidden && !NOSEO[p.id] && !/vens/i.test(p.id + ' ' + (b.name || '')) ? '/p/' + encodeURIComponent(p.id) + '/' : ''; }
  var STATIC_ORDER = ALL_STATIC.slice(); // разом із прихованими за замовчуванням (адмінка може їх показати)
  var STATIC_IDX = {}; STATIC_ORDER.forEach(function (p, i) { STATIC_IDX[p.id] = i; });
  // promo з Firestore повністю замінює позначки каталогу (в т.ч. «Гаряча пропозиція»: код hot, порожньо = зняти). Полів, яких у документі немає, не затираємо. hidden — окремо, нижче.
  var EDITABLE = ['name', 'category', 'price_eur', 'price_old_eur', 'price_label', 'in_stock', 'description', 'promo', 'variants', 'code', 'brand', 'gallery', 'videos'];
  function catName(id) { return catById[id] ? catById[id].name : id; }
  // docs: [{id, ...fields}] from Firestore products/{id}. Doc with a static id overrides that product's fields;
  // new ids are appended (sorted into their category); hidden:true removes the product from the public catalog.
  /* 16.10.2026: налаштування з адмінки — службові документи products/_cfg (курс, акції до дати, промокоди), products/_ord-<розділ>
     (порядок товарів у розділі). hidden:true, дані — JSON у description (поля дозволені чинними правилами Firestore). */
  var SETTINGS = { rate: null, promos: [], codes: [] }, ORD = {}, lastDocs = null, promoTimer = 0, POTD = '';
  var BASE_RATE = CONFIG.uahRate;
  function readSettings(docs) {
    var cfg = null; ORD = {}; QTY = {}; CLIENT_DISCS = {};
    POTD = '';
    docs.forEach(function (d) {
      if (d.id === '_qty') { try { var q = JSON.parse(d.description || '{}'); if (q && typeof q === 'object') Object.keys(q).forEach(function (k) { if (typeof q[k] === 'number') QTY[k] = Math.floor(q[k]); }); } catch (e) {} }
      else if (d.id === '_potd') { // 23.12.2026: «Вибір дня» знову читаємо (зі зведеного products/_catalog)
        try { var pd = JSON.parse(d.description || '{}'); var pid = pd && typeof pd.id === 'string' ? pd.id.trim() : ''; if (/^[\w-]{1,80}$/.test(pid)) POTD = pid; } catch (e) {}
      }
      else if (d.id === '_cfg') { try { cfg = JSON.parse(d.description || '{}'); } catch (e) { cfg = null; } }
      else if (d.id === '_discs') {
        try {
          var dm = JSON.parse(d.description || '{}');
          if (dm && typeof dm === 'object') Object.keys(dm).forEach(function (k) {
            var v = dm[k] | 0; if (k && v >= 1 && v <= 90) CLIENT_DISCS[k] = v;
          });
        } catch (e) {}
      }
      else if (/^_ord-[\w-]{1,60}$/.test(d.id)) { try { var a = JSON.parse(d.description || '[]'); if (Array.isArray(a)) ORD[d.id.slice(5)] = a.filter(function (x) { return typeof x === 'string'; }); } catch (e) {} }
    });
    // 24.12.2026: об'єднані абразиви — збережений порядок абразивів, після нього збережений порядок SANDWOX
    if (ORD.sandwox && ORD.sandwox.length) {
      var baseA = ORD.abraz && ORD.abraz.length ? ORD.abraz.slice() : ALL_STATIC.filter(function (p) { return p.category === 'abraz' && !/^sandwox-/i.test(p.id) && !/sandwox/i.test(p.brand || ''); }).map(function (p) { return p.id; });
      ORD.sandwox.forEach(function (id) { if (baseA.indexOf(id) < 0) baseA.push(id); });
      ORD.abraz = baseA;
    }
    cfg = cfg && typeof cfg === 'object' ? cfg : {};
    var r = Number(cfg.rate);
    SETTINGS = { rate: r >= 20 && r <= 200 ? r : null, promos: Array.isArray(cfg.promos) ? cfg.promos : [], codes: Array.isArray(cfg.codes) ? cfg.codes : [] };
    CONFIG.uahRate = SETTINGS.rate || BASE_RATE;
  }
  function timedPromo(p, now) { // найбільша активна знижка: на товар або на його розділ
    var best = null;
    SETTINGS.promos.forEach(function (x) {
      if (!x || !(x.pct >= 1 && x.pct <= 90) || !(x.until > now) || (x.from && x.from > now)) return;
      if (!((x.t === 'p' && x.id === p.id) || (x.t === 'c' && inCatX(p, x.id)))) return;
      if (!best || x.pct > best.pct) best = x;
    });
    return best;
  }
  function applyTimed(p, x) {
    var one = function (o) { return o && o.price_eur != null && oldOf(o) == null ? Object.assign({}, o, { price_old_eur: o.price_eur, price_eur: discEur(o.price_eur, x.pct) }) : o; };
    var q = one(p);
    if (q === p && !(p.variants || []).some(function (v) { return v && v.price_eur != null && oldOf(v) == null; })) return; // уже зі знижкою — не накладаємо
    if (q === p) q = Object.assign({}, p);
    if (Array.isArray(q.variants)) q.variants = q.variants.map(one);
    q.promoUntil = x.until;
    Object.assign(p, q);
  }
  var PRICE_KEYS = { price_eur: 1, price_old_eur: 1, price_label: 1, variants: 1 };
  function applyRemote(docs) {
    lastDocs = docs = (docs || []);
    readSettings(docs.filter(function (d) { return d && /^_(cfg|ord-|site$|qty$|discs$|potd$|b-|catalog$|sale50$)/.test(d.id || ''); }));
    readSale50(docs);
    docs = docs.filter(function (d) { return !(d && /^_(cfg|ord-|site$|qty$|discs$|potd$|b-|catalog$|sale50$)/.test(d.id || '')); });
    var list = [], seen = {};
    STATIC_ORDER.forEach(function (bp) { list.push(bp); });
    (docs || []).forEach(function (d) { if (d && typeof d.id === 'string' && /^[\w-]{1,80}$/.test(d.id)) seen[d.id] = d; });
    var extra = Object.keys(seen).filter(function (id) { return !BASE[id]; }).map(function (id) { return seen[id]; });
    extra.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    var out = [];
    list.concat(extra).forEach(function (bp) {
      var d = seen[bp.id], p;
      if (BASE[bp.id]) p = Object.assign({}, BASE[bp.id]);
      else p = { id: bp.id, category: '', name: '', description: '', price_eur: null, price_label: null, variants: null, price_note: '', price_uah_original: null, source: [], photo: PLACEHOLDER, in_stock: 'Наявність уточнюйте', flag: null, code: '' };
      if (d) {
        var dn = discNorm(BASE[bp.id], d); // знижка з каталогу не губиться через старі правки ціни в адмінці
        // 17.10.2026: price_set_at у products.json (ISO-дата) — ціна з каталогу новіша за стару правку в адмінці, тож ціна з адмінки ігнорується, доки її не змінять знову
        var psa = BASE[bp.id] && BASE[bp.id].price_set_at ? Date.parse(BASE[bp.id].price_set_at) : 0;
        var oldPrice = psa > 0 && !((Number(d.updatedAt) || 0) > psa);
        // 17.11.2026: category_set_at у products.json — розділ з каталогу новіший за стару правку в адмінці, тож категорія з адмінки ігнорується, доки її не змінять знову
        var csa = BASE[bp.id] && BASE[bp.id].category_set_at ? Date.parse(BASE[bp.id].category_set_at) : 0;
        var oldCat = csa > 0 && !((Number(d.updatedAt) || 0) > csa);
        EDITABLE.forEach(function (k) { if (dn[k] !== undefined && !(oldPrice && PRICE_KEYS[k]) && !(oldCat && k === 'category')) p[k] = dn[k]; });
        if (BASE[p.id] && BASE[p.id].variant_axes && /уточн[^\n]{0,20}дюз/i.test(p.price_label || '')) p.price_label = BASE[p.id].price_label || null; // 23.10: дюза/голова тепер обираються — стара підказка з адмінки зайва
        if (p.price_eur !== null && typeof p.price_eur !== 'number') p.price_eur = parseFloat(p.price_eur) || null;
        if (p.price_old_eur != null && typeof p.price_old_eur !== 'number') p.price_old_eur = parseFloat(p.price_old_eur) || null;
        if (p.variants && !(Array.isArray(p.variants) && p.variants.length)) p.variants = null;
        if (p.price_label === '') p.price_label = null;
        p.hasPhoto = !!d.hasPhoto;
      }
      // 01.12.2026: visible_set_at у products.json — видимість з каталогу новіша за стару правку «приховати» в адмінці, доки її не змінять знову
      var vsa = BASE[bp.id] && BASE[bp.id].visible_set_at ? Date.parse(BASE[bp.id].visible_set_at) : 0;
      var oldHide = d && vsa > 0 && !((Number(d.updatedAt) || 0) > vsa);
      if (d && d.hidden !== undefined && !oldHide ? d.hidden : p.hidden) return; // правка адмінки (true/false) важливіша за hidden із products.json
      delete p.hidden;
      mergeCat(p); // 24.12.2026: правка адмінки з розділом «Абразиви SANDWOX» -> об'єднані абразиви
      if (p.category === 'pdr' || p.category === 'cn') p.category = (BASE[p.id] && BASE[p.id].category) || 'budget'; // 17.11: розділу «Інструменти» більше немає // 22.10: розділу «Додаткове обладнання» більше немає // 16.10: розділу «ПДР» немає
      if (CAT_ALIAS[p.category] && !catById[p.category]) { if (!p.sub) p.sub = p.category; p.category = CAT_ALIAS[p.category][0]; }
      if (!catById[p.category]) { if (BASE[p.id]) p.category = BASE[p.id].category; else return; }
      if (HIDDEN_CATS[p.category]) return;
      p.category_name = catName(p.category);
      out.push(p);
    });
    var now = Date.now(), next = Infinity;
    if (SETTINGS.promos.length) out.forEach(function (p) { var x = timedPromo(p, now); if (x) applyTimed(p, x); });
    SETTINGS.promos.forEach(function (x) { if (x && x.until > now) next = Math.min(next, x.until); if (x && x.from > now) next = Math.min(next, x.from); });
    clearTimeout(promoTimer);
    if (next < Infinity && next - now < 2e9) promoTimer = setTimeout(function () { if (lastDocs) applyRemote(lastDocs); }, next - now + 500); // акція закінчилась — ціни повертаються самі
    applySale50(out);
    PRODUCTS = out; byId = {}; index = {};
    PRODUCTS.forEach(function (p) { byId[p.id] = p; indexProduct(p); });
    CATS.forEach(function (c) { c.count = PRODUCTS.filter(function (p) { return inCatX(p, c.id); }).length; });
    splitCart(allLines()); saveCart(true); updateBadges();
    renderCats(); renderBanner();
    renderGrid(); cmpSync(); renderRecent();
    if (openModalEl && openModalEl === $('#pmodal') && pmState.id) { if (byId[pmState.id]) renderProduct(); else hideModal(); }
    else if (openModalEl && openModalEl === $('#cmodal')) renderCart();
    else if (openModalEl && openModalEl === $('#cmpmodal')) renderCompare();
    else if (!openModalEl) { var hm = (location.hash || '').match(/^#\/p\/([\w-]+)/); if (hm && byId[hm[1]]) openProduct(hm[1]); } // link to a product that only exists in Firestore
  }
  var photoLoader = null, photoReq = {};
  function fillPhotos() {
    if (!photoLoader) return;
    $$('img[data-ph]').forEach(function (img) {
      var id = img.getAttribute('data-ph');
      if (photoData[id]) { img.src = photoData[id]; img.removeAttribute('data-ph'); return; }
      if (photoReq[id]) return;
      photoReq[id] = Promise.resolve().then(function () { return photoLoader(id); }).then(function (url) {
        if (typeof url === 'string' && /^data:image\//.test(url)) {
          photoData[id] = url;
          $$('img[data-ph="' + id + '"]').forEach(function (im) { im.src = url; im.removeAttribute('data-ph'); });
        }
      }, function () { delete photoReq[id]; });
    });
  }
  /* ---------- 03.10.2026: «Вибране», «Нещодавно переглянуті», «Поділитися», «Купити в один клік» ----------
     Усе локально (localStorage), без нових залежностей. Швидке замовлення йде тим самим шляхом, що й кошик:
     документ orders/<id> у Firestore (orderWriter із js/fb.js) → адмінка «Замовлення»; посилання o_<id> — у Telegram-бот.
     Маркер «Швидке замовлення» — на початку text і в note (окремого поля правила Firestore не дозволяють). */
  var SITE_URL = 'https://alexbes.com.ua/';
  var QUICK_MARK = 'Швидке замовлення';
  function svgI(d, sz) { return '<svg viewBox="0 0 24 24" width="' + (sz || 20) + '" height="' + (sz || 20) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>'; }
  var IC = {
    heart: '<path class="i-fill" d="M12 20.3s-7.4-4.5-9.1-9.3C1.7 7.5 4 4.5 7.4 4.5c1.9 0 3.5 1 4.6 2.7 1.1-1.7 2.7-2.7 4.6-2.7 3.4 0 5.7 3 4.5 6.5-1.7 4.8-9.1 9.3-9.1 9.3z"/>',
    share: '<path d="M12 3.5v11"/><path d="m7.8 7.7 4.2-4.2 4.2 4.2"/><path d="M5.5 12.5v5.8A2.2 2.2 0 0 0 7.7 20.5h8.6a2.2 2.2 0 0 0 2.2-2.2v-5.8"/>',
    wa: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9 9.5c.3 2.4 2.1 4.2 4.5 4.5l1-1.2 2 .9c-.2 1.2-1.2 1.8-2.3 1.8A6 6 0 0 1 8 9.3c0-1.1.6-2.1 1.8-2.3l.9 2z"/>',
    bolt: '<path d="M13.2 2.8 5 13.4h6.2l-1.3 7.8 8.2-10.6h-6.2z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16 9.6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    tg: '<path d="M21.2 4.2 2.9 11.3c-.8.3-.8 1.4 0 1.7l4.6 1.6 1.8 5.5c.2.7 1.1.9 1.6.4l2.6-2.5 4.6 3.4c.6.4 1.4.1 1.6-.6l3-15.4c.2-.8-.6-1.5-1.3-1.2z"/><path d="m7.5 14.6 9.8-6.6-6.9 7.6"/>',
    chat: '<path d="M12 3.5c-4.8 0-8.5 3.2-8.5 7.6 0 2.5 1.2 4.6 3.2 6v3.4l3.2-1.9c.7.1 1.4.2 2.1.2 4.8 0 8.5-3.3 8.5-7.7S16.8 3.5 12 3.5z"/><path d="M9.2 8.6c.4 1.9 1.9 3.8 4.2 4.8"/>',
    link: '<path d="M10.3 13.7a4.2 4.2 0 0 0 5.9 0l2.9-2.9a4.2 4.2 0 0 0-5.9-5.9l-1.1 1.1"/><path d="M13.7 10.3a4.2 4.2 0 0 0-5.9 0l-2.9 2.9a4.2 4.2 0 0 0 5.9 5.9l1.1-1.1"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    phone: '<path d="M6.6 3.5h2.6l1.4 4.2-2 1.4a12.5 12.5 0 0 0 6.3 6.3l1.4-2 4.2 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>'
  };

  /* --- Вибране --- */
  var favs = (function () { var a = load('alexbes_favs', []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }).map(aliasId).filter(function (x, i, arr) { return arr.indexOf(x) === i; }).slice(0, 300) : []; })(); // lakmerge-20261009: aliasId
  function isFav(id) { return favs.indexOf(id) >= 0; }
  function favList() { return favs.filter(function (id) { return byId[id]; }); }
  function favBtnHTML(p, cls) {
    var on = isFav(p.id);
    return '<button class="favb ' + cls + (on ? ' is-on' : '') + '" type="button" data-fav="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Прибрати з вибраного' : 'Додати у вибране') + ': ' + esc(p.name) + '" title="' + (on ? 'У вибраному' : 'У вибране') + '">' + svgI(IC.heart, cls === 'favb--pm' ? 19 : 18) + (cls === 'favb--pm' ? '<span>' + (on ? 'У вибраному' : 'У вибране') + '</span>' : '') + '</button>';
  }
  function toggleFav(id) {
    var p = byId[id]; if (!p) return;
    var on = !isFav(id);
    if (on) favs.unshift(id); else favs = favs.filter(function (x) { return x !== id; });
    save('alexbes_favs', favs);
    track('вибране/' + (on ? 'додано' : 'прибрано') + '/' + id, (on ? 'Вибране +: ' : 'Вибране −: ') + p.name);
    $$('[data-fav="' + id + '"]').forEach(function (b) {
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on);
      b.setAttribute('aria-label', (on ? 'Прибрати з вибраного' : 'Додати у вибране') + ': ' + p.name);
      b.title = on ? 'У вибраному' : 'У вибране';
      var s = b.querySelector('span'); if (s) s.textContent = on ? 'У вибраному' : 'У вибране';
    });
    toast(on ? 'Додано у вибране' : 'Прибрано з вибраного');
    renderCats(); markCats(); updateBadges();
    if (on) $$('.tab--fav .tab__ico').forEach(function (ic) { ic.classList.remove('bump'); void ic.offsetWidth; ic.classList.add('bump'); }); // «стрибок» сердечка в нижньому меню
    if (state.cat === 'fav' && !openModalEl) renderGrid();
  }
  function markCats() { $$('[data-cat]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-cat') === state.cat); }); }

  /* --- Нещодавно переглянуті (до 8) --- */
  var RECENT_MAX = 8;
  var recent = (function () { var a = load('alexbes_recent', []); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }).map(aliasId).filter(function (x, i, arr) { return arr.indexOf(x) === i; }).slice(0, 16) : []; })(); // lakmerge-20261009
  function pushRecent(id) {
    recent = [id].concat(recent.filter(function (x) { return x !== id; })).slice(0, 16); // запас на приховані товари
    save('alexbes_recent', recent);
    renderRecent();
  }
  function renderRecent() {
    var sec = $('#recent'), ul = $('#recent-list'); if (!sec || !ul) return;
    var list = recent.filter(function (id) { return byId[id]; }).slice(0, RECENT_MAX);
    sec.hidden = !list.length;
    ul.innerHTML = list.map(function (id) {
      var p = byId[id];
      return '<li class="rv__it"><button class="rv__card" type="button" data-open="' + esc(p.id) + '"><span class="rv__img"><img ' + mainImg(p, SZ_SM) + ' alt="" loading="lazy" decoding="async" width="160" height="160"></span>' +
        '<span class="rv__n">' + esc(p.name) + '</span><span class="rv__p">' + (hasPrice(p) ? uah(p.price_eur) + (oldOf(p) != null ? ' <s class="rv__old">' + uah(oldOf(p)) + '</s>' : '') : 'Ціну уточнюйте') + '</span></button></li>';
    }).join('');
    fillPhotos();
  }

  /* --- нижній аркуш (швидке замовлення, меню «Поділитися») --- */
  var sheetFocus = null, sheetKind = null;
  function sheetOpen(kind, html, label) {
    var sh = $('#sheet'); if (!sh) return;
    sheetFocus = document.activeElement; sheetKind = kind;
    $('#sheetbody').innerHTML = html;
    sh.querySelector('.sheet__box').setAttribute('aria-label', label || '');
    sh.setAttribute('data-kind', kind);
    sh.hidden = false;
    var f = sh.querySelector('[data-autofocus]') || sh.querySelector('.sheet__x');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 30);
  }
  function sheetClose() {
    var sh = $('#sheet'); if (!sh || sh.hidden) return false;
    sh.hidden = true; sheetKind = null; $('#sheetbody').innerHTML = '';
    if (sheetFocus && sheetFocus.focus && sheetFocus.isConnected) { try { sheetFocus.focus({ preventScroll: true }); } catch (e) {} }
    return true;
  }

  /* --- Поділитися --- */
  // 08.10.2026 (Alex): ділимося лише назвою й посиланням — без ціни й тексту замовлення.
  // Товар -> статична сторінка p/<id>/ (og:image = перше фото, JPEG img/og/<id>.jpg; _work/gen_product_pages.py) — відкривається одразу на товарі.
  // Розділ -> c/<cat>/ (og-картка + перехід у #/c/<cat>[/<sub>]; _work/gen_cat_pages.py). Товари лише з адмінки / без сторінки -> #/p/<id>.
  function productUrl(p) { return BASE[p.id] && !/vens/i.test(p.id + ' ' + (BASE[p.id].name || '')) ? SITE_URL + 'p/' + encodeURIComponent(p.id) + '/' : SITE_URL + '#/p/' + encodeURIComponent(p.id); }
  function catShareUrl() {
    if (!catById[state.cat]) return SITE_URL + '#/c/' + state.cat; // «Акції», «Новинки», «Ексклюзив»
    var tail = [state.sub, catKeepsBrand() ? state.brand : ''].filter(Boolean).join('/');
    return SITE_URL + 'c/' + encodeURIComponent(state.cat) + '/' + (tail ? '#' + tail : '');
  }
  function shareLink(title, url, key) {
    if (navigator.share) {
      navigator.share({ title: title, url: url }).then(function () { track('поділитися/системне/' + key, 'Поділитися (системне меню): ' + title); },
        function (e) { if (!e || e.name !== 'AbortError') shareMenu(title, url, key); });
      return;
    }
    shareMenu(title, url, key);
  }
  function shareProduct(id) { var p = byId[id]; if (p) shareLink(p.name, productUrl(p), p.id); }
  function shareCat() {
    if (state.cat === 'all' || state.cat === 'fav') return;
    var t = catLabel(state.cat);
    if (state.sub && subItem(state.cat, state.sub)) t += ' · ' + subName(state.cat, state.sub);
    if (catKeepsBrand() && state.brand) t += ' · ' + brandName(state.brand);
    shareLink(t + ' — Alex_bes', catShareUrl(), 'c/' + state.cat);
  }
  function shareMenu(title, url, key) {
    track('поділитися/меню/' + key, 'Поділитися (меню): ' + title);
    sheetOpen('share',
      '<h3 class="sheet__ttl" id="sheet-ttl">Поділитися</h3><p class="sheet__sub">' + esc(title) + '</p>' +
      '<div class="shr">' +
        '<a class="shr__it" href="https://t.me/share/url?url=' + encodeURIComponent(url) + '" target="_blank" rel="noopener" data-shr="telegram" data-shr-id="' + esc(key) + '" data-autofocus>' + svgI(IC.tg, 22) + '<span>Telegram</span></a>' +
        '<a class="shr__it" href="viber://forward?text=' + encodeURIComponent(url) + '" data-shr="viber" data-shr-id="' + esc(key) + '">' + svgI(IC.chat, 22) + '<span>Viber</span></a>' +
        '<button class="shr__it" type="button" data-shr="copy" data-shr-id="' + esc(key) + '" data-url="' + esc(url) + '">' + svgI(IC.link, 22) + '<span>Копіювати посилання</span></button>' +
      '</div><p class="sheet__url">' + esc(url) + '</p>', 'Поділитися');
  }

  /* --- Купити в один клік --- */
  function normPhoneUA(s) { // 0XX XXX XX XX | +380… | 380… | 80… → "+380 XX XXX XX XX" або null
    var d = String(s || '').replace(/\D/g, '');
    if (d.length === 12 && d.slice(0, 3) === '380') d = '0' + d.slice(3);
    else if (d.length === 11 && d.slice(0, 2) === '80') d = d.slice(1);
    else if (d.length === 9) d = '0' + d;
    if (!/^0[3-9]\d{8}$/.test(d)) return null;
    return '+380 ' + d.slice(1, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 8) + ' ' + d.slice(8);
  }
  var quick = null; // { id, vi, qty, busy }
  function quickLine(p, vi, qty) {
    var v = variantOf(p, vi), up = unitPrice(p, vi);
    return { name: p.name + (v ? ' (' + (fcLabel(p, vi) || uahText(v.label)).replace(/\u00a0/g, ' ') + ')' : ''), up: up, sum: up != null ? toUah(up) * qty : null };
  }
  function quickOpen(id, mode) {
    var p = byId[id]; if (!p) return; var tg = mode === 'tg' || mode === 'wa', wa = mode === 'wa'; // 22.10: «WhatsApp» — та сама форма, канал «WhatsApp» // 22.10: «Telegram» на картці / в липкій панелі — та сама форма, канал «Telegram особисто»
    var vi = pmState.id === id ? pmState.vi : firstRealVi(p), qty = pmState.id === id ? Math.max(1, Math.min(999, parseInt(($('#pmq') || {}).value, 10) || 1)) : 1;
    quick = { id: id, vi: vi, qty: qty, busy: false, tg: tg, wa: wa };
    quick.acc = (pmState.id === id && fcOn(p)) ? fcAccSel().map(function (a) { return a.id; }) : []; // 24.12: додатки FINER-CORE
    var L = quickLine(p, vi, qty);
    if (quick.acc.length && L.sum != null) { var qax = quick.acc.map(function (x) { return byId[x]; }); L = { name: L.name, up: L.up, sum: L.sum + fcAccSumUahIds(quick.acc) * qty, acc: qax }; }
    track('швидке/відкрито/' + id, 'Купити в один клік (відкрито): ' + p.name);
    sheetOpen('quick',
      '<h3 class="sheet__ttl" id="sheet-ttl">' + (wa ? svgI(IC.wa, 20) + 'Замовити в WhatsApp' : tg ? svgI(IC.tg, 20) + 'Замовити в Telegram' : svgI(IC.bolt, 20) + 'Купити в один клік') + '</h3>' +
      '<div class="qk__item"><img ' + mainImg(p, SZ_SM) + ' alt="" width="64" height="64"><div><b>' + esc(L.name) + '</b><span>' + qty + ' шт' + (L.sum != null ? ' · ' + fmtUah(L.sum).replace(/ /g, '\u00a0') : ' · ціну уточнимо') + '</span>' + (L.acc ? L.acc.map(function (a) { return '<span>+ ' + esc(a.name) + ' · ' + qty + ' шт · ' + fmtUah(toUah(a.price_eur) * qty).replace(/ /g, '\u00a0') + '</span>'; }).join('') : '') + '</div></div>' +
      '<form class="qk__form" id="qkform" novalidate>' +
        '<label>Ім’я<input name="name" maxlength="100" autocomplete="name" required value="' + esc(form.name || '') + '" data-autofocus></label>' +
        '<label>Телефон<input name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" required placeholder="0XX XXX XX XX" value="' + esc(form.phone || '') + '"></label>' +
        '<p class="qk__err" id="qkerr" role="alert" hidden></p>' +
        '<button class="btn btn--y btn--full qk__go" type="submit">' + (wa ? 'Продовжити в WhatsApp' : tg ? 'Продовжити в Telegram' : 'Надіслати замовлення') + '</button>' +
        (tg ? '<p class="qk__note">Замовлення збережеться, і відкриється чат з Alex у ' + (wa ? 'WhatsApp' : 'Telegram') + ' з готовим текстом — просто надішліть його.</p>' : '') +
        '<p class="qk__note">Alex зателефонує або напише вам, щоб підтвердити ціну, наявність і деталі замовлення.</p>' +
      '</form>', wa ? 'Замовити в WhatsApp' : tg ? 'Замовити в Telegram' : 'Купити в один клік');
    fillPhotos();
  }
  function quickErr(msg, field) {
    var e = $('#qkerr'); if (e) { e.textContent = msg; e.hidden = !msg; }
    $$('#qkform input').forEach(function (i) { i.classList.toggle('is-bad', !!field && i.name === field); i.setAttribute('aria-invalid', !!field && i.name === field); });
    if (field) { var f = $('#qkform input[name="' + field + '"]'); if (f) f.focus(); }
  }
  function quickSubmit() {
    if (!quick || quick.busy) return;
    var p = byId[quick.id]; if (!p) return;
    var f = $('#qkform'), name = clipS(f.elements.name.value, 100), phone = normPhoneUA(f.elements.phone.value);
    if (name.length < 2) return quickErr('Вкажіть, будь ласка, ім’я.', 'name');
    if (!phone) return quickErr('Перевірте номер телефону: формат 0XX XXX XX XX або +380 XX XXX XX XX.', 'phone');
    quickErr('');
    form.name = name; form.phone = phone; save('alexbes_form', form);
    var L = quickLine(p, quick.vi, quick.qty), v = variantOf(p, quick.vi);
    var it = { id: clipS(p.id, 80), name: clipS(p.name, 300), qty: quick.qty, price_uah: L.up != null ? toUah(L.up) : null };
    if (v) it.variant = clipS(uahText(v.label).replace(/\u00a0/g, ' '), 200);
    var text = [(quick.tg ? 'Замовлення з сайту ' + CONFIG.siteName + (quick.wa ? ' (WhatsApp)' : ' (Telegram)') : QUICK_MARK + ' (в один клік) з сайту ' + CONFIG.siteName), '',
      '1. ' + L.name + ' — ' + quick.qty + ' шт' + (L.up != null ? ' × ' + uahTxt(L.up) + ' = ' + fmtUah(L.sum) : ' — ціну уточнити'),
      '', "Ім'я: " + name, 'Телефон: ' + phone, '', 'Передзвоніть, будь ласка, для підтвердження.'].join('\n');
    var qAcc = (quick.acc || []).filter(function (x) { return fcAccOk(x); }).map(function (x) { return byId[x]; }); // 24.12
    if (qAcc.length) {
      var tl = text.split('\n'), gi = tl.indexOf('1. ' + L.name + ' — ' + quick.qty + ' шт' + (L.up != null ? ' × ' + uahTxt(L.up) + ' = ' + fmtUah(L.sum) : ' — ціну уточнити'));
      var extra = qAcc.map(function (a, k) { return (k + 2) + '. ' + a.name + ' — ' + quick.qty + ' шт × ' + uahTxt(a.price_eur) + ' = ' + fmtUah(toUah(a.price_eur) * quick.qty); });
      if (gi >= 0) tl.splice.apply(tl, [gi + 1, 0].concat(extra));
      text = tl.join('\n');
      if (L.sum != null) text = text.replace('Передзвоніть, будь ласка, для підтвердження.', 'Разом: ' + fmtUah((L.sum || 0) + qAcc.reduce(function (s2, a) { return s2 + toUah(a.price_eur) * quick.qty; }, 0)) + '\n\nПередзвоніть, будь ласка, для підтвердження.');
    }
    var qsum = L.sum != null ? L.sum : 0;
    if (qAcc.length && L.sum != null) qsum += qAcc.reduce(function (s2, a) { return s2 + toUah(a.price_eur) * quick.qty; }, 0);
    var qAccSale = qAcc.reduce(function (s2, a) { return s2 + (saleExempt(a) ? toUah(a.price_eur) * quick.qty : 0); }, 0);
    var qAccGuns = qAcc.reduce(function (s2, a) { return s2 + (discExempt(a) ? toUah(a.price_eur) * quick.qty : 0); }, 0), qAccSum = qAcc.reduce(function (s2, a) { return s2 + toUah(a.price_eur) * quick.qty; }, 0);
    var qparts = { sum: qsum, eligible: (discExempt(p) || saleExempt(p) ? 0 : qsum - qAccSum) + (qAccSum - qAccGuns - qAccSale), sale: (saleExempt(p) ? qsum - qAccSum : 0) + qAccSale, guns: (discExempt(p) ? qsum - qAccSum : 0) + qAccGuns, qlines: [{ id: p.id, up: L.up != null ? toUah(L.up) : null, qty: quick.qty }].concat(qAcc.map(function (a) { return { id: a.id, up: toUah(a.price_eur), qty: quick.qty }; })) };
    var qm = acctMeta(qparts);
    if (quick.tg) { qm = qm || { id: '_acct', uid: '' }; qm.ch = quick.wa ? 'whatsapp' : 'telegram-personal'; text = text.replace('Передзвоніть, будь ласка, для підтвердження.', 'Підтвердіть, будь ласка, замовлення.'); }
    var qit = [it].concat(qAcc.map(function (a) { return { id: clipS(a.id, 80), name: clipS(a.name, 300), qty: quick.qty, price_uah: toUah(a.price_eur) }; }));
    if (qm) qit.push(qm);
    if (qm && qm.discountAmount) { qsum = qm.total; text += '\n\n' + (qm.discountKind === 'bonus' ? 'Знижка бонусами' : 'Знижка ' + qm.discountPct + '% ' + (qm.discountLabel || (qm.promoCode ? 'за промокодом ' + qm.promoCode : 'персональна'))) + (qm.discountGuns ? ' (на фарбопульти не діє)' : '') + ': −' + fmtUah(qm.discountAmount) + '. Разом зі знижкою: ' + fmtUah(qsum); }
    if (qm && qm.bonusMode === 'earn' && qm.bonusEarn) text += '\n\nВибір: зібрати бонуси — +' + qm.bonusEarn + ' після оплати';
    else if (qm && qm.bonusMode === 'disc') text += '\n\nВибір: отримати знижку — нові бонуси за це замовлення не нараховуються';
    else if (discInfo(qparts) && discExempt(p)) { text += '\n\n' + DISC_GUNS_NOTE; }
    var data = { v: 1, items: JSON.stringify(qit), count: 1 + qAcc.length, total_uah: Math.min(1e9, qsum), ask: L.up != null ? 0 : 1,
      text: clipS(text, 6000), name: name, phone: phone, note: quick.wa ? 'WhatsApp' : quick.tg ? 'Telegram особисто' : QUICK_MARK + ' (в один клік)' };
    var id = genOrderId(), btn = $('#qkform .qk__go');
    if (quick.tg) { // вікно відкриваємо одразу (у межах кліку — без блокування спливаючих вікон), запис у базу — паралельно
      var tq = quick; tq.busy = true;
      var msgBase = quick.wa ? CONFIG.whatsapp : CONFIG.orderTelegram, msgName = quick.wa ? 'WhatsApp' : 'Telegram';
      try { window.open(msgBase + '?text=' + encodeURIComponent(text + '\n\nЗамовлення №' + id.slice(0, 6).toUpperCase() + '\n' + productUrl(p)), '_blank', 'noopener'); } catch (e) {}
      var tw = null; try { tw = orderWriter ? orderWriter(id, data) : null; } catch (e) { tw = null; }
      if (tw && typeof tw.then === 'function') tw.then(function () { rememberOrder(id, data); stat(tq.wa ? 'o_wa' : 'o_tg', (tq.wa ? 'o_wa:' : 'o_tg:') + id); track('telegram/надіслано/' + p.id, 'Замовлення в Telegram (збережено): ' + p.name); formChanged('order'); },
        function (e) { try { console.warn('tg order not saved', e && e.code); } catch (x) {} track('telegram/помилка/' + p.id, 'Замовлення в Telegram (не збережено): ' + p.name); });
      tq.busy = false;
      $('#sheetbody').innerHTML = '<div class="qk__done"><span class="qk__ok">' + svgI(IC.check, 44) + '</span>' +
        '<h3 class="sheet__ttl" id="sheet-ttl">Надішліть повідомлення в ' + msgName + '</h3>' +
        '<p>' + esc(L.name) + ' — ' + tq.qty + ' шт.</p><p>Відкрився чат з Alex у ' + msgName + ' із готовим текстом замовлення. Якщо чат не відкрився — натисніть кнопку нижче.</p>' +
        '<p class="qk__no">Номер замовлення: <b>' + esc(id.slice(0, 6).toUpperCase()) + '</b></p>' +
        '<a class="btn btn--o btn--full" href="' + esc(msgBase + '?text=' + encodeURIComponent(text + '\n\nЗамовлення №' + id.slice(0, 6).toUpperCase())) + '" target="_blank" rel="noopener">' + svgI(tq.wa ? IC.wa : IC.tg, 18) + 'Відкрити ' + msgName + '</a>' +
        '<button class="btn btn--y btn--full" type="button" data-sheet-close>Готово</button></div>';
      return;
    }
    quick.busy = true; if (btn) { btn.disabled = true; btn.textContent = 'Надсилаємо…'; }
    var done = false, q = quick;
    function fail(why) {
      if (done) return; done = true; q.busy = false;
      track('швидке/помилка/' + p.id, 'Купити в один клік (не надіслано: ' + why + '): ' + p.name);
      if (sheetKind !== 'quick' || quick !== q) return;
      $('#sheetbody').innerHTML = '<div class="qk__done qk__done--err"><h3 class="sheet__ttl" id="sheet-ttl">Не вдалося надіслати автоматично</h3>' +
        '<p>Схоже, з’єднання недоступне. Замовте цей товар у WhatsApp або зателефонуйте — це займе хвилину.</p>' +
        '<a class="btn btn--bot btn--full" href="' + CONFIG.whatsapp + '" target="_blank" rel="noopener" data-waq="' + esc(p.id) + '">' + svgI(IC.wa, 18) + 'Замовити в WhatsApp</a>' +
        '<a class="btn btn--o btn--full" href="tel:' + CONFIG.phone + '">' + svgI(IC.phone, 18) + 'Подзвонити ' + CONFIG.phoneLabel + '</a></div>';
    }
    var w = null;
    try { w = orderWriter ? orderWriter(id, data) : null; } catch (e) { w = null; }
    if (!w || typeof w.then !== 'function') return fail('немає з’єднання з базою');
    var to = setTimeout(function () { fail('тайм-аут'); }, 12000);
    w.then(function () {
      clearTimeout(to); if (done) return; done = true; q.busy = false; rememberOrder(id, data);
      track('швидке/надіслано/' + p.id, 'Купити в один клік (надіслано): ' + p.name);
      formChanged('order');
      if (sheetKind !== 'quick' || quick !== q) return;
      $('#sheetbody').innerHTML = '<div class="qk__done"><span class="qk__ok">' + svgI(IC.check, 44) + '</span>' +
        '<h3 class="sheet__ttl" id="sheet-ttl">Дякуємо! Замовлення прийнято</h3>' +
        '<p>' + esc(L.name) + ' — ' + q.qty + ' шт.</p>' +
        '<p>Alex зв’яжеться з вами за номером <b>' + esc(phone) + '</b>, щоб підтвердити ціну, наявність і деталі.</p>' +
        '<p class="qk__no">Номер замовлення: <b>' + esc(id.slice(0, 6).toUpperCase()) + '</b></p>' +
        '<button class="btn btn--y btn--full" type="button" data-sheet-close>Готово</button></div>';
      var ok = $('#sheetbody .btn--y'); if (ok) ok.focus({ preventScroll: true });
    }, function (e) { clearTimeout(to); try { console.warn('quick order not saved', e && e.code); } catch (x) {} fail(e && e.code ? e.code : 'помилка запису'); });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-sheet-close], [data-fav], [data-share], [data-share-cat], [data-quick], [data-tgq], [data-waq], [data-shr], [data-recent-clear]') : null;
    if (!t) return;
    if (t.hasAttribute('data-sheet-close')) { e.preventDefault(); sheetClose(); return; }
    if (t.hasAttribute('data-fav')) { e.preventDefault(); e.stopPropagation(); toggleFav(t.getAttribute('data-fav')); return; }
    if (t.hasAttribute('data-share')) { e.preventDefault(); e.stopPropagation(); shareProduct(t.getAttribute('data-share')); return; }
    if (t.hasAttribute('data-share-cat')) { e.preventDefault(); e.stopPropagation(); shareCat(); return; }
    if (t.hasAttribute('data-quick')) { e.preventDefault(); quickOpen(t.getAttribute('data-quick')); return; }
    if (t.hasAttribute('data-tgq')) { e.preventDefault(); e.stopPropagation(); quickOpen(t.getAttribute('data-tgq'), 'tg'); return; }
    if (t.hasAttribute('data-waq')) { e.preventDefault(); e.stopPropagation(); quickOpen(t.getAttribute('data-waq'), 'wa'); return; }
    if (t.hasAttribute('data-recent-clear')) { e.preventDefault(); recent = []; save('alexbes_recent', recent); renderRecent(); return; }
    if (t.hasAttribute('data-shr')) {
      var ch = t.getAttribute('data-shr'), sid = t.getAttribute('data-shr-id'), sp = byId[sid] || { name: sid };
      track('поділитися/' + ch + '/' + sid, 'Поділитися (' + ch + '): ' + (sp ? sp.name : sid));
      if (ch === 'copy') { e.preventDefault(); copyText(t.getAttribute('data-url')).then(function (ok) { toast(ok ? 'Посилання скопійовано' : 'Не вдалося скопіювати'); if (ok) sheetClose(); }); }
      else setTimeout(sheetClose, 300);
    }
  }, true);
  document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'qkform') { e.preventDefault(); quickSubmit(); } });
  document.addEventListener('submit', function (e) { if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-pcode')) { e.preventDefault(); pcodeMsg = ''; applyCode(e.target.elements.pcode.value); } });
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-pcode-x]'); if (b) { e.preventDefault(); pcodeMsg = ''; applyCode(''); } });
  document.addEventListener('change', function (e) { var t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-bon-use')) { save(BON_USE_KEY, !!t.checked); renderCart(); } });
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-bmode]'); if (!t) return; var v = t.getAttribute('data-bmode'); if (v === 'earn' || v === 'disc') { save(BON_MODE_KEY, v); renderCart(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('#sheet') && !$('#sheet').hidden) { e.preventDefault(); e.stopImmediatePropagation(); sheetClose(); } }, true);

  window.AlexBes = {
    applyRemote: applyRemote,
    // лише для локального перегляду / скрінів: не пише в Firestore
    setPhotoLoader: function (fn) { photoLoader = fn; fillPhotos(); },
    getCart: allLines,
    // 28.12.2026 (Alex): «Очистити увесь кошик» у кабінеті — повністю: видимі позиції й orphans, localStorage, бейджі,
    // відкритий кошик; saveCart() без silent → слухачі (js/fb.js) записують порожній кошик в акаунт Firestore
    clearCart: function () {
      cart = []; orphans = [];
      saveCart(); updateBadges(); dropPending(); promptHide(); lastOrder = null; orderFail = null;
      if (openModalEl && openModalEl === $('#cmodal')) renderCart();
    },
    setCart: function (lines) { splitCart(lines); saveCart(true); updateBadges(); if (openModalEl && openModalEl === $('#cmodal')) renderCart(); },
    onCartChange: function (fn) { cartListeners.push(fn); },
    getForm: function () { return Object.assign({}, form); },
    setAcct: function (a) { acct = a && a.uid ? { uid: a.uid, phone: a.phone || '' } : null; bonusLoad(); if (openModalEl && openModalEl === $('#cmodal')) renderCart(); },
    myOrders: function () { return acct && acct.uid ? myOrders(acct.uid) : []; },
    // 17.12.2026 (GB-54): бонуси — fb.js дає читача запису products/<id> (лише читання), кабінет бере стан звідси
    setBonusLoader: function (fn) { bonLoader = typeof fn === 'function' ? fn : null; bonusLoad(true); },
    bonus: function () { return bonusNow(); },
    bonusLoad: function (force) { discsRefresh(); bonusLoad(force); },
    setDiscsLoader: function (fn) { discsLoader = typeof fn === 'function' ? fn : null; },
    onBonus: function (fn) { if (typeof fn === 'function') bonListeners.push(fn); },
    bonusOrdKey: bonOrdKey,
    // 18.12.2026 (t1349u): кнопка «Придбати за бонуси» в кабінеті. Кошик з товарами поза «Фарбопультами» і бонусів ≥ 777 → увімкнути «Списати бонуси» й відкрити кошик;
    // інакше — до каталогу. Повертає 'cart' | 'catalog'.
    buyWithBonuses: function () {
      var parts = cartDiscParts(), b = bonusNow(), toCart = cart.length > 0 && parts.sum > 0 && !!b && b.avail >= BON_MIN_SPEND;
      if (b && b.avail >= BON_MIN_SPEND) { save(BON_USE_KEY, true); save(BON_MODE_KEY, 'earn'); } // 20.12.2026 (t1384u): оплата накопиченими бонусами — і коли кошик ще порожній
      if (toCart) {
        if (location.hash === '#cart') { renderCart(); showModal('#cmodal'); } else location.hash = '#cart';
        return 'cart';
      }
      if (/^#\/p\//.test(location.hash) || location.hash === '#cart') location.hash = lastListHash && lastListHash !== '#cart' ? lastListHash : '#/';
      var cat = $('#catalog') || $('#grid'); if (cat && cat.scrollIntoView) setTimeout(function () { cat.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
      return 'catalog';
    },
    setOrderWriter: function (fn) { orderWriter = typeof fn === 'function' ? fn : null; },
    setCartEventWriter: function (fn) { cartEvWriter = typeof fn === 'function' ? fn : null; if (cartEvWriter) { var q = cartEvQ; cartEvQ = []; q.forEach(cartEvSend); } },
    setStatWriter: function (fn) { statWriter = typeof fn === 'function' ? fn : null; if (statWriter) { var q = statQ; statQ = []; q.forEach(function (x) { statSend(x[0], x[1]); }); } },
    setAdminViews: setAdminViews,
    onFormChange: function (fn) { formListener = typeof fn === 'function' ? fn : null; },
    // профіль змінено явно (сторінка профілю / інший пристрій) → перезаписати поля кошика переданими значеннями
    setForm: function (f) { var ch = false; ['name', 'phone', 'city'].forEach(function (k) { if (typeof f[k] === 'string' && f[k] !== (form[k] || '')) { form[k] = f[k]; ch = true; } }); if (ch) { save('alexbes_form', form); if (openModalEl && openModalEl === $('#cmodal')) renderCart(); } },
    fillForm: function (f) { var ch = false; ['name', 'phone', 'city'].forEach(function (k) { if (f[k] && !form[k]) { form[k] = f[k]; ch = true; } }); if (ch) { save('alexbes_form', form); if (openModalEl && openModalEl === $('#cmodal')) renderCart(); } },
    showModal: function (sel) { showModal(sel); },
    hideModal: hideModal,
    toast: function (m) { toast(m); },
    track: track,
    gunSpecs: function (id) { return byId[id] ? gunSpecs(byId[id]) : null; },
    relHTML: function (id) { return byId[id] ? relatedHTML(byId[id]) : ''; }, // генерація статичного блоку на /p/
    related: function (id) { var p = byId[id]; return p ? { rule: relRuleOf(p), ids: relatedOf(p).map(function (x) { return x.id; }) } : null; } // перевірка RELATED_RULES з консолі
  };
  // last known Firestore overrides (no photos) — applied instantly so hidden/edited items don't flash; refreshed by js/fb.js
  try { var cachedRemote = load('alexbes_remote', null); if (cachedRemote && Array.isArray(cachedRemote.docs)) applyRemote(cachedRemote.docs); } catch (e) {}

  /* ---------- головний банер-карусель (02.10.2026): 🔧 кузовні роботи (статичний слайд з index.html) + 🔥 Акції + ✅ Новинки ----------
     Слайди акцій/новинок будуються лише з реальних товарів з позначкою «Акція» / «Новинка»; немає таких — слайду немає.
     Свайп — нативний scroll-snap; автопрокрутка ~5 с, пауза при дотику/наведенні/фокусі, поза екраном і у фоновій вкладці;
     prefers-reduced-motion — без автопрокрутки й анімації (лише свайп і крапки). */
  function plural(n, a, b, c) { var m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; }
  /* 08.10.2026 (Alex): на головній лише банер кузовних робіт (статичний слайд у index.html).
     Автослайди «Акції»/«Новинки» з товарів з позначкою промо в адмінці вимкнено — позначки на картках і вкладка «Акції» лишаються.
     Повернути їх: BNR_PROMO = true. Один слайд -> крапок немає (dots.hidden), автопрокрутки немає (bnrPlan: < 2 слайдів). */
  var BNR_PROMO = false;
  var bnr = { el: $('#bnr'), track: $('#bnr-track'), dots: $('#bnr-dots'), i: 0, timer: null, hold: false, holdT: null, vis: true,
    rm: window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false } };
  function bnrPromoSlide(kind, list) {
    var sale = kind === 'sale', n = list.length, href = '#/c/' + kind;
    var ttl = sale ? 'Акції' : 'Новинки';
    var sub = n + ' ' + plural(n, 'товар', 'товари', 'товарів') + ' з позначкою «' + (sale ? 'Акція' : 'Новинка') + '»';
    var items = list.slice(0, 3).map(function (p) {
      return '<span class="bnr__it"><img ' + mainImg(p, SZ_SM) + ' alt="" loading="lazy" decoding="async" width="200" height="200"><span class="bnr__nm">' + esc(p.name) + '</span></span>';
    }).join('');
    return '<div class="bnr__slide bnr__slide--' + kind + '" data-slide="' + kind + '" role="group" aria-roledescription="слайд" aria-label="' + ttl + '">' +
      '<a class="hero__frame bnr__promo" href="' + href + '" data-go-chips="' + href + '">' +
        '<span class="bnr__head"><b class="bnr__ttl">' + (sale ? '<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>' : '<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21.8 10A10 10 0 1 1 17 3.34"/><path d="m9 11 3 3L22 4"/></svg>') + ' ' + ttl + '</b><span class="bnr__sub">' + esc(sub) + '</span></span>' +
        '<span class="bnr__items bnr__items--' + Math.min(n, 3) + '">' + items + '</span>' +
      '</a>' +
      '<a class="btn btn--y hero__btn" href="' + href + '" data-go-chips="' + href + '">' + (sale ? 'Дивитись усі акції' : 'Дивитись усі новинки') + ' (' + n + ') →</a>' +
    '</div>';
  }
  function renderTrust() { var n = PRODUCTS.length; $$('[data-prod-count]').forEach(function (b) { b.textContent = n + ' ' + plural(n, 'товар', 'товари', 'товарів'); }); }
  function renderBanner() {
    renderTrust();
    if (!bnr || !bnr.track) return; // applyRemote() from cache runs before this block is initialised; init calls renderBanner() again
    $$('.bnr__slide[data-slide="sale"], .bnr__slide[data-slide="new"]', bnr.track).forEach(function (s) { s.remove(); });
    var sale = PRODUCTS.filter(isSale), nw = PRODUCTS.filter(isNew);
    var html = BNR_PROMO ? (sale.length ? bnrPromoSlide('sale', sale) : '') + (nw.length ? bnrPromoSlide('new', nw) : '') : '';
    if (html) bnr.track.insertAdjacentHTML('beforeend', html);
    var n = bnrSlides().length;
    bnr.dots.innerHTML = n > 1 ? bnrSlides().map(function (s, i) { return '<button class="bnr__dot" type="button" data-bnr-dot="' + i + '" aria-label="Слайд ' + (i + 1) + ': ' + esc(s.getAttribute('aria-label')) + '"></button>'; }).join('') : '';
    bnr.dots.hidden = n < 2;
    if (bnr.i >= n) bnr.i = 0;
    bnrGo(bnr.i, true); fillPhotos(); bnrPlan(); bnrAnimWatch();
  }
  function bnrSlides() { return $$('.bnr__slide', bnr.track); }
  /* анімація слайдів (03.10.2026): слайд, що увійшов у кадр на ≥60%, отримує .is-on (CSS запускає появу тексту, Ken Burns, відблиск);
     коли слайд повністю пішов з кадру — .is-on знімається, тож при наступній появі анімація стартує заново.
     Лише CSS transform/opacity; prefers-reduced-motion або без IntersectionObserver — клас .bnr--anim не ставиться, усе статичне й видиме. */
  var bnrIO = null;
  function bnrAnimWatch() {
    if (!bnr.track) return;
    if (bnr.rm.matches || !('IntersectionObserver' in window)) { bnr.el.classList.remove('bnr--anim'); return; }
    bnr.el.classList.add('bnr--anim');
    if (!bnrIO) bnrIO = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var s = e.target;
        if (e.intersectionRatio >= 0.6) s.classList.add('is-on');
        else if (!e.isIntersecting || e.intersectionRatio === 0) s.classList.remove('is-on');
      });
    }, { root: bnr.track, threshold: [0, 0.6] });
    var cur = bnrSlides()[bnr.i]; if (cur) cur.classList.add('is-on'); // поточний слайд — одразу, без миготіння до першого колбеку IO
    bnrSlides().forEach(function (s) { if (!s.bnrAnim) { s.bnrAnim = 1; bnrIO.observe(s); } });
  }
  function bnrGo(i, instant) {
    var sl = bnrSlides(), n = sl.length; if (!n) return;
    bnr.i = (i + n) % n;
    bnr.track.scrollTo({ left: bnr.i * bnr.track.clientWidth, behavior: instant || bnr.rm.matches ? 'auto' : 'smooth' });
    bnrDots();
  }
  function bnrDots() { $$('.bnr__dot', bnr.dots).forEach(function (d, k) { d.classList.toggle('on', k === bnr.i); d.setAttribute('aria-current', k === bnr.i ? 'true' : 'false'); }); }
  function bnrPlan() {
    clearTimeout(bnr.timer); bnr.timer = null;
    if (bnr.rm.matches || bnr.hold || !bnr.vis || document.hidden || bnrSlides().length < 2) return;
    bnr.timer = setTimeout(function () { bnrGo(bnr.i + 1); bnrPlan(); }, 5000);
  }
  function bnrHold(on, resumeMs) {
    clearTimeout(bnr.holdT);
    if (on) { bnr.hold = true; bnrPlan(); return; }
    bnr.holdT = setTimeout(function () { bnr.hold = false; bnrPlan(); }, resumeMs || 0);
  }
  if (bnr.track) {
    var bnrRaf = 0;
    bnr.track.addEventListener('scroll', function () { // swipe -> current dot
      if (bnrRaf) return;
      bnrRaf = requestAnimationFrame(function () { bnrRaf = 0; var w = bnr.track.clientWidth || 1, k = Math.round(bnr.track.scrollLeft / w); if (k !== bnr.i) { bnr.i = k; bnrDots(); bnrPlan(); } });
    }, { passive: true });
    bnr.track.addEventListener('touchstart', function () { bnrHold(true); }, { passive: true });
    bnr.track.addEventListener('touchend', function () { bnrHold(false, 7000); }, { passive: true });
    bnr.track.addEventListener('touchcancel', function () { bnrHold(false, 7000); }, { passive: true });
    bnr.el.addEventListener('mouseenter', function () { bnrHold(true); });
    bnr.el.addEventListener('mouseleave', function () { bnrHold(false, 1500); });
    bnr.el.addEventListener('focusin', function () { bnrHold(true); });
    bnr.el.addEventListener('focusout', function () { bnrHold(false, 3000); });
    bnr.dots.addEventListener('click', function (e) { var d = e.target.closest('[data-bnr-dot]'); if (d) { bnrGo(+d.getAttribute('data-bnr-dot')); bnrPlan(); } });
    document.addEventListener('visibilitychange', bnrPlan);
    // 3D-нахил банера за мишею (лише десктоп з точним вказівником, без prefers-reduced-motion): --mx/--my від -1 до 1 на .hero__frame
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var tiltF = null, tiltE = null, tiltRaf = 0;
      bnr.el.addEventListener('pointermove', function (e) {
        if (bnr.rm.matches || e.pointerType !== 'mouse') return;
        tiltE = e; if (tiltRaf) return;
        tiltRaf = requestAnimationFrame(function () {
          tiltRaf = 0; var f = tiltE.target.closest && tiltE.target.closest('.hero__frame');
          if (tiltF && tiltF !== f) { tiltF.style.removeProperty('--mx'); tiltF.style.removeProperty('--my'); }
          tiltF = f; if (!f) return;
          var r = f.getBoundingClientRect(), x = (tiltE.clientX - r.left) / r.width * 2 - 1, y = (tiltE.clientY - r.top) / r.height * 2 - 1;
          f.style.setProperty('--mx', Math.max(-1, Math.min(1, x)).toFixed(3)); f.style.setProperty('--my', Math.max(-1, Math.min(1, y)).toFixed(3));
        });
      });
      bnr.el.addEventListener('mouseleave', function () { if (tiltF) { tiltF.style.removeProperty('--mx'); tiltF.style.removeProperty('--my'); tiltF = null; } });
    }
    if (bnr.rm.addEventListener) bnr.rm.addEventListener('change', function () { bnrPlan(); bnrAnimWatch(); });
    window.addEventListener('resize', function () { bnrGo(bnr.i, true); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { bnr.vis = en[0].isIntersecting; bnrPlan(); }, { threshold: 0.25 }).observe(bnr.el);
  }

  /* ---------- 04.10.2026: «Підібрати фарбу за кодом» (#code) ----------
     Шукає лише серед товарів каталогу (готові кольори PALINAL: emal2k, baza + усе з RAL у назві) за кодом у назві / полі code.
     Нічого не обіцяємо понад каталог: якщо готового кольору немає — чесно пишемо це і пропонуємо уточнити в Telegram.
     «Де знайти код фарби» — загальнодоступні довідки виробників фарб/дилерів (перевірено 04.10.2026):
     bumpersthatdeliver.com/locate-your-paint-code, paintscratch.com/touch-up-paint-codes/paint-code, chipex.co.uk (how-to-find-your-car-paint-code),
     paintnuts.co.uk/pages/find-your-code, centralalbertapaintsupply.ca, fastcarcheck.uk (Renault), car-editor.com (BMW). */
  var CS_MAKES = [
    { k: 'vw', re: /^(vw|volks|фольк|audi|ауд|skoda|škoda|шкод|seat|сеат|cupra|купра)/i, tok: ['VW', 'SKODA', 'AUDI', 'SEAT'], t: 'Volkswagen, Audi, Škoda, Seat' },
    { k: 'toyota', re: /^(toyota|тойот|lexus|лексус)/i, tok: ['TOY', 'TOYOTA', 'LEXUS'], t: 'Toyota, Lexus' },
    { k: 'bmw', re: /^(bmw|бмв|mini|міні)/i, tok: ['BMW'], t: 'BMW, MINI' },
    { k: 'merc', re: /^(merc|мерс|мерседес|benz|бенц|mb$|smart|смарт)/i, tok: ['MERC', 'MERCEDES', 'DB'], t: 'Mercedes-Benz' },
    { k: 'ford', re: /^(ford|форд)/i, tok: ['FORD'], t: 'Ford' },
    { k: 'ren', re: /^(renault|рено|dacia|дачія|дачия)/i, tok: ['REN', 'RENAULT', 'DACIA'], t: 'Renault, Dacia' },
    { k: 'psa', re: /^(peugeot|пежо|citro|сітро|ситро|ds$)/i, tok: ['CITR', 'CITROEN', 'PEUG', 'PEUGEOT'], t: 'Peugeot, Citroën' },
    { k: 'opel', re: /^(opel|опель|vauxhall)/i, tok: ['OPEL'], t: 'Opel' },
    { k: 'hk', re: /^(hyundai|хюнд|хенд|хунд|kia|кіа|киа)/i, tok: ['HYUNDAI', 'KIA'], t: 'Hyundai, Kia' },
    { k: 'honda', re: /^(honda|хонда|acura|акура)/i, tok: ['HONDA'], t: 'Honda, Acura' },
    { k: 'nissan', re: /^(nissan|ніссан|нисан|нісан|infiniti|інфініті)/i, tok: ['NISSAN', 'NISS'], t: 'Nissan, Infiniti' },
    { k: 'gm', re: /^(chevr|шевр|gm$|cadillac|buick|gmc)/i, tok: ['CHEVROLET', 'GM'], t: 'Chevrolet / GM' },
    { k: 'volvo', re: /^(volvo|вольво)/i, tok: ['VOLVO'], t: 'Volvo' },
    { k: 'fiat', re: /^(fiat|фіат|фиат)/i, tok: ['FIAT'], t: 'Fiat' },
    { k: 'lada', re: /^(lada|лада|ваз)/i, tok: ['LADA'], t: 'Lada' },
    { k: 'daf', re: /^daf/i, tok: ['DAF'], t: 'DAF' }
  ];
  // м — місце (1 стійка дверей, 2 під капотом, 3 багажник, 4 бардачок), w — де шукати, ex — приклади формату коду
  var CS_WHERE = [
    { k: 'vw', m: [3], w: 'Наклейка в багажнику — у ніші запасного колеса, під килимком або на кришці багажника; дублюється в сервісній книжці. На наклейці VW код часто з літерою L попереду (LA7W), у каталогах фарб — без неї (A7W).', ex: 'LY9B, LA7W, 2T' },
    { k: 'toyota', m: [1], w: 'Наклейка на стійці дверей водія. Код — після «C/TR»: у записі C/TR 040/FB13 код фарби — 040, а FB13 — код салону.', ex: '040, 202, 1C0, 1D6' },
    { k: 'bmw', m: [1, 2], w: 'Новіші моделі — наклейка на стійці дверей водія; старіші — під капотом, на опорі амортизатора з боку водія.', ex: '475, 300, A96' },
    { k: 'merc', m: [1, 2], w: 'Стійка дверей водія, верхня поперечина радіатора під капотом або внутрішній бік капота. Старі коди — з префіксом DB.', ex: '040, 197, 775, 149' },
    { k: 'ford', m: [1], w: 'Табличка або наклейка на стійці дверей водія; код — у полі PAINT або EXT PNT.', ex: 'J7, D3, ZY' },
    { k: 'ren', m: [1, 2, 3], w: 'Стійка дверей водія або табличка під капотом; на деяких моделях — у багажнику.', ex: 'TEGNE, OV369, KNG' },
    { k: 'psa', m: [1], w: 'Стійка дверей водія або зона дверної завіси.', ex: 'EWP, KTV, M0YG' },
    { k: 'opel', m: [1], w: 'Стійка дверей водія — поле PNT або Body Colour.', ex: '' },
    { k: 'hk', m: [1, 2], w: 'Наклейка на стійці дверей водія (поле PAINT); зрідка — на моторному щиті під капотом.', ex: 'SWP, ABT, UD' },
    { k: 'honda', m: [1], w: 'Наклейка на стійці дверей водія.', ex: 'NH731P, NH578, B92P' },
    { k: 'nissan', m: [1, 2], w: 'Стійка дверей водія або під капотом — на моторному щиті чи на панелі радіатора.', ex: 'KH3, KAD, G41' },
    { k: 'gm', m: [1, 4, 3], w: 'Стійка дверей водія, наклейка Service Parts Identification у бардачку або в ніші запасного колеса. Код — поруч із BC/CC або з префіксом WA чи U: WA926L, U926L і 926L — той самий колір.', ex: 'WA926L, 926L' },
    { k: 'volvo', m: [1, 2], w: 'Наклейка на стійці між передніми й задніми дверима (знизу); на старших моделях — під капотом. Потрібні перші 3 цифри: з «446-46» — 446.', ex: '446' }
  ];
  var CS_SPOTS = ['Стійка дверей водія', 'Під капотом', 'Багажник, ніша запаски', 'Бардачок'];
  var CS_LAT = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'І': 'I', 'К': 'K', 'М': 'M', 'О': 'O', 'Р': 'P', 'Т': 'T', 'Х': 'X', 'У': 'Y' };
  var CS_STOP = { MET: 1, RAL: 1, TOY: 1, REN: 1, BMW: 1, DAF: 1, ALU: 1, VAN: 1 };
  var cs = { code: '', make: '', where: false };
  function csUp(s) { return String(s || '').toUpperCase().replace(/[АВСЕНІКМОРТХУ]/g, function (c) { return CS_LAT[c]; }); }
  function csMake(s) { s = String(s || '').trim(); if (!s) return null; for (var i = 0; i < CS_MAKES.length; i++) if (CS_MAKES[i].re.test(s)) return CS_MAKES[i]; return null; }
  function csIc(d, sz) { return svgI(d, sz || 20); }
  var CS_IC = {
    can: '<path d="M7 6.5h10v12.5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M8.5 6.5V4.5h7v2"/><path d="M7 11h10"/><circle cx="12" cy="15.5" r="1.6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>'
  };
  function csTokens(p) { // токени коду з назви: 'MERC 744/Y BRILLANTSILBER' -> 744, Y? (ні), ...
    var nm = csUp(String(p.name || '').replace(/^Palinal\s+(2K\s+автоемаль|базова\s+фарба)\s+/i, ''));
    var all = nm.split(/[^A-Z0-9]+/).filter(Boolean), makes = [], toks = [];
    all.forEach(function (t) {
      CS_MAKES.forEach(function (m) { if (m.tok.indexOf(t) >= 0 && makes.indexOf(m.k) < 0) makes.push(m.k); });
      if (t === 'RAL' && makes.indexOf('ral') < 0) makes.push('ral');
      if ((t.length >= 2 && t.length <= 7 && /\d/.test(t)) || (t.length === 3 && /^[A-Z]+$/.test(t) && !CS_STOP[t] && !CS_MAKES.some(function (m) { return m.tok.indexOf(t) >= 0; }))) toks.push(t);
    });
    return { nm: nm, makes: makes, toks: toks };
  }
  function csPool() { return PRODUCTS.filter(function (p) { return !p.is_catalog && (p.sub === 'emal2k' || p.sub === 'baza' || /\bRAL\b/i.test(p.name || '')); }); } // is_catalog: каталог-викраска — не фарба, у підбір за кодом не йде
  function csSearch(code, makeStr) {
    var q = csUp(code).replace(/\s+/g, ' ').trim(), mk = csMake(makeStr), out = [];
    if (q.length < 2) return { q: q, mk: mk, list: [] };
    var ral = q.match(/^RAL\s*-?\s*(\d{4})$/) || (/^\d{4}$/.test(q) ? [q, q] : null);
    var whole = q.replace(/[^A-Z0-9]/g, ''), first = q.split('/')[0].replace(/[^A-Z0-9]/g, '');
    var qs = [whole]; if (first && first !== whole) qs.push(first);
    csPool().forEach(function (p) {
      var t = csTokens(p), how = '';
      if (ral && t.makes.indexOf('ral') >= 0 && t.toks.indexOf(ral[1]) >= 0) how = 'ral';
      else if (!/^RAL/.test(q)) {
        qs.forEach(function (c) {
          if (how || c.length < 2) return;
          if (t.toks.indexOf(c) >= 0) how = 'code';
          else if (/^\d{3,4}$/.test(c) && t.toks.some(function (x) { return /^\d+$/.test(x) && x.length >= 3 && +x === +c; })) how = 'code';
          else if (/^L[A-Z0-9]{3}$/.test(c) && t.makes.indexOf('vw') >= 0 && t.toks.indexOf(c.slice(1)) >= 0) how = 'vwl';
          else if (p.code && csUp(p.code).replace(/[^A-Z0-9]/g, '') === c && c.length >= 5) how = 'sku';
        });
        if (!how && /^[A-Z]{4,}$/.test(whole) && t.nm.replace(/[^A-Z]/g, '').indexOf(whole) >= 0) how = 'name';
      }
      if (!how) return;
      var rel = !mk ? 'any' : (t.makes.indexOf(mk.k) >= 0 ? 'same' : (t.makes.filter(function (m) { return m !== 'ral'; }).length ? 'other' : 'any'));
      out.push({ p: p, how: how, rel: rel, makes: t.makes });
    });
    var rank = { same: 0, any: 1, other: 2 };
    out.sort(function (a, b) { return rank[a.rel] - rank[b.rel] || (/^в наявності/i.test(a.p.in_stock || '') ? 0 : 1) - (/^в наявності/i.test(b.p.in_stock || '') ? 0 : 1); });
    return { q: q, mk: mk, list: out.slice(0, 12) };
  }
  function csTgHref(code, make) {
    return CONFIG.orderTelegram + '?text=' + encodeURIComponent('Вітаю! Потрібна фарба за кодом.\nМарка авто: ' + (make || 'не вказано') + '\nКод фарби: ' + (code || '—') + '\nПідкажіть, будь ласка, наявність і підбір кольору.');
  }
  var CS_HOW = { ral: 'Збіг за RAL', code: 'Збіг за кодом', vwl: 'Код VW без L', sku: 'Збіг за артикулом', name: 'Збіг за назвою' };
  function csCard(r) {
    var p = r.p;
    return '<li class="cs__card' + (r.rel === 'other' ? ' cs__card--other' : '') + '">' +
      '<button class="pk__img" type="button" data-open="' + esc(p.id) + '" aria-label="' + esc(p.name) + '"><img ' + mainImg(p, SZ_SM) + ' alt="" width="200" height="200" loading="lazy" decoding="async"></button>' +
      '<div class="pk__cb"><span class="cs__how">' + esc(CS_HOW[r.how]) + '</span><button class="pk__name" type="button" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
      '<div class="pk__price">' + pillHTML(p) + (p.price_label ? ' <small class="muted">' + esc(uahText(p.price_label)) + '</small>' : '') + '</div>' + stockHTML(p) + '</div>' +
      '<button class="cs__add" type="button" data-add="' + esc(p.id) + '" aria-label="Додати «' + esc(p.name) + '» в кошик">' + csIc('<path d="M12 5v14M5 12h14"/>', 18) + '</button></li>';
  }
  function csWhereHTML(mk) {
    var car = '<svg class="cs__car" viewBox="0 0 320 112" role="img" aria-label="Де зазвичай розташована табличка з кодом фарби" focusable="false">' +
      '<path class="cs__body" d="M18 80l7-17c3-6 8-8 16-8.5l50-3.5 28-20c5-4 10-5 19-5h64c10 0 16 2 23 8l27 20 38 5c11 1.6 14 7 14 17v8c0 3-2 5-5 5h-18a22 22 0 0 0-44 0H104a22 22 0 0 0-44 0H24c-4 0-6-3-6-7z"/>' +
      '<path class="cs__glass" d="M126 33l-14 18h56V31h-32c-4 0-7 .7-10 2zM176 31v20h62l-18-15c-4-3-8-5-14-5z"/>' +
      '<path class="cs__line" d="M172 52v34M60 56c8 0 14 2 18 8M270 58v28"/>' +
      '<circle class="cs__wh" cx="82" cy="88" r="16"/><circle class="cs__wh" cx="258" cy="88" r="16"/>' +
      [[176, 66, 1], [52, 64, 2], [286, 68, 3], [122, 50, 4]].map(function (s) {
        var on = mk && mk.m.indexOf(s[2]) >= 0;
        return '<g class="cs__spot' + (on ? ' on' : '') + '"><circle cx="' + s[0] + '" cy="' + s[1] + '" r="10"/><text x="' + s[0] + '" y="' + (s[1] + 4.2) + '" text-anchor="middle">' + s[2] + '</text></g>';
      }).join('') + '</svg>';
    var rows = CS_WHERE.slice().sort(function (a, b) { return (mk && a.k === mk.k ? -1 : 0) - (mk && b.k === mk.k ? -1 : 0); });
    return car + '<ol class="cs__spots">' + CS_SPOTS.map(function (s, i) { return '<li' + (mk && mk.m.indexOf(i + 1) >= 0 ? ' class="on"' : '') + '><b>' + (i + 1) + '</b>' + s + '</li>'; }).join('') + '</ol>' +
      '<p class="cs__tip">' + csIc(CS_IC.info, 16) + '<span>Найчастіше код — на наклейці в отворі дверей водія. Шукайте поля <b>PAINT</b>, <b>COLOR</b>, <b>C/TR</b>, <b>LACK</b> або <b>FARBE</b>. Таблички немає — код за VIN підкаже дилер марки.</span></p>' +
      '<ul class="cs__mk">' + rows.map(function (w) {
        var m = CS_MAKES.filter(function (x) { return x.k === w.k; })[0];
        return '<li' + (mk && mk.k === w.k ? ' class="on"' : '') + '><b>' + esc(m.t) + '</b><span>' + esc(w.w) + '</span>' + (w.ex ? '<small>Приклади кодів: ' + esc(w.ex) + '</small>' : '') + '</li>';
      }).join('') +
      '<li><b>RAL</b><span>Промислова шкала кольорів, не автомобільний код: «RAL» + 4 цифри, напр. RAL 9010. Беруть з документації, проєкту або віяла RAL.</span></li></ul>';
  }
  function csResHTML() {
    var r = csSearch(cs.code, cs.make), q = r.q;
    if (q.length < 2) {
      var n2 = PRODUCTS.filter(function (p) { return p.sub === 'emal2k' && !p.is_catalog; }).length, nb = PRODUCTS.filter(function (p) { return p.sub === 'baza'; }).length;
      return '<p class="cs__intro">Шукаємо серед готових кольорів у каталозі: ' + n2 + ' ' + plural(n2, 'автоемаль', 'автоемалі', 'автоемалей') + ' 2K PALINAL і ' + nb + ' ' + plural(nb, 'базова фарба', 'базові фарби', 'базових фарб') + ' під лак. Введіть код з таблички авто або RAL.</p>';
    }
    var mkName = cs.make.trim(), main = r.list.filter(function (x) { return x.rel !== 'other'; }), other = r.list.filter(function (x) { return x.rel === 'other'; });
    var tg = '<a class="btn btn--bot btn--full cs__tg" href="' + esc(csTgHref(q, mkName)) + '" target="_blank" rel="noopener" data-cs-tg>' + pkIc('tg', 18) + '<span>Замовити підбір у Telegram</span></a>';
    var h = '';
    if (main.length) {
      h += '<h3 class="cs__h">' + csIc(CS_IC.can, 19) + 'Є в каталозі (' + main.length + ')</h3><ul class="cs__list">' + main.map(csCard).join('') + '</ul>' +
        '<p class="cs__warn">' + csIc(CS_IC.info, 15) + '<span>Звірте марку і назву кольору: однаковий код у різних виробників означає різні кольори' + (r.mk ? '' : ' — вкажіть марку авто для точнішого пошуку') + '. Відтінок одного коду також може мати варіанти.</span></p>';
    } else {
      h += '<div class="cs__none"><h3 class="cs__h">' + csIc(CS_IC.can, 19) + 'Готового кольору «' + esc(q) + '»' + (mkName ? ' для ' + esc(mkName) : '') + ' у каталозі зараз немає</h3>' +
        '<p>У каталозі — лише готові кольори PALINAL, і цього коду серед них немає. Уточніть наявність і підбір кольору в Telegram: надішліть марку, модель, рік випуску і код фарби, а краще — фото таблички з кодом.</p></div>';
    }
    if (other.length) h += '<h3 class="cs__h cs__h--sub">Той самий код в іншої марки — це інший колір</h3><ul class="cs__list">' + other.map(csCard).join('') + '</ul>';
    h += '<div class="cs__acts">' + tg + '<a class="btn btn--o" href="tel:' + CONFIG.phone + '">' + csIc(IC.phone, 18) + '<span>' + CONFIG.phoneLabel + '</span></a>' +
      '<a class="btn btn--o" href="#/c/emal2k" data-cs-cat>' + csIc(CS_IC.can, 18) + '<span>Усі готові кольори</span></a></div>';
    if (!main.length && r.mk) { var w = CS_WHERE.filter(function (x) { return x.k === r.mk.k; })[0]; if (w) h += '<p class="cs__wmini">' + csIc(CS_IC.pin, 16) + '<span><b>Де код на ' + esc(r.mk.t) + ':</b> ' + esc(w.w) + '</span></p>'; }
    return h;
  }
  function renderCode() {
    var body = $('#codebody'); if (!body) return;
    if (!$('#csform')) {
      body.innerHTML = '<form class="cs__form" id="csform" autocomplete="off" novalidate>' +
        '<label class="cs__f cs__f--code"><span>Код фарби або RAL</span><input id="cs-code" type="text" maxlength="24" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="Напр.: LY9B, 040, 475, RAL 9010" enterkeyhint="search"></label>' +
        '<label class="cs__f"><span>Марка авто <i>— необов’язково</i></span><input id="cs-make" type="text" maxlength="30" list="cs-makes" autocorrect="off" spellcheck="false" placeholder="Напр.: Toyota" enterkeyhint="search"></label>' +
        '<datalist id="cs-makes">' + ['Volkswagen', 'Audi', 'Škoda', 'Seat', 'Toyota', 'Lexus', 'BMW', 'Mercedes-Benz', 'Ford', 'Renault', 'Dacia', 'Peugeot', 'Citroën', 'Opel', 'Hyundai', 'Kia', 'Honda', 'Nissan', 'Chevrolet', 'Volvo', 'Fiat', 'Lada'].map(function (m) { return '<option value="' + m + '">'; }).join('') + '</datalist>' +
        '<button class="btn btn--y cs__go" type="submit">' + csIc(CS_IC.search, 18) + '<span>Знайти</span></button></form>' +
        '<div class="cs__ex"><span>Приклади:</span>' + ['RAL 9010', 'LY9B', '040', '475', '1G3'].map(function (x) { return '<button type="button" data-cs-ex="' + x + '">' + x + '</button>'; }).join('') + '</div>' +
        '<div id="cs-res" class="cs__res" aria-live="polite"></div>' +
        '<details class="cs__where" id="cs-where"><summary>' + csIc(CS_IC.pin, 20) + '<span>Де знайти код фарби</span>' + csIc('<path d="m6 9 6 6 6-6"/>', 18) + '</summary><div id="cs-wbody"></div></details>';
    }
    $('#cs-code').value = cs.code; $('#cs-make').value = cs.make;
    csUpdate();
  }
  function csUpdate() {
    var res = $('#cs-res'); if (!res) return;
    res.innerHTML = csResHTML();
    var wb = $('#cs-wbody'); if (wb) wb.innerHTML = csWhereHTML(CS_WHERE.filter(function (w) { var m = csMake(cs.make); return m && w.k === m.k; })[0] || null);
    fillPhotos();
  }
  var csTimer = null, csTracked = '';
  function csTrack() { var key = cs.code.trim() + '|' + cs.make.trim(); if (cs.code.trim().length >= 2 && key !== csTracked) { csTracked = key; track('код-фарби', 'Фарба за кодом: ' + key); } }
  function openCode(q) {
    if (typeof q === 'string' && q) cs.code = q;
    if (location.hash !== '#code') { if (!/^#\/p\/|^#cart|^#compare|^#pick/.test(location.hash)) lastListHash = location.hash || '#/'; location.hash = '#code'; }
    else { renderCode(); showModal('#codemodal'); }
  }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || (t.id !== 'cs-code' && t.id !== 'cs-make')) return;
    cs[t.id === 'cs-code' ? 'code' : 'make'] = t.value;
    clearTimeout(csTimer); csTimer = setTimeout(function () { csUpdate(); }, 220);
  });
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'csform') return;
    e.preventDefault(); clearTimeout(csTimer);
    cs.code = $('#cs-code').value; cs.make = $('#cs-make').value; csUpdate(); csTrack();
    var r = $('#cs-res'), bx = $('#codemodal .modal__box'); if (r && bx && window.innerWidth < 761) bx.scrollTo({ top: Math.max(0, r.offsetTop - 12), behavior: 'smooth' });
    if (document.activeElement && document.activeElement.blur && window.innerWidth < 761) document.activeElement.blur();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-open-code],[data-cs-ex],[data-cs-where],[data-cs-tg],[data-cs-cat]'); if (!t) return;
    if (t.hasAttribute('data-open-code')) { e.preventDefault(); openCode(t.hasAttribute('data-code-q') ? state.q : null); return; }
    if (t.hasAttribute('data-cs-ex')) { cs.code = t.getAttribute('data-cs-ex'); $('#cs-code').value = cs.code; csUpdate(); csTrack(); return; }
    if (t.hasAttribute('data-cs-where')) { e.preventDefault(); var d = $('#cs-where'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    if (t.hasAttribute('data-cs-tg')) { csTrack(); track('код-фарби/telegram', 'Фарба за кодом → Telegram: ' + cs.code.trim() + ' ' + cs.make.trim()); return; }
    if (t.hasAttribute('data-cs-cat')) { hideModal(); return; } // link #/c/emal2k opens the category
  });

  /* ---------- 04.10.2026: картка товару — липка панель замовлення (видна, коли основний блок «В кошик» поза екраном) ---------- */
  var pmIO = null;
  function pmBarHTML(p) {
    var v = variantOf(p, pmState.vi), pr = hasPrice(p) ? uahTxt(unitPrice(p, pmState.vi)) : '';
    var fcB = fcOn(p) && hasPrice(p), fcBU = fcB ? fcTotalUah() : null; // 24.12: FINER-CORE — ціна з додатками
    if (fcB) { var fcs = fcAccSel(); pr = fmtUah(fcBU); v = { label: fcLabel(p, pmState.vi) || (v && v.label) || '' }; if (fcs.length) v = { label: v.label + ' + ' + fcs.map(function (a) { return a.t.toLowerCase().replace(/^pps/, 'PPS'); }).join(', ') }; }
    var txt = 'Вітаю! Хочу замовити: ' + p.name + (v ? ' (' + uahText(v.label) + ')' : '') + (pr ? ' — ' + pr : '') + '.\n' + productUrl(p);
    return '<div class="pmbar" id="pmbar">' +
      '<div class="pmbar__pr"><b>' + (fcB ? fmtUah(fcBU).replace(/ /g, '\u00a0') : hasPrice(p) ? uah(unitPrice(p, pmState.vi)) + (unitOld(p, pmState.vi) != null ? ' <s class="pmbar__old">' + uah(unitOld(p, pmState.vi)) + '</s>' : '') : 'Ціну уточнюйте') + '</b><span>' + esc(p.name) + '</span></div>' +
      '<a class="pmbar__ic" href="' + esc(CONFIG.orderTelegram + '?text=' + encodeURIComponent(txt)) + '" target="_blank" rel="noopener" aria-label="Замовити в Telegram" data-tgq="' + esc(p.id) + '">' + pkIc('tg', 20) + '</a>' +
      '<a class="pmbar__ic" href="tel:' + CONFIG.phone + '" aria-label="Подзвонити: ' + CONFIG.phoneLabel + '">' + svgI(IC.phone, 20) + '</a>' +
      '<button class="btn btn--y pmbar__add" type="button" data-addpm>' + svgI('<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>', 19) + '<span>В кошик</span></button>' +
    '</div>';
  }
  function pmBarWatch() {
    if (pmIO) { pmIO.disconnect(); pmIO = null; }
    var bar = $('#pmbar'), buy = $('#pm .pm__buy'), box = $('#pmodal .modal__box');
    if (!bar || !buy || !box || !('IntersectionObserver' in window)) return;
    bar.classList.add('is-off');
    pmIO = new IntersectionObserver(function (en) { bar.classList.toggle('is-off', en[0].isIntersecting); }, { root: box, threshold: 0 });
    pmIO.observe(buy);
  }

  /* 09.10.2026: API для js/ux.js — лише читання даних і виклик готових функцій (без змін логіки каталогу) */
  window.AlexBesUX = {
    on: function (name, fn) { (uxHooks[name] = uxHooks[name] || []).push(fn); },
    products: function () { return PRODUCTS; }, byId: function (id) { return byId[id]; },
    state: state, cats: CATS, catById: catById, SUBCATS: SUBCATS, GUN_BRANDS: GUN_BRANDS, gunBrand: gunBrand, PT_BRANDS: PT_BRANDS, ptBrand: ptBrand, subItem: subItem, catHash: catHash,
    CONFIG: CONFIG, esc: esc, norm: norm, toUah: toUah, fmtUah: fmtUah, uah: uah, uahTxt: uahTxt, uahText: uahText, hasPrice: hasPrice,
    unitPrice: unitPrice, unitOld: unitOld, variantOf: variantOf, oldOf: oldOf, pillHTML: pillHTML, mainImg: mainImg, galleryOf: galleryOf, imgAttrs: imgAttrs,
    svgI: svgI, IC: IC, CAT_IC: CAT_IC, pkIc: pkIc, productUrl: productUrl, pmState: pmState, track: track, plural: plural, countWord: countWord,
    renderGrid: function () { renderGrid(); }, scrollToResults: function () { scrollToResults(); }, fillPhotos: function () { fillPhotos(); },
    isModalOpen: function () { return !!openModalEl; },
    lb: lb, lbGo: lbGo, lbClose: lbClose, lbPos: lbPos
  };
  /* ---------- init ---------- */
  renderCats(); renderBanner(); updateBadges(); cmpSync();
  stat('views'); // візит: раз за сесію вкладки на добу
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (en) { if (en[0].isIntersecting && shown < curList.length) renderMore(); }, { rootMargin: '600px 0px' });
    io.observe($('#more'));
  }
  var upd = $('#upd'); if (upd) upd.textContent = new Date(DATA.updated || Date.now()).toLocaleDateString('uk-UA');
  if (/^#\/c\/[\w-]+/.test(location.hash)) catScrollPending = true; // 08.10: посилання на розділ (поділилися / c/<cat>/) — одразу до товарів розділу, не на банер
  // 23.10.2026: глибоке посилання ?cat=<розділ> → #/c/<розділ>
  (function () { var m = /[?&]cat=([\w-]{1,60})/.exec(location.search); if (m && !/^#\/(c|p)\//.test(location.hash)) { try { history.replaceState(null, '', location.pathname + '#/c/' + m[1]); } catch (e) {} } })();
  // 23.10.2026: «+» зі статичних /p/-сторінок → ?add=<id>#cart — додаємо в кошик і відкриваємо його
  (function () {
    var m = /[?&]add=([a-z0-9-]+)/i.exec(location.search); if (!m) return;
    try { history.replaceState(null, '', location.pathname + '#cart'); } catch (e) {}
    if (byId[m[1]] && !relOut(byId[m[1]])) addToCart(m[1], firstRealVi(byId[m[1]]), 1, 'p-rel');
  })();
  route();
})();
