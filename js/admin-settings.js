/* 22.10.2026: адмінка → «Налаштування». Пише службовий запис products/_site (hidden:true, JSON у description — у межах чинних правил).
   Сайт читає його в js/site-settings.js; порожнє поле = значення за замовчуванням (як зараз на сайті). */
import { esc, authErr } from './fb-common.js?v=2';

const B = (k, t, h) => ({ k, t, h, b: true });
const T = (k, t, h, d, big) => ({ k, t, h, d, big });
export const SECTIONS = [
  { id: 'notice', t: 'Оголошення вгорі сайту', items: [
    B('show_notice', 'Показувати оголошення', 'Жовта смуга з вашим текстом над усім сайтом (на всіх сторінках).'),
    T('notice', 'Текст оголошення', 'Наприклад: «Вихідні 1–3 листопада, замовлення приймаємо в Telegram». Порожнє — смуги немає.', '', true)] },
  { id: 'gift', t: 'Подарунок у кошику', items: [
    B('gift_on', 'Показувати прогрес до подарунка', 'Смуга в кошику: «Ще N грн до подарунка…», після порогу — «Ви отримуєте…». Подарунок дописується в текст замовлення.'),
    T('gift_min', 'Поріг, грн', 'Сума замовлення (після знижки), з якої діє подарунок.', '25000'),
    T('gift_txt', 'Текст подарунка', 'Наприклад: «Подарунок від Alex_bes».', 'Подарунок від Alex_bes')] },
  { id: 'pay', t: 'Реквізити для оплати і накладна (PDF)', items: [
    T('pay_name', 'Найменування отримувача (ФОП)', 'Підставляється в блок оплати, повідомлення й PDF-накладну.', 'ФОП Беспоясний Олександр Васильович'),
    T('pay_code', 'Код отримувача (ЄДРПОУ / ІПН)', '', '3089021136'),
    T('pay_iban', 'Рахунок IBAN', '', 'UA98 305299 00000 26002011813942'),
    T('pay_bank', 'Назва банку', '', 'АТ КБ "ПРИВАТБАНК"'),
    T('pay_receipt', 'Текст під реквізитами', 'Підказка після реквізитів і в PDF.', 'Після оплати, будь ласка, надішліть квитанцію про оплату'),
    T('inv_seq', 'Стартовий номер накладної', 'Наприклад 001 або 100 — наступні замовлення підуть по порядку після цього числа.', '0')] },
  { id: 'bonus', t: 'Бонусна програма', items: [
    T('bon_pct', 'Стандартний відсоток нарахування, %', 'Для всіх клієнтів без персонального % (наприклад 2.3).', '2.3'),
    T('bon_min_spend', 'Мінімум бонусів для списання', 'Менше цієї суми кнопку «Списати бонуси» не можна активувати.', '777'),
    T('bon_gun_min', 'Поріг фарбопульта для стандартного %, грн', 'На фарбопульти від цієї суми діє стандартний %, навіть якщо в клієнта вищий персональний.', '15000')] },
  { id: 'cart', t: 'Кошик і кнопки замовлення', items: [
    B('show_wa', 'Показувати кнопку «Замовити в WhatsApp»', ''),
    B('show_tg_btn', 'Показувати кнопку «Замовити в Telegram»', ''),
    B('show_viber', 'Показувати кнопку «Замовити у Viber»', ''),
    T('pay_full_lbl', 'Назва способу «Повна оплата»', '', 'Повна оплата'),
    T('pay_cod_lbl', 'Назва способу «Післяплата»', '', 'По передоплаті, накладеним платежем'),
    T('order_greet', 'Перший рядок тексту замовлення', '', 'Вітаю! Хочу замовити (з сайту Alex_bes😈):'),
    T('order_end', 'Останній рядок тексту замовлення', '', 'Прошу підтвердити ціну та наявність 🙏')] },
  { id: 'ny', t: 'Банери та новорічне оформлення', banners: true, items: [
    B('show_ny_banner', 'Показувати верхній (новорічний) банер на головній', 'Можна увімкнути або вимкнути будь-коли без змін у коді.'),
    B('show_ny_text', 'Показувати напис поверх верхнього банера', 'Вимкніть, якщо завантажили банер зі своїм текстом на картинці.'),
    T('ny_title', 'Заголовок поверх верхнього банера', '', 'З Новим роком!'),
    T('ny_sub', 'Підзаголовок поверх верхнього банера', '', 'Миру, добра та вдалих проєктів!'),
    B('show_ny_snow', 'Показувати сніг і святкові ефекти', ''),
    T('radio_name', 'Назва радіо на сайті', 'Показується у підказці кнопки «Радіо».', 'Новорічні хіти'),
    T('radio_stream', 'Посилання на потік радіо (HTTPS MP3/AAC)', 'Залиште порожнім — гратиме українське Radio Relax Christmas (українські + світові новорічні хіти).', 'https://online.radiorelax.ua/RadioRelax_Christmas')] },
  { id: 'contacts', t: 'Контакти і посилання', items: [
    T('phone', 'Телефон', 'Формат +380XXXXXXXXX. Міняє кнопки «Подзвонити», WhatsApp і Viber на всіх сторінках.', '+380995264262'),
    T('tg', 'Особистий Telegram (нік без @)', 'Посилання «Telegram @…» у контактах і кошику. «Отримати консультацію» іде в бота.', 'alex_bespik'),
    T('consult', 'Текст повідомлення «Отримати консультацію»', 'Зараз не використовується: кнопка відкриває бота (?start=consult), і він одразу пише вам.', 'Добрий день! Потрібна консультація щодо:'),
    T('bot', 'Бот для замовлень (нік без @)', 'Кнопка «Отримати консультацію» і сповіщення про замовлення/статуси. Замовлення з кошика на сайті — окремо.', 'AlexBes_order_bot'),
    T('channel', 'Telegram-канал магазину (нік без @)', 'Верхня плашка, смуга контактів і підвал.', 'alex_bes_shoping'),
    T('tiktok', 'TikTok (нік без @)', 'Посилання в підвалі та контактах.', 'alex_bespik'),
    T('insta', 'Instagram (нік без @)', 'Посилання в підвалі та контактах.', 'alex_bespik')] },
  { id: 'top', t: 'Верхня плашка каналу і смуга контактів', items: [
    B('show_tg', 'Показувати плашку Telegram-каналу', 'Синя плашка «Telegram-магазин Alex_bes shop» на самому верху.'),
    T('tg_title', 'Заголовок плашки', '', 'Telegram-магазин Alex_bes shop'),
    T('tg_sub', 'Підпис плашки', '', 'Тут розіграші й акції для найкращих!'),
    T('tg_btn', 'Текст кнопки плашки', '', 'Перейти'),
    B('show_cta', 'Показувати смугу «Телефон · Telegram-канал»', 'Тонка смуга з телефоном і каналом під плашкою.')] },
  { id: 'head', t: 'Шапка сайту', items: [
    T('brand_sub', 'Підпис під назвою', 'Рядок під «Alex_bes» у шапці та підвалі.', 'Meiji · Palinal · інструмент для малярів'),
    T('search_ph', 'Підказка в полі пошуку', '', 'Пошук: Meiji, 923, RAL 9010, розчинник…'),
    B('show_radio', 'Показувати Радіо ROKS', 'Кнопка радіо в шапці й нижньому меню.')] },
  { id: 'home', t: 'Головна сторінка: блоки і заголовки', items: [
    B('show_bnr', 'Показувати банер з відео', 'Банер кузовних робіт з кнопкою консультації та «Як доїхати».'),
    T('hero_btn', 'Текст кнопки на банері', '', 'Отримати консультацію'),
    B('show_cats', 'Показувати плитки «Категорії»', ''),
    T('cats_title', 'Заголовок блоку категорій', '', 'Категорії'),
    B('show_tips', 'Показувати блок «Поради»', ''),
    T('tips_title', 'Заголовок блоку порад', '', ''),
    B('show_recent', 'Показувати «Ви переглядали»', 'Блок нещодавно переглянутих товарів.'),
    B('show_how', 'Показувати блок «Як замовити»', 'Разом з контактами (тексти — у наступному розділі).'),
    B('show_seo', 'Показувати SEO-текст унизу', 'Великий текст для Google внизу головної. Радимо не вимикати.'),
    T('seo_h2', 'Заголовок SEO-тексту', '', 'Фарбопульти, автофарби та ремонт авто — Чернівці і вся Україна')] },
  { id: 'how', t: 'Блок «Як замовити»', items: [
    T('how_title', 'Заголовок блоку', '', 'Як замовити'),
    T('step1t', 'Крок 1 — заголовок', '', 'Оберіть товар'), T('step1d', 'Крок 1 — текст', '', '', true),
    T('step2t', 'Крок 2 — заголовок', '', 'Надішліть замовлення'), T('step2d', 'Крок 2 — текст', 'Зараз: замовлення на сайті, у Telegram або WhatsApp.', '', true),
    T('step3t', 'Крок 3 — заголовок', '', 'Підтвердимо ціну і наявність'), T('step3d', 'Крок 3 — текст', '', '', true),
    T('step4t', 'Крок 4 — заголовок', '', 'Оплата і доставка'), T('step4d', 'Крок 4 — текст', '', '', true),
    B('show_moti', 'Показувати картку «Коротко й по суті»', ''),
    T('moti_title', 'Заголовок картки', '', 'Коротко й по суті'),
    T('moti1', 'Абзац 1', '', '', true), T('moti2', 'Абзац 2', '', '', true),
    T('moti_sign', 'Підпис', '', 'Удачі в камері, колего! — Alex_bes')] },
  { id: 'footer', t: 'Підвал сайту', items: [
    T('ftr_about', 'Текст про магазин', 'Сірий рядок під логотипом у підвалі.', '', true),
    T('ftr_note', 'Примітка внизу', 'Після «Ціни оновлено: дата».', 'Ціни та наявність підтверджуються при замовленні.'),
    B('show_pop', 'Показувати «Популярні розділи»', ''),
    B('show_ua', 'Показувати «Слава Україні!»', '')] },
  { id: 'seo', t: 'Google (SEO) головної сторінки', items: [
    T('home_title', 'Заголовок вкладки браузера', 'До 60 символів. Так сторінку бачать у пошуку.', 'Фарбопульти Meiji, SATA і автофарби PALINAL | Alex_bes, Чернівці'),
    T('home_desc', 'Опис для Google', 'До 160 символів. Google може оновити не одразу.', '', true)] },
  { id: 'look', t: 'Кольори сайту', items: [
    { k: 'c_accent', t: 'Акцентний колір', h: 'Кнопки, ціни, посилання. За замовчуванням жовтий #ffd700.', c: '#ffd700' },
    { k: 'c_bg', t: 'Колір фону', h: 'За замовчуванням темно-синій #062457.', c: '#062457' }] },
  { id: 'stats', t: 'Статистика відвідувань', items: [
    B('gc', 'Рахувати відвідування в GoatCounter', 'Вимкніть, якщо не потрібна статистика alexbes.goatcounter.com. Внутрішня статистика адмінки працює окремо.')] }
];
const OTHER = [
  ['Ціни, наявність, опис, фото, відео, приховати товар', '#products', 'Товари'],
  ['Порядок товарів у розділі', '#products', 'Товари → Порядок'],
  ['Масова зміна цін і наявності, знижка на категорію', '#products', 'Товари'],
  ['Курс євро, акції до дати, промокоди', '#promo', 'Акції'],
  ['Статуси замовлень (Нове, Підтверджено, Відправлено, Оплачено, Скасовано)', '#orders', 'Замовлення'],
  ['Відгуки покупців', '#reviews', 'Відгуки']
];
const ICS = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">';
const IC_SAVE = ICS + '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/></svg>';
const IC_GO = ICS + '<path d="M5 12h14M13 6l6 6-6 6"/></svg>';

