/* alexbes.com.ua — новорічне оформлення 2027 (Варіант 3 + драйв). Один файл js/ny.js + css/ny.css + img/ny-banner.webp — легко вимкнути в січні. */
(function () {
  'use strict';
  if (window.__nyInit) return; window.__nyInit = true;
  var _S = window.ALEXBES_SITE || {};
  if (_S.show_ny_banner === false) { var _nb = document.getElementById('nyb'); if (_nb) _nb.hidden = true; }
  if (_S.show_ny_snow === false && _S.show_ny_banner === false) return;
  (function mountNyBanner() {
    if (_S.show_ny_banner === false || _S.bnr_ny_v) return;
    var im = document.getElementById('nyb-img');
    if (!im || !im.parentNode) return;
    var isTikTok = /BytedanceWebview|TikTok|musical_ly|trill/i.test(navigator.userAgent || '');
    if (isTikTok) {
      im.src = 'img/ny-banner-anim.webp?v=20261218n';
      return;
    }
    var v = document.createElement('video');
    v.className = 'nyb__vid';
    v.id = 'nyb-vid';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('loop', ''); v.setAttribute('autoplay', '');
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.setAttribute('disablepictureinpicture', ''); v.setAttribute('preload', 'auto');
    v.poster = 'img/ny-banner-poster.webp?v=20261218n';
    var s = document.createElement('source');
    s.src = 'img/ny-banner-lite.mp4?v=20261223e'; s.type = 'video/mp4'; // 23.12.2026: стиснута копія ny-banner.mp4 (816×272, 1,18 МБ замість 1,84 МБ), той самий ролик
    v.appendChild(s);
    im.parentNode.insertBefore(v, im.nextSibling);
    var go = function () { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} };
    go();
    v.addEventListener('canplay', go, { once: true });
    window.addEventListener('touchstart', go, { once: true, passive: true });
  })();

  /* 23.12.2026: банер «Кузовні роботи» — відео MP4 замість анімованого WebP (3,34 МБ), той самий ролик.
     Вбудований браузер TikTok лишається на анімованому WebP (там відео відкривалось на весь екран). Якщо відео не заграло — повертаємо WebP. */
  (function bodyworkLite() {
    var im = document.getElementById('bnr-img');
    if (!im || im.tagName !== 'IMG' || !im.parentNode) return;
    var anim = im.getAttribute('data-anim');
    var useImg = function () { if (anim && !im.getAttribute('src')) im.setAttribute('src', anim); };
    if (/BytedanceWebview|TikTok|musical_ly|trill/i.test(navigator.userAgent || '')) { useImg(); return; }
    if ((window.ALEXBES_SITE || {}).bnr_main_v) { useImg(); return; } // свій банер з адмінки
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; // анімацію приховано стилями
    var v = document.createElement('video');
    v.className = im.className; v.id = 'bnr-img';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    ['muted', 'loop', 'autoplay', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture'].forEach(function (a) { v.setAttribute(a, ''); });
    v.setAttribute('preload', 'auto'); v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1');
    v.width = 720; v.height = 404;
    v.poster = 'img/banner-bodywork-poster.webp?v=20261125e';
    var src = document.createElement('source'); src.src = 'img/banner-bodywork.mp4?v=20261223g'; src.type = 'video/mp4'; // 23.12.2026 (GB-80): чисте відео 720×404, 24 к/с замість стисненого lite (квадратики в темних місцях)
    v.appendChild(src);
    im.parentNode.replaceChild(v, im);
    var go = function () { try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} };
    go(); v.addEventListener('canplay', go, { once: true });
    window.addEventListener('touchstart', go, { once: true, passive: true });
    var back = function () { if (v.parentNode) { useImg(); im.className = v.className; v.parentNode.replaceChild(im, v); } };
    v.addEventListener('error', back); src.addEventListener('error', back);
    setTimeout(function () { if (v.parentNode && v.readyState < 2 && !v.currentTime) back(); }, 15000);
  })();

  var RM = (_S.show_ny_snow === false) || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var NS = 'http://www.w3.org/2000/svg';
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- порядок блоків головної: консультація → новорічний банер → «Вибір дня» → розділи → банер «Кузовні роботи» → «Популярні товари»
     (23.12.2026: «Вибір дня» повернуто під Санту; якщо новорічний банер вимкнено — «Вибір дня» одразу під консультацією) ---------- */
  var main = document.getElementById('catalog');
  var nyb = document.getElementById('nyb');
  var consult = document.querySelector('.consulttop');
  var cattiles = document.getElementById('cattiles');
  var chips = document.getElementById('chips');
  var bnr = document.getElementById('bnr');
  var hits = document.getElementById('hits');
  var potd = document.getElementById('potd');
  var ORIG = main ? Array.prototype.slice.call(main.children) : [];
  function isHome() {
    var h = location.hash || '';
    if (!(h === '' || h === '#' || h === '#/' || h.indexOf('#/?') === 0)) return false;
    var q = document.getElementById('q');
    return !(q && q.value.trim());
  }
  function place(node, after) { if (node && after && after.nextSibling !== node) after.parentNode.insertBefore(node, after.nextSibling); return node || after; }
  function arrange() { arrangeInner(); } // 17.12.2026 (t1346u/t1347u): банери — анімований WebP (<img>), відео більше немає
  function arrangeInner() {
    if (!main || !nyb) return;
    if (isHome()) {
      var a = consult || main.firstElementChild;
      a = place(nyb, a);
      nyb.hidden = false;
      if (potd) a = place(potd, a);
      a = place(cattiles, a);
      a = place(chips, a);
      a = place(bnr, a);
      place(hits, a);
    } else {
      nyb.hidden = true;
      ORIG.forEach(function (n) { if (n.parentNode === main) main.appendChild(n); });
    }
  }

  /* ---------- canvas: сніг + ефекти ---------- */
  var snowOn = !RM, paused = false;
  var snow = el('canvas', 'ny-snow'), sctx = snow.getContext('2d');
  var fx = el('canvas', 'ny-fx'), fctx = fx.getContext('2d');
  function sizeCanvas(c) { c.width = Math.round(innerWidth * DPR); c.height = Math.round(innerHeight * DPR); c.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0); }
  var layers = [
    { n: 70, r: [.7, 1.5], v: [14, 26], a: .65, blur: 0 },
    { n: 50, r: [1.6, 2.8], v: [30, 48], a: .92, blur: 0 },
    { n: 14, r: [4.5, 8.5], v: [55, 85], a: .4, blur: 3.5 }
  ];
  var sprites = {};
  function sprite(kind, blur) {
    var key = kind + blur; if (sprites[key]) return sprites[key];
    var S = 64, c = document.createElement('canvas'); c.width = S; c.height = S; var g = c.getContext('2d');
    if (blur) g.filter = 'blur(' + (blur * 2) + 'px)';
    var rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2 - blur * 2);
    if (kind === 'gold') { rg.addColorStop(0, 'rgba(255,248,220,1)'); rg.addColorStop(.35, 'rgba(248,208,112,.9)'); rg.addColorStop(1, 'rgba(220,160,50,0)'); }
    else if (kind === 'blue') { rg.addColorStop(0, 'rgba(235,245,255,1)'); rg.addColorStop(.35, 'rgba(60,120,230,.95)'); rg.addColorStop(1, 'rgba(0,70,190,0)'); }
    else if (kind === 'yellow') { rg.addColorStop(0, 'rgba(255,252,220,1)'); rg.addColorStop(.35, 'rgba(255,214,40,.95)'); rg.addColorStop(1, 'rgba(230,170,0,0)'); }
    else { rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.45, 'rgba(240,246,255,.85)'); rg.addColorStop(.8, 'rgba(220,232,255,.25)'); rg.addColorStop(1, 'rgba(210,226,255,0)'); }
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
    sprites[key] = c; return c;
  }
  var flakes = [], gust = 0, gustT = 0, gustTarget = 0;
  function mk(L, li, init) {
    return { li: li, L: L, x: rnd(-20, innerWidth + 20), y: init ? rnd(-20, innerHeight) : rnd(-30, -5), r: rnd(L.r[0], L.r[1]), vy: rnd(L.v[0], L.v[1]), a: L.a * rnd(.7, 1), ph: rnd(0, 6.28), sw: rnd(.6, 1.5), amp: rnd(8, 22) * (li + 1) * .7, gold: Math.random() < .06, blur: L.blur };
  }
  function initSnow() { flakes = []; layers.forEach(function (L, li) { for (var i = 0; i < L.n; i++) flakes.push(mk(L, li, true)); }); }
  var parts = [];
  var UA = ['gold', 'blue', 'yellow'];
  function burst(x, y, n, kind, spread) {
    if (RM || paused) return;
    for (var i = 0; i < n; i++) {
      var k = kind;
      if (kind === 'fest') k = i % 3 === 0 ? 'snow' : UA[i % 3];
      var ang = (kind === 'snow') ? rnd(-Math.PI, 0) : rnd(0, 6.283);
      var sp = kind === 'snow' ? rnd(40, 150) : rnd(90, spread || 280);
      parts.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (kind === 'snow' ? 50 : 30), life: rnd(.7, 1.4), t: 0, r: kind === 'snow' ? rnd(1.5, 3.6) : rnd(1.2, 3), kind: k, g: kind === 'snow' ? 170 : 240 });
    }
  }

  /* ---------- гірлянда ---------- */
  var COLORS = [['#E8B23A', '#FFF0B8', '#8A5A10'], ['#F4E3B2', '#FFFFFF', '#B9A26A'], ['#F09A2A', '#FFD58A', '#8F4E0C'], ['#E8B23A', '#FFF0B8', '#8A5A10'], ['#F2C14E', '#FFF6D0', '#8F6314']];
  function garland() {
    var hdr = document.querySelector('.hdr'); if (!hdr) return;
    var W = hdr.clientWidth || innerWidth, H = 44, n = Math.max(9, Math.round(W / 33)), bulbR = 5.6;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ny-garland'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('aria-hidden', 'true');
    var defs = '<defs>';
    COLORS.forEach(function (c, i) {
      defs += '<radialGradient id="nyh' + i + '"><stop offset="0" stop-color="' + c[1] + '" stop-opacity=".9"/><stop offset=".35" stop-color="' + c[0] + '" stop-opacity=".42"/><stop offset="1" stop-color="' + c[0] + '" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="nyg' + i + '" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".22" stop-color="' + c[1] + '"/><stop offset=".7" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient>';
    });
    defs += '</defs>';
    var s = defs, step = W / n, d = 'M0 1';
    for (var k = 0; k < n; k++) { var x0 = k * step, x1 = (k + 1) * step; d += ' Q' + ((x0 + x1) / 2) + ' ' + (k % 2 ? 13 : 11) + ' ' + x1 + ' 1'; }
    s += '<path d="' + d + '" fill="none" stroke="#1d2433" stroke-width="3.2" stroke-linecap="round"/>';
    s += '<path d="' + d + '" fill="none" stroke="#3a4356" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>';
    for (var j = 0; j < n; j++) {
      var cx = (j + .5) * step, cy = (j % 2 ? 9.2 : 8.2), ci = j % COLORS.length, drop = 4 + (j % 3), by = cy + drop + bulbR * 1.15;
      var dl = (-j * .22).toFixed(2);
      s += '<g class="ny-bulb"><g class="ny-swing">' +
        '<circle class="ny-halo" cx="' + cx + '" cy="' + by + '" r="' + (bulbR * 3.6) + '" fill="url(#nyh' + ci + ')" style="animation-delay:' + dl + 's"/>' +
        '<line x1="' + cx + '" y1="' + cy + '" x2="' + cx + '" y2="' + (cy + drop) + '" stroke="#2a3142" stroke-width="1.2"/>' +
        '<rect x="' + (cx - 2.4) + '" y="' + (cy + drop - .5) + '" width="4.8" height="4" rx="1" fill="#6b5a2a" stroke="#b8963f" stroke-width=".5"/>' +
        '<ellipse class="ny-glass" cx="' + cx + '" cy="' + by + '" rx="' + (bulbR * .82) + '" ry="' + bulbR + '" fill="url(#nyg' + ci + ')" style="animation-delay:' + dl + 's"/>' +
        '<ellipse cx="' + (cx - bulbR * .28) + '" cy="' + (by - bulbR * .38) + '" rx="' + (bulbR * .2) + '" ry="' + (bulbR * .3) + '" fill="#fff" opacity=".75"/>' +
        '<circle cx="' + cx + '" cy="' + by + '" r="' + (bulbR * 2.2) + '" fill="transparent"/>' +
        '</g></g>';
    }
    svg.innerHTML = s;
    if (getComputedStyle(hdr).position === 'static') hdr.style.position = 'relative';
    hdr.appendChild(svg);
    svg.addEventListener('click', function (ev) {
      var g = ev.target.closest('.ny-bulb'); if (!g) return;
      var sw = g.querySelector('.ny-swing'); sw.classList.remove('is-swing'); void sw.getBoundingClientRect(); sw.classList.add('is-swing');
      setTimeout(function () { sw.classList.remove('is-swing'); }, 1600);
      var gl = g.querySelector('.ny-glass').getBoundingClientRect();
      burst(gl.left + gl.width / 2, gl.top + gl.height / 2, 34, 'fest', 300);
    });
  }

  /* ---------- шапка Санти ---------- */
  function hatSVG() {
    return '<svg viewBox="0 0 64 44" aria-hidden="true"><defs><linearGradient id="nyhatr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E23B3B"/><stop offset=".55" stop-color="#B4161E"/><stop offset="1" stop-color="#6E0B12"/></linearGradient><linearGradient id="nyhatw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9DEE8"/></linearGradient><radialGradient id="nyhatp"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D0DC"/></radialGradient></defs>' +
      '<path d="M8 33 C10 16 22 8 36 6 C46 4 56 6 60 12 C54 12 50 15 49 20 C46 27 44 31 42 34 Z" fill="url(#nyhatr)"/>' +
      '<path d="M14 30 C16 19 24 12 35 9" fill="none" stroke="#FF7A72" stroke-width="1.6" opacity=".45" stroke-linecap="round"/>' +
      '<rect x="4" y="31" width="44" height="10" rx="5" fill="url(#nyhatw)"/>' +
      '<circle cx="60" cy="12" r="5.2" fill="url(#nyhatp)"/></svg>';
  }
  function santaHat() {
    var logo = document.querySelector('.brand__logo'); if (!logo) return;
    var host = logo.closest('.brand') || logo.parentElement; host.classList.add('ny-hatwrap');
    var h = el('span', 'ny-hat', hatSVG()); h.setAttribute('role', 'button'); h.setAttribute('aria-label', 'Новорічна шапка'); h.setAttribute('tabindex', '0');
    var lr = logo.getBoundingClientRect(), hr = host.getBoundingClientRect();
    h.style.left = (lr.left - hr.left - 7) + 'px'; h.style.top = (lr.top - hr.top - 15) + 'px';
    h.style.width = '34px'; h.style.height = '23px'; h.style.transform = 'rotate(-18deg)';
    host.appendChild(h);
    function go(e) {
      e.preventDefault(); e.stopPropagation();
      h.classList.remove('is-bounce'); void h.offsetWidth; h.classList.add('is-bounce');
      var r = h.getBoundingClientRect();
      burst(r.left + r.width * .5, r.top + r.height * .6, 30, 'fest', 260);
      burst(r.left + r.width * .5, r.top + r.height * .6, 18, 'snow');
    }
    h.addEventListener('click', go);
    h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') go(e); });
  }

  /* ---------- сніг на краях ---------- */
  function snowCap(elm, host) {
    if (!elm) return;
    host = host || elm;
    host.classList.add('ny-rel');
    var W = Math.round(elm.getBoundingClientRect().width) || 340, Hh = 16, seed = Math.random() * 10;
    var gid = 'nyc' + Math.round(seed * 1000);
    var top = [];
    for (var x = 0; x <= W; x += 2) {
      var y = 8 + Math.sin(x * .035 + seed) * 2.2 + Math.sin(x * .11 + seed * 2) * 1.4 + Math.sin(x * .27 + seed) * .6;
      top.push([x, y]);
    }
    var d = 'M0 ' + Hh + ' L0 ' + top[0][1].toFixed(1);
    top.forEach(function (p) { d += ' L' + p[0] + ' ' + p[1].toFixed(1); });
    d += ' L' + W + ' ' + Hh + ' Q' + (W * .75) + ' ' + (Hh - 1.5) + ' ' + (W * .5) + ' ' + (Hh - .5) + ' Q' + (W * .25) + ' ' + (Hh + .5) + ' 0 ' + Hh + ' Z';
    var bumps = '';
    for (var i = 0; i < Math.round(W / 26); i++) {
      var bx = rnd(8, W - 8), by = 7.5 + Math.sin(bx * .035 + seed) * 2.2, br = rnd(3.5, 6.5);
      bumps += '<ellipse cx="' + bx.toFixed(1) + '" cy="' + (by + 1).toFixed(1) + '" rx="' + br.toFixed(1) + '" ry="' + (br * .62).toFixed(1) + '" fill="url(#nb' + gid + ')"/>';
    }
    var svg = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F1F6FF"/><stop offset="1" stop-color="#C5D6EE" stop-opacity=".9"/></linearGradient>' +
      '<radialGradient id="nb' + gid + '" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#EDF3FD"/><stop offset="1" stop-color="#D3E0F2" stop-opacity=".6"/></radialGradient>' +
      '<filter id="sf' + gid + '" x="-2%" y="-40%" width="104%" height="180%"><feGaussianBlur stdDeviation=".45"/></filter></defs>' +
      '<g filter="url(#sf' + gid + ')"><path d="' + d + '" fill="url(#' + gid + ')"/>' + bumps + '</g>' +
      '<path d="' + d + '" fill="none" stroke="rgba(255,255,255,.85)" stroke-width=".7"/></svg>';
    var cap = el('span', 'ny-cap', svg); cap.setAttribute('aria-hidden', 'true');
    if (host !== elm) { var er = elm.getBoundingClientRect(), hr = host.getBoundingClientRect(); cap.style.top = (er.top - hr.top - 9) + 'px'; cap.style.left = (er.left - hr.left + er.width * .025) + 'px'; cap.style.right = (hr.right - er.right + er.width * .025) + 'px'; }
    host.appendChild(cap);
    var timer = null;
    elm.addEventListener('pointerdown', function () {
      if (cap.classList.contains('is-puff')) return;
      var r = elm.getBoundingClientRect();
      for (var i = 0; i < 6; i++) burst(r.left + r.width * (i + .5) / 6, r.top, 8, 'snow');
      cap.classList.add('is-puff');
      clearTimeout(timer);
      timer = setTimeout(function () { cap.classList.remove('is-puff'); }, 5000);
    }, { passive: true });
  }

  /* ---------- новорічний банер: вогники + жаринки ---------- */
  var LIGHTS = [
    /* ялинка ліворуч */
    [2.0, 5.1], [5.5, 4.7], [7.1, 5.6], [4.7, 8.6], [3.8, 11.0], [2.4, 12.6], [7.2, 13.4], [9.5, 14.1], [10.9, 15.6], [1.2, 17.4], [13.3, 17.3],
    [4.9, 19.2], [12.3, 19.7], [16.1, 20.3], [6.8, 22.3], [11.4, 23.1], [2.7, 26.3], [5.8, 30.1],
    /* гірлянда на дерев'яній табличці */
    [44.4, 21.8], [45.6, 23.6], [48.6, 23.5], [65.3, 18.4], [67.0, 21.7], [70.6, 22.4], [71.5, 20.5], [76.2, 22.5], [79.3, 27.6]
  ];
  var embers = [], ecv = null, ectx = null, bannerVisible = true;
  function setupBanner() {
    if (!nyb) return;
    var inn = nyb.querySelector('.nyb__in');
    /* 17.12.2026: Pixar-відео в банері — вогники, розставлені під попередню картинку, не малюємо */
    var vid = nyb.querySelector('#nyb-img');
    if (!vid) LIGHTS.forEach(function (p, i) {
      var s = el('i', 'nyb__lt'); s.style.left = p[0] + '%'; s.style.top = p[1] + '%';
      s.style.animationDelay = (-rnd(0, 1.8)).toFixed(2) + 's'; s.style.animationDuration = rnd(1.3, 2.4).toFixed(2) + 's';
      inn.appendChild(s);
    });
    ecv = nyb.querySelector('.nyb__embers'); ectx = ecv.getContext('2d');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { bannerVisible = e[0].isIntersecting; }).observe(nyb);
    var frame = nyb.querySelector('.nyb__frame');
    frame.addEventListener('click', function (e) {
      var r = frame.getBoundingClientRect();
      var x = e.clientX || (r.left + r.width / 2), y = e.clientY || (r.top + r.height / 2);
      burst(x, y, 26, 'gold', 320); burst(x, y, 16, 'fest', 300);
      burst(r.left + 10, r.top + r.height, 10, 'gold', 160); burst(r.right - 10, r.top + r.height, 10, 'fest', 160);
    });
  }
  function sizeEmbers() {
    if (!ecv) return;
    var r = ecv.getBoundingClientRect();
    ecv.width = Math.round(r.width * DPR); ecv.height = Math.round(r.height * DPR); ectx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function drawEmbers(dt) {
    if (!ecv) return;
    var r = ecv.getBoundingClientRect(), W = r.width, H = r.height;
    ectx.clearRect(0, 0, W, H);
    if (paused || RM || !bannerVisible || nyb.hidden) return;
    if (embers.length < 26 && Math.random() < dt * 14) {
      var side = Math.random();
      var x = side < .4 ? rnd(0, W * .14) : side < .8 ? rnd(W * .86, W) : rnd(0, W);
      embers.push({ x: x, y: side < .8 ? rnd(H * .5, H + 6) : H + 4, vy: rnd(14, 34), ph: rnd(0, 6.28), r: rnd(1, 2.4), life: rnd(2.2, 4), t: 0 });
    }
    for (var i = embers.length - 1; i >= 0; i--) {
      var e = embers[i]; e.t += dt; e.y -= e.vy * dt; e.x += Math.sin(e.t * 2 + e.ph) * 10 * dt;
      if (e.t > e.life || e.y < -6) { embers.splice(i, 1); continue; }
      var al = Math.sin(Math.PI * Math.min(1, e.t / e.life)) * (.7 + .3 * Math.sin(e.t * 9 + e.ph));
      var dd = e.r * 5;
      ectx.globalAlpha = Math.max(0, al);
      ectx.drawImage(sprite('gold', 0), e.x - dd / 2, e.y - dd / 2, dd, dd);
    }
    ectx.globalAlpha = 1;
  }

  /* ---------- перемикач ---------- */
  function toggle() {
    var b = el('button', 'ny-toggle', '<svg viewBox="0 0 24 24" fill="none" stroke="#F1CF7A" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="M12 5.5 10 3.8M12 5.5l2-1.7M12 18.5l-2 1.7M12 18.5l2 1.7M5.6 8.3 3 8.6M5.6 8.3l.4-2.6M18.4 15.7l2.6-.3M18.4 15.7l-.4 2.6M5.6 15.7 3 15.4M5.6 15.7l.4 2.6M18.4 8.3 21 8.6M18.4 8.3l-.4-2.6"/></svg>');
    b.type = 'button';
    function sync() { b.classList.toggle('is-off', !snowOn); b.setAttribute('aria-pressed', snowOn ? 'true' : 'false'); b.setAttribute('aria-label', snowOn ? 'Вимкнути сніг та анімації' : 'Увімкнути сніг та анімації'); b.title = 'Сніг та анімації: увімк./вимк.'; }
    b.addEventListener('click', function () {
      snowOn = !snowOn; paused = !snowOn;
      document.documentElement.classList.toggle('ny-paused', paused);
      if (!snowOn) { sctx.clearRect(0, 0, innerWidth, innerHeight); if (ectx) ectx.clearRect(0, 0, ecv.width, ecv.height); parts.length = 0; fctx.clearRect(0, 0, innerWidth, innerHeight); }
      sync();
    });
    sync();
    document.body.appendChild(b);
  }

  /* ---------- цикл ---------- */
  var last = performance.now(), T = 0, running = false;
  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
    var W = innerWidth, H = innerHeight;
    sctx.clearRect(0, 0, W, H);
    if (snowOn && !document.hidden) {
      gustT -= dt;
      if (gustT <= 0) { gustTarget = rnd(-1, 1) * 42; gustT = rnd(1.8, 4); }
      gust += (gustTarget - gust) * Math.min(1, dt * 1.2);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt * (1 + Math.abs(gust) / 160);
        f.x += (Math.sin(T * f.sw + f.ph) * f.amp + gust * (f.li + 1) * .55 + 5) * dt;
        if (f.y > H + 14) { flakes[i] = mk(f.L, f.li, false); continue; }
        if (f.x > W + 20) f.x = -15; if (f.x < -20) f.x = W + 15;
        var d = f.r * (f.blur ? 5 : 3.2);
        sctx.globalAlpha = f.a * (f.blur ? 1 : (.8 + .2 * Math.sin(T * 2.4 + f.ph)));
        sctx.drawImage(sprite(f.gold ? 'gold' : 'snow', f.blur), f.x - d / 2, f.y - d / 2, d, d);
      }
      sctx.globalAlpha = 1;
    }
    fctx.clearRect(0, 0, W, H);
    for (var k = parts.length - 1; k >= 0; k--) {
      var p = parts[k]; p.t += dt; if (p.t > p.life) { parts.splice(k, 1); continue; }
      p.vy += p.g * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
      var al = 1 - p.t / p.life, dd = p.r * (p.kind === 'snow' ? 3 : 4.8);
      fctx.globalAlpha = al;
      fctx.drawImage(sprite(p.kind, 0), p.x - dd / 2, p.y - dd / 2, dd, dd);
      if (p.kind !== 'snow' && p.r > 1.8) { fctx.strokeStyle = 'rgba(255,236,180,' + (al * .7).toFixed(2) + ')'; fctx.lineWidth = .9; fctx.beginPath(); fctx.moveTo(p.x, p.y); fctx.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); fctx.stroke(); }
    }
    fctx.globalAlpha = 1;
    drawEmbers(dt);
    if (running) requestAnimationFrame(frame);
  }
  function start() { if (running || RM) return; running = true; last = performance.now(); requestAnimationFrame(frame); }

  /* ---------- старт ---------- */
  function init() {
    arrange();
    document.body.appendChild(snow); document.body.appendChild(fx);
    sizeCanvas(snow); sizeCanvas(fx); initSnow();
    garland();
    santaHat();
    var consultBtn = document.querySelector('.consulttop .btn');
    var search = document.querySelector('.search');
    if (consultBtn) { consultBtn.classList.add('ny-shimmer', 'ny-frosttop'); }
    if (search) search.classList.add('ny-frosttop');
    var hf = document.querySelector('#bnr .hero__frame'); if (hf) { hf.classList.add('ny-frosttop', 'ny-frostrim'); }
    snowCap(search); snowCap(consultBtn, consult);
    setupBanner(); sizeEmbers();
    toggle();
    if (RM) { last = performance.now() - 16; frame(performance.now()); } else start();
    window.addEventListener('resize', function () { sizeCanvas(snow); sizeCanvas(fx); sizeEmbers(); });
    window.addEventListener('hashchange', function () { setTimeout(arrange, 0); });
    var q = document.getElementById('q');
    if (q) { q.addEventListener('input', function () { setTimeout(arrange, 0); }); }
    window.addEventListener('popstate', function () { setTimeout(arrange, 0); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
