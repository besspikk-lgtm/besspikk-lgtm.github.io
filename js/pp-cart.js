/* 23.12.2026: кнопка «В кошик» на статичних сторінках товарів /p/<id>/ (крім Meiji).
   Кладе товар у той самий кошик, що й каталог (localStorage alexbes_cart: [{id, vi, qty}]).
   Дані товару — data/products.json + правки адмінки з products/_catalog (через window.ALEXBES_CATALOG із js/site-settings.js),
   з тими самими правилами накладання, що в js/app.js. Товари з варіантами: варіант треба обрати самому. */
(function () {
  'use strict';
  if (window.__ppCart) return; window.__ppCart = true;
  var m = /\/p\/([\w-]+)\/?$/.exec(location.pathname);
  if (!m) return;
  var PID = m[1];
  if (/^meiji-/i.test(PID)) return; // сторінки Meiji не змінюємо
  var box = document.querySelector('.pp__buy .pp__btns');
  if (!box) return;

  var RATE = 52;
  var HIDDEN_CATS = { partners: 1 };
  var CAT_ALIAS = { pdr: 1, pnevmo: 1, meiji: 1, sata: 1, tuba: 1, guns2: 1, putty: 1, shpak: 1, cn: 1, china: 1 };
  var EDITABLE = ['name', 'category', 'price_eur', 'price_old_eur', 'price_label', 'in_stock', 'description', 'promo', 'variants', 'code', 'brand', 'gallery', 'videos'];
  var PRICE_KEYS = { price_eur: 1, price_old_eur: 1, price_label: 1, variants: 1 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]); }); }
  function toUah(e) { return Math.round(Number(e) * RATE); }
  function fmtUah(e) { return String(toUah(e)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0грн'; }
  function ts(s) { var t = s ? Date.parse(s) : 0; return isFinite(t) ? t : 0; }
  function oldOf(o) { if (!o || o.price_old_eur == null || o.price_eur == null) return null; var a = Number(o.price_old_eur); return isFinite(a) && a > 0 && toUah(a) > toUah(o.price_eur) ? a : null; }
  function discEur(old, pct) { var n = Math.floor(toUah(old) * (100 - pct) / 100); return Math.round(n / RATE * 1e4) / 1e4; }
  function discNorm(bp, d) {
    var pct = bp && bp.disc_pct;
    if (!pct || !d || d.price_old_eur !== undefined || (d.price_eur === undefined && d.variants === undefined)) return d;
    d = Object.assign({}, d);
    if (d.price_eur !== undefined) { var pe = d.price_eur == null ? null : parseFloat(d.price_eur); if (pe == null || !isFinite(pe)) d.price_old_eur = null; else { d.price_old_eur = pe; d.price_eur = discEur(pe, pct); } }
    if (Array.isArray(d.variants)) d.variants = d.variants.map(function (v) { return (!v || v.price_eur == null || v.price_old_eur != null) ? v : Object.assign({}, v, { price_old_eur: v.price_eur, price_eur: discEur(v.price_eur, pct) }); });
    return d;
  }
  // Повертає товар так, як його бачить каталог, або null, якщо в каталозі його немає (прихований).
  function resolve(base, docs) {
    if (!base) return null;
    var d = null;
    (docs || []).forEach(function (x) { if (x && x.id === PID) d = x; });
    var p = Object.assign({}, base);
    if (d) {
      var dn = discNorm(base, d);
      var psa = ts(base.price_set_at), oldPrice = psa > 0 && !((Number(d.updatedAt) || 0) > psa);
      var csa = ts(base.category_set_at), oldCat = csa > 0 && !((Number(d.updatedAt) || 0) > csa);
      EDITABLE.forEach(function (k) { if (dn[k] !== undefined && !(oldPrice && PRICE_KEYS[k]) && !(oldCat && k === 'category')) p[k] = dn[k]; });
      if (base.variant_axes && /уточн[^\n]{0,20}дюз/i.test(p.price_label || '')) p.price_label = base.price_label || null;
      if (p.price_eur !== null && typeof p.price_eur !== 'number') p.price_eur = parseFloat(p.price_eur) || null;
      if (p.price_old_eur != null && typeof p.price_old_eur !== 'number') p.price_old_eur = parseFloat(p.price_old_eur) || null;
      if (p.variants && !(Array.isArray(p.variants) && p.variants.length)) p.variants = null;
    }
    var vsa = ts(base.visible_set_at), oldHide = d && vsa > 0 && !((Number(d.updatedAt) || 0) > vsa);
    var hidden = d && d.hidden !== undefined && !oldHide ? d.hidden : p.hidden;
    if (hidden) return null;
    if (p.category === 'pdr' || p.category === 'cn') p.category = base.category || 'budget';
    if (CAT_ALIAS[p.category]) p.category = 'budget';
    if (HIDDEN_CATS[p.category]) return null;
    return p;
  }

  function loadDocs() {
    var C = window.ALEXBES_CATALOG;
    if (C && typeof C.load === 'function') return C.load(false).then(function (r) { return r && Array.isArray(r.docs) ? r.docs : null; }).catch(function () { return null; });
    return fetch('/data/catalog-snapshot.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) { return s && Array.isArray(s.docs) ? s.docs : null; }).catch(function () { return null; });
  }
  function loadBase() {
    return fetch('/data/products.json', { cache: 'default' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var list = j && Array.isArray(j.products) ? j.products : [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === PID) return list[i];
      return null;
    });
  }

  var CSS = '.ppc{grid-column:1/-1;margin:0 0 4px}' +
    '.ppc__t{font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#c9b27a;margin:10px 0 8px}' +
    '.ppc__vars{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}' +
    '.ppc__v{border:1px solid rgba(212,175,55,.38);background:rgba(255,255,255,.03);color:#e8e2d2;border-radius:12px;padding:8px 12px;font:inherit;font-weight:600;font-size:14px;text-align:left;cursor:pointer;line-height:1.25}' +
    '.ppc__v b{display:block;color:#e6c36a;font-size:14px;font-weight:700;margin-top:2px}' +
    '.ppc__v[aria-checked="true"]{border-color:#e6c36a;background:rgba(212,175,55,.14);box-shadow:0 0 0 2px rgba(230,195,106,.28);color:#fff}' +
    '.ppc__sel{font-size:13px;color:#b9b3a4;margin:4px 0 10px;min-height:1.2em}' +
    '.ppc__row{display:flex;gap:10px;align-items:stretch}' +
    '.ppc__q{display:flex;align-items:center;border:1px solid rgba(212,175,55,.38);border-radius:12px;overflow:hidden;flex:0 0 auto}' +
    '.ppc__q button{width:40px;height:48px;border:0;background:transparent;color:#e6c36a;font-size:20px;cursor:pointer}' +
    '.ppc__q input{width:42px;height:48px;border:0;background:transparent;color:#fff;text-align:center;font:inherit;font-weight:700;-moz-appearance:textfield}' +
    '.ppc__q input::-webkit-outer-spin-button,.ppc__q input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}' +
    '.ppc__add{flex:1 1 auto;height:48px;display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:12px;border:1px solid #f1d27a;background:linear-gradient(180deg,#f3d98b 0%,#d4af37 55%,#b8912a 100%);color:#14110a;font:inherit;font-weight:800;font-size:15.5px;letter-spacing:.02em;cursor:pointer;box-shadow:0 6px 18px rgba(212,175,55,.22)}' +
    '.ppc__add:active{transform:translateY(1px)}' +
    '.ppc__msg{margin:10px 0 0;padding:10px 12px;border-radius:12px;border:1px solid rgba(212,175,55,.45);background:rgba(212,175,55,.08);color:#f1ead8;font-size:14px;line-height:1.4}' +
    '.ppc__msg a{display:inline-block;margin-left:6px;color:#f3d98b;font-weight:700;text-decoration:underline}' +
    '.ppc__msg--warn{border-color:rgba(230,120,90,.6);background:rgba(230,120,90,.1)}' +
    '.ppc__note{font-size:12.5px;color:#a9a395;margin:6px 0 0}';

  var CART_IC = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>';

  /* 23.12.2026 (Alex): варіант «Без затверджувача» не показуємо; індекси варіантів лишаються початковими. */
  var NOHARD_RE = /без\s+затверджувач/i;
  function noHard(x) { return NOHARD_RE.test(String(x || '')); }
  function readCart() { try { var a = JSON.parse(localStorage.getItem('alexbes_cart') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function addLine(id, vi, qty) {
    var arr = readCart(), found = null;
    arr.forEach(function (l) { if (l && l.id === id && (Math.max(0, parseInt(l.vi, 10) || 0)) === vi && !found) found = l; });
    if (found) found.qty = Math.max(1, parseInt(found.qty, 10) || 1) + qty; else arr.push({ id: id, vi: vi, qty: qty });
    localStorage.setItem('alexbes_cart', JSON.stringify(arr));
    var n = 0; arr.forEach(function (l) { if (l && typeof l.id === 'string') n += Math.max(1, parseInt(l.qty, 10) || 1); });
    return n;
  }

  function build(p, base) {
    if (document.getElementById('ppc')) return;
    if (!document.getElementById('ppc-css')) { var st = document.createElement('style'); st.id = 'ppc-css'; st.textContent = CSS; document.head.appendChild(st); }
    var variants = Array.isArray(p.variants) && p.variants.length > 1 ? p.variants : null;
    var realCount = variants ? variants.filter(function (v) { return !(v && noHard(v.label)); }).length : 0;
    if (variants && realCount <= 1) variants = null; // лишився один справжній варіант — вибирати нічого
    var axes = base && base.variant_axes, nAx = axes ? axes.reduce(function (s, a) { return s * a.o.length; }, 1) : 0;
    var useAxes = !!(variants && axes && axes.length && variants.length === nAx);
    var chosen = variants ? -1 : 0; // -1 = ще не обрано
    if (!variants && Array.isArray(p.variants) && p.variants.length > 1) { for (var ri = 0; ri < p.variants.length; ri++) if (!(p.variants[ri] && noHard(p.variants[ri].label))) { chosen = ri; break; } }
    var axSel = useAxes ? axes.map(function () { return -1; }) : null;

    var root = document.createElement('div');
    root.className = 'ppc'; root.id = 'ppc'; root.setAttribute('data-ppc-id', p.id);
    var html = '';
    function priceOf(i) { var v = variants ? variants[i] : null; var pr = v ? v.price_eur : p.price_eur; return pr; }
    if (variants && useAxes) {
      axes.forEach(function (a, ai) {
        var btns = a.o.map(function (o, oi) { return noHard(o) ? '' : '<button type="button" class="ppc__v" role="radio" aria-checked="false" data-ppc-ax="' + ai + '" data-ppc-oi="' + oi + '">' + esc(o) + '</button>'; }).join('');
        if (btns) html += '<div class="ppc__t" id="ppc-ax' + ai + '">' + esc(a.t) + '</div><div class="ppc__vars" role="radiogroup" aria-labelledby="ppc-ax' + ai + '">' + btns + '</div>';
      });
    } else if (variants) {
      var vt = (base && base.variant_title) || p.variant_title || 'Варіант';
      html += '<div class="ppc__t" id="ppc-vt">' + esc(vt) + '</div><div class="ppc__vars" role="radiogroup" aria-labelledby="ppc-vt">' +
        variants.map(function (v, i) {
          if (v && noHard(v.label)) return '';
          var pr = v && v.price_eur != null ? '<b>' + fmtUah(v.price_eur) + '</b>' : '<b>ціну уточнюйте</b>';
          return '<button type="button" class="ppc__v" role="radio" aria-checked="false" data-ppc-vi="' + i + '">' + esc(v && v.label || ('Варіант ' + (i + 1))) + pr + '</button>';
        }).join('') + '</div>';
    }
    if (variants) html += '<p class="ppc__sel" id="ppc-sel" aria-live="polite">Оберіть варіант, щоб додати в кошик</p>';
    if (p.hardener_note && variants) html += '<p class="ppc__note">' + esc(p.hardener_note) + '</p>';
    html += '<div class="ppc__row"><div class="ppc__q"><button type="button" data-ppc-q="-1" aria-label="Менше">\u2212</button><input type="number" min="1" max="999" value="1" inputmode="numeric" aria-label="Кількість" id="ppc-qty"><button type="button" data-ppc-q="1" aria-label="Більше">+</button></div>' +
      '<button type="button" class="ppc__add" id="ppc-add">' + CART_IC + '<span>В кошик</span></button></div>' +
      '<div class="ppc__msg" id="ppc-msg" role="status" aria-live="polite" hidden></div>';
    root.innerHTML = html;
    box.insertBefore(root, box.firstChild);

    var selEl = root.querySelector('#ppc-sel'), msg = root.querySelector('#ppc-msg'), qtyEl = root.querySelector('#ppc-qty');
    function label(i) { var v = variants && variants[i]; return v ? String(v.label || '') : ''; }
    function refresh() {
      if (!variants) return;
      if (chosen < 0) { selEl.textContent = 'Оберіть варіант, щоб додати в кошик'; return; }
      var pr = priceOf(chosen);
      selEl.textContent = 'Обрано: ' + label(chosen) + (pr != null ? ' \u2014 ' + fmtUah(pr).replace(/\u00a0/g, ' ') : ' \u2014 ціну уточнюйте');
    }
    function showMsg(text, link, warn) {
      msg.hidden = false; msg.className = 'ppc__msg' + (warn ? ' ppc__msg--warn' : '');
      msg.innerHTML = esc(text) + (link ? ' <a href="/#cart">Відкрити кошик</a>' : '');
    }
    root.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute('data-ppc-vi')) {
        chosen = +t.getAttribute('data-ppc-vi');
        root.querySelectorAll('[data-ppc-vi]').forEach(function (b) { b.setAttribute('aria-checked', b === t ? 'true' : 'false'); });
        refresh(); if (!msg.hidden && msg.classList.contains('ppc__msg--warn')) msg.hidden = true;
        return;
      }
      if (t.hasAttribute('data-ppc-ax')) {
        var ai = +t.getAttribute('data-ppc-ax'), oi = +t.getAttribute('data-ppc-oi');
        axSel[ai] = oi;
        root.querySelectorAll('[data-ppc-ax="' + ai + '"]').forEach(function (b) { b.setAttribute('aria-checked', +b.getAttribute('data-ppc-oi') === oi ? 'true' : 'false'); });
        chosen = axSel.indexOf(-1) >= 0 ? -1 : axSel.reduce(function (s, x, k) { return s * axes[k].o.length + x; }, 0);
        refresh(); if (!msg.hidden && msg.classList.contains('ppc__msg--warn')) msg.hidden = true;
        return;
      }
      if (t.hasAttribute('data-ppc-q')) {
        var q = Math.max(1, Math.min(999, (parseInt(qtyEl.value, 10) || 1) + (+t.getAttribute('data-ppc-q'))));
        qtyEl.value = q; return;
      }
      if (t.id === 'ppc-add') {
        if (variants && chosen < 0) {
          showMsg(useAxes && axSel.some(function (x) { return x >= 0; }) ? 'Оберіть, будь ласка, усі параметри варіанта.' : 'Оберіть, будь ласка, варіант товару.', false, true);
          var first = root.querySelector('.ppc__v'); if (first && first.focus) try { first.focus({ preventScroll: true }); } catch (x) {}
          return;
        }
        var qty = Math.max(1, Math.min(999, parseInt(qtyEl.value, 10) || 1)); qtyEl.value = qty;
        if (p.variants && p.variants[variants ? chosen : chosen] && noHard(p.variants[chosen].label)) { showMsg('Оберіть, будь ласка, варіант товару.', false, true); return; }
        var vi = variants ? chosen : 0, n;
        try { n = addLine(p.id, vi, qty); } catch (err) { showMsg('Не вдалося додати в кошик: браузер не дозволяє зберігати дані.', false, true); return; }
        var nm = p.name + (variants ? ' (' + label(vi) + ')' : '');
        showMsg('Додано в кошик: ' + nm + (qty > 1 ? ' \u00d7 ' + qty : '') + '. У кошику товарів: ' + n + '.', true, false);
      }
    });
  }

  function run() {
    Promise.all([loadBase(), loadDocs()]).then(function (r) {
      var p = resolve(r[0], r[1]);
      if (!p) { box.setAttribute('data-ppc-skip', r[0] ? 'hidden' : 'noproduct'); return; }
      build(p, r[0]);
    }).catch(function () { box.setAttribute('data-ppc-skip', 'error'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