let cur = {};
export function readSite(svc) {
  try { cur = JSON.parse((svc._site && svc._site.description) || '{}') || {}; } catch (e) { cur = {}; }
  return cur;
}
export function renderSettings(svc) {
  readSite(svc);
  const box = document.getElementById('set-box'); if (!box) return;
  if (box.querySelector('.set-sec [data-dirty]')) return; // не перетираємо незбережене
  const bnrCard = (slot, title, defSrc, vKey) => {
    const hasCustom = !!cur[vKey];
    return '<div class="bnr-up" data-bnr-slot="' + slot + '">' +
      '<div class="bnr-up__top"><b>' + esc(title) + '</b><span class="muted small" data-bnr-st="' + slot + '">' + (hasCustom ? 'Завантажено власний файл' : 'Стандартний банер сайту') + '</span></div>' +
      '<img class="bnr-up__img" data-bnr-prev="' + slot + '" src="' + esc(defSrc) + '" alt="' + esc(title) + '">' +
      '<div class="bnr-up__act">' +
        '<label class="btn btn--y adm-sm bnr-up__pick">Завантажити файл<input type="file" accept="image/webp,image/jpeg,image/png" data-bnr-file="' + slot + '" hidden></label>' +
        '<button class="btn btn--o adm-sm" type="button" data-bnr-reset="' + slot + '"' + (hasCustom ? '' : ' hidden') + '>Повернути стандартний</button>' +
      '</div>' +
      '<p class="muted small">Підтримує JPG, PNG, WebP та анімований WebP (до ~950 КБ; фото стискається автоматично).</p>' +
    '</div>';
  };
  const bnrBlock = '<div class="bnr-ups">' +
    bnrCard('ny', 'Верхній банер (під пошуком)', 'img/ny-banner-anim.webp', 'bnr_ny_v') +
    bnrCard('main', 'Головний банер «Кузовні роботи»', 'img/banner-bodywork-anim.webp', 'bnr_main_v') +
  '</div>';
  const nav = '<div class="set-bar"><input type="search" id="set-q" class="set-q" placeholder="Пошук по налаштуваннях (IBAN, бонуси, телефон, банер…)" aria-label="Пошук по налаштуваннях">' +
    '<button class="btn btn--y adm-sm" type="button" data-set-save-all>' + IC_SAVE + 'Зберегти всі зміни</button><span class="muted small" data-set-all-msg></span></div>' +
    '<div class="set-nav">' + SECTIONS.map((s, i) => '<button type="button" class="chip" data-set-jump="' + s.id + '">' + (i + 1) + '. ' + esc(s.t.split(':')[0].split('(')[0].trim()) + '</button>').join('') + '</div>';
  box.innerHTML = '<p class="muted small">Порожнє поле — як зараз на сайті (сірий текст у полі). Зміни зʼявляються на сайті одразу після збереження (у відвідувачів — при наступному відкритті сторінки).</p>' + nav +
    SECTIONS.map((s, i) => '<section class="adm-card set-sec" data-set="' + s.id + '"><h2 class="st-h2">' + (i + 1) + '. ' + esc(s.t) + '</h2>' + (s.banners ? bnrBlock : '') + '<ol class="set-list">' +
      s.items.map((it, j) => {
        const id = 'set-' + it.k, n = (i + 1) + '.' + (j + 1);
        let ctl;
        if (it.b) ctl = '<label class="set-chk"><input type="checkbox" id="' + id + '" data-k="' + it.k + '"' + (cur[it.k] === false ? '' : ' checked') + '> Так</label>';
        else if (it.c) ctl = '<span class="set-col"><input type="color" id="' + id + '" data-k="' + it.k + '" data-c="1" value="' + esc(cur[it.k] || it.c) + '"' + (cur[it.k] ? '' : ' data-def="1"') + '><button class="lnk" type="button" data-set-reset="' + it.k + '">Як було</button></span>';
        else if (it.big) ctl = '<textarea id="' + id + '" data-k="' + it.k + '" rows="2" maxlength="600" placeholder="' + esc(it.d || 'Як зараз на сайті') + '">' + esc(cur[it.k] || '') + '</textarea>';
        else ctl = '<input id="' + id + '" data-k="' + it.k + '" maxlength="200" placeholder="' + esc(it.d || 'Як зараз на сайті') + '" value="' + esc(cur[it.k] || '') + '">';
        return '<li class="set-it"><label class="set-l" for="' + id + '"><b>' + n + '. ' + esc(it.t) + '</b>' + (it.h ? '<span class="muted small">' + esc(it.h) + '</span>' : '') + '</label>' + ctl + '</li>';
      }).join('') + '</ol><div class="set-act"><button class="btn btn--y adm-sm" type="button" data-set-save="' + s.id + '">' + IC_SAVE + 'Зберегти розділ</button><span class="muted small" data-set-msg></span></div></section>').join('') +
    '<section class="adm-card set-sec"><h2 class="st-h2">' + (SECTIONS.length + 1) + '. Що налаштовується в інших вкладках</h2><ol class="set-list">' +
    OTHER.map((o, j) => '<li class="set-it"><span class="set-l"><b>' + (SECTIONS.length + 1) + '.' + (j + 1) + '. ' + esc(o[0]) + '</b></span><a class="btn btn--o adm-sm" href="' + o[1] + '">' + IC_GO + esc(o[2]) + '</a></li>').join('') + '</ol></section>';
  [['ny', '_banner_ny', 'bnr_ny_v'], ['main', '_banner_main', 'bnr_main_v']].forEach(async ([slot, docId, vKey]) => {
    if (!cur[vKey]) return;
    try {
      const snap = await fb.F.getDoc(fb.F.doc(fb.db, 'photos', docId));
      const d = snap.exists() && snap.data().data;
      const img = box.querySelector('[data-bnr-prev="' + slot + '"]');
      if (d && img) img.src = d;
    } catch {}
  });
}
function validateNext(next) {
  if (next.phone && !/^\+?380\d{9}$/.test(next.phone.replace(/[\s()-]/g, ''))) return 'Телефон: формат +380XXXXXXXXX';
  if (next.gift_min && !/^\d{2,7}$/.test(next.gift_min.replace(/\s/g, ''))) return 'Поріг подарунка: лише ціле число гривень';
  if (next.gift_min) next.gift_min = next.gift_min.replace(/\s/g, '');
  if (next.bon_pct) {
    const bp = Number(String(next.bon_pct).replace(',', '.'));
    if (!isFinite(bp) || bp < 0 || bp > 50) return 'Відсоток бонусів: число від 0 до 50 (наприклад 2.3)';
    next.bon_pct = String(bp);
  }
  for (const [k, lbl] of [['bon_min_spend', 'Мінімум бонусів'], ['bon_gun_min', 'Поріг фарбопульта'], ['inv_seq', 'Номер накладної']]) {
    if (next[k]) {
      const cleaned = String(next[k]).replace(/\s/g, '');
      if (!/^\d{1,7}$/.test(cleaned)) return lbl + ': лише ціле число';
      next[k] = String(parseInt(cleaned, 10));
    }
  }
  for (const k of ['tg', 'bot', 'channel', 'tiktok', 'insta']) if (next[k] && !/^@?[A-Za-z0-9_.]{3,40}$/.test(next[k])) return 'Нік: лише латиниця, цифри, _ і крапка';
  return '';
}

const BNR_META = {
  ny: { doc: '_banner_ny', vKey: 'bnr_ny_v', def: 'img/ny-banner-anim.webp' },
  main: { doc: '_banner_main', vKey: 'bnr_main_v', def: 'img/banner-bodywork-anim.webp' }
};
const MAX_BNR_DATA = 960000;
function fileToDataUrl(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '')); r.onerror = () => rej(new Error('Не вдалося прочитати файл')); r.readAsDataURL(file); });
}
async function encodeBannerFile(file) {
  if (!/^image\/(webp|jpeg|png)$/i.test(file.type || '')) throw new Error('Оберіть зображення JPG, PNG або WebP (анімований WebP теж підтримується).');
  const raw = await fileToDataUrl(file);
  if (/^data:image\/webp;base64,/i.test(raw) && raw.length <= MAX_BNR_DATA) return raw; // preserve animated WebP as-is
  const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Файл не є коректним зображенням')); im.src = raw; });
  const maxW = 1280, sc = img.width > maxW ? maxW / img.width : 1;
  const w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
  let out = raw;
  for (const q of [0.86, 0.78, 0.7, 0.6, 0.5, 0.4]) {
    let u = c.toDataURL('image/webp', q);
    if (!/^data:image\/webp/.test(u)) u = c.toDataURL('image/jpeg', q);
    out = u;
    if (u.length <= MAX_BNR_DATA) break;
  }
  if (out.length > MAX_BNR_DATA) throw new Error('Файл завеликий навіть після стиснення (ліміт ~950 КБ). Спробуйте менший розмір.');
  return out;
}
export async function settingsBannerFile(t, fb, toast) {
  if (!t || !t.hasAttribute || !t.hasAttribute('data-bnr-file')) return false;
  const slot = t.getAttribute('data-bnr-file'), m = BNR_META[slot], file = t.files && t.files[0];
  t.value = '';
  if (!m || !file) return true;
  const st = document.querySelector('[data-bnr-st="' + slot + '"]');
  const prev = document.querySelector('[data-bnr-prev="' + slot + '"]');
  const rst = document.querySelector('[data-bnr-reset="' + slot + '"]');
  if (st) st.textContent = 'Обробка та завантаження…';
  try {
    const data = await encodeBannerFile(file);
    const now = Date.now();
    await fb.F.setDoc(fb.F.doc(fb.db, 'photos', m.doc), { data, updatedAt: now });
    const next = Object.assign({}, cur, { [m.vKey]: String(now) });
    await fb.F.setDoc(fb.F.doc(fb.db, 'products', '_site'), { name: 'Налаштування сайту — тексти, контакти, блоки (службовий запис адмінки)', category: '', description: JSON.stringify(next), hidden: true, custom: true, createdAt: now, updatedAt: now });
    cur = next;
    if (prev) prev.src = data;
    if (rst) rst.hidden = false;
    if (st) st.textContent = 'Збережено (' + Math.round(data.length / 1024) + ' КБ) — уже на сайті';
    toast('Банер завантажено на сайт');
  } catch (e) {
    if (st) st.textContent = authErr(e);
  }
  return true;
}

export async function settingsClick(t, fb, toast) {
  const br = t.closest('[data-bnr-reset]');
  if (br) {
    const slot = br.getAttribute('data-bnr-reset'), m = BNR_META[slot];
    if (!m) return true;
    const st = document.querySelector('[data-bnr-st="' + slot + '"]');
    const prev = document.querySelector('[data-bnr-prev="' + slot + '"]');
    br.disabled = true; if (st) st.textContent = 'Повертаю стандартний…';
    try {
      await fb.F.deleteDoc(fb.F.doc(fb.db, 'photos', m.doc)).catch(() => {});
      const next = Object.assign({}, cur); delete next[m.vKey];
      const now = Date.now();
      await fb.F.setDoc(fb.F.doc(fb.db, 'products', '_site'), { name: 'Налаштування сайту — тексти, контакти, блоки (службовий запис адмінки)', category: '', description: JSON.stringify(next), hidden: true, custom: true, createdAt: now, updatedAt: now });
      cur = next;
      if (prev) prev.src = m.def;
      br.hidden = true;
      if (st) st.textContent = 'Стандартний банер сайту';
      toast('Повернуто стандартний банер');
    } catch (e) { if (st) st.textContent = authErr(e); }
    br.disabled = false; return true;
  }
  const j = t.closest('[data-set-jump]');
  if (j) { const el = document.querySelector('.set-sec[data-set="' + j.getAttribute('data-set-jump') + '"]'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; }
  const r = t.closest('[data-set-reset]');
  if (r) { const i = document.getElementById('set-' + r.getAttribute('data-set-reset')); const it = SECTIONS.flatMap((s) => s.items).find((x) => x.k === r.getAttribute('data-set-reset')); i.value = it.c; i.setAttribute('data-def', '1'); i.setAttribute('data-dirty', '1'); return true; }
  const allBtn = t.closest('[data-set-save-all]');
  if (allBtn) {
    const box = document.getElementById('set-box'), msg = box && box.querySelector('[data-set-all-msg]');
    const next = Object.assign({}, cur);
    for (const sec of SECTIONS) {
      const el = box.querySelector('.set-sec[data-set="' + sec.id + '"]'); if (!el) continue;
      for (const it of sec.items) {
        const i = el.querySelector('[data-k="' + it.k + '"]'); if (!i) continue;
        if (it.b) { if (i.checked) delete next[it.k]; else next[it.k] = false; }
        else if (it.c) { if (i.hasAttribute('data-def')) delete next[it.k]; else next[it.k] = i.value; }
        else { const v = i.value.trim(); if (v) next[it.k] = v; else delete next[it.k]; }
      }
    }
    const err = validateNext(next); if (err) { if (msg) msg.textContent = err; return true; }
    const json = JSON.stringify(next);
    if (json.length > 6000) { if (msg) msg.textContent = 'Забагато тексту (ліміт 6000 символів)'; return true; }
    allBtn.disabled = true; if (msg) msg.textContent = 'Зберігаю…';
    try {
      await fb.F.setDoc(fb.F.doc(fb.db, 'products', '_site'), { name: 'Налаштування сайту — тексти, контакти, блоки (службовий запис адмінки)', category: '', description: json, hidden: true, custom: true, createdAt: Date.now(), updatedAt: Date.now() });
      cur = next; box.querySelectorAll('[data-dirty]').forEach((x) => x.removeAttribute('data-dirty'));
      if (msg) msg.textContent = 'Усі зміни збережено'; toast('Усі налаштування збережено');
    } catch (e) { if (msg) msg.textContent = authErr(e); }
    allBtn.disabled = false; return true;
  }
  const b = t.closest('[data-set-save]'); if (!b) return false;
  const sec = SECTIONS.find((s) => s.id === b.getAttribute('data-set-save')), el = b.closest('.set-sec'), msg = el.querySelector('[data-set-msg]');
  const next = Object.assign({}, cur);
  for (const it of sec.items) {
    const i = el.querySelector('[data-k="' + it.k + '"]');
    if (it.b) { if (i.checked) delete next[it.k]; else next[it.k] = false; }
    else if (it.c) { if (i.hasAttribute('data-def')) delete next[it.k]; else next[it.k] = i.value; }
    else { const v = i.value.trim(); if (v) next[it.k] = v; else delete next[it.k]; }
  }
  const verr = validateNext(next); if (verr) { msg.textContent = verr; return true; }
  const json = JSON.stringify(next);
  if (json.length > 6000) { msg.textContent = 'Забагато тексту (ліміт 6000 символів на всі налаштування)'; return true; }
  b.disabled = true; msg.textContent = 'Зберігаю…';
  try {
    await fb.F.setDoc(fb.F.doc(fb.db, 'products', '_site'), { name: 'Налаштування сайту — тексти, контакти, блоки (службовий запис адмінки)', category: '', description: json, hidden: true, custom: true, createdAt: Date.now(), updatedAt: Date.now() });
    cur = next; el.querySelectorAll('[data-dirty]').forEach((x) => x.removeAttribute('data-dirty'));
    msg.textContent = 'Збережено'; toast('Розділ «' + sec.t + '» збережено');
  } catch (e) { msg.textContent = authErr(e); }
  b.disabled = false; return true;
}
export function settingsInput(t) {
  if (!t) return;
  if (t.id === 'set-q') {
    const q = t.value.trim().toLowerCase();
    document.querySelectorAll('#set-box .set-sec[data-set]').forEach((sec) => {
      let any = false;
      sec.querySelectorAll('.set-it').forEach((li) => {
        const hit = !q || li.textContent.toLowerCase().includes(q) || (li.querySelector('input,textarea') && (li.querySelector('input,textarea').placeholder || '').toLowerCase().includes(q));
        li.hidden = !hit; if (hit) any = true;
      });
      sec.hidden = !any && !sec.querySelector('h2').textContent.toLowerCase().includes(q);
      if (!sec.hidden && !any) sec.querySelectorAll('.set-it').forEach((li) => { li.hidden = false; });
    });
    return;
  }
  if (!t.closest || !t.closest('#set-box') || !t.hasAttribute('data-k')) return;
  t.setAttribute('data-dirty', '1'); if (t.hasAttribute('data-c')) t.removeAttribute('data-def');
}
