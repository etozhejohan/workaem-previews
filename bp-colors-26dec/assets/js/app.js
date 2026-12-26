/* BlackPromt — поведение сайта. Работает без сборки, подключается обычным <script defer>. */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var has = { gsap: typeof window.gsap !== 'undefined' };
  var gsap = window.gsap, ST = window.ScrollTrigger;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var data = { projects: [] };
  try { data = JSON.parse($('#bp-data').textContent); } catch (e) {}
  var bySlug = {}; data.projects.forEach(function (p) { bySlug[p.slug] = p; });

  function less() { return root.dataset.motion === 'less'; }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // В черновик может попасть только категория первого входа во вкладке.
  // Не сохраняем адрес, UTM, поисковый запрос или идентификатор посетителя.
  function entryChannel() {
    var query = new URLSearchParams(location.search);
    var source = (query.get('utm_source') || '').trim().toLowerCase();
    var medium = (query.get('utm_medium') || '').trim().toLowerCase();
    if (['cpc', 'ppc', 'cpm', 'cpa', 'paid', 'paid_social', 'paid_search', 'display', 'ads', 'banner'].includes(medium) ||
        ['ads', 'yandex_direct', 'yandex-direct', 'google_ads', 'vk_ads'].includes(source)) return 'BP-ADS';
    if (['2gis', '2gis.ru', '2гис'].includes(source)) return 'BP-2GIS';
    if (['vk', 'vk.com', 'vk.ru', 'vkontakte', 'telegram', 't.me', 'tg', 'ok', 'social'].includes(source) ||
        ['social', 'social_media'].includes(medium)) return 'BP-SOCIAL';
    if (['yandex', 'google', 'bing', 'search'].includes(source) || medium === 'organic') return 'BP-SEARCH';
    if (['referral', 'ref', 'partner'].includes(medium)) return 'BP-REF';
    if (!doc.referrer) return (source || medium) ? '' : 'BP-DIRECT';
    var ref;
    try { ref = new URL(doc.referrer); } catch (e) { return ''; }
    if (ref.protocol !== 'https:' && ref.protocol !== 'http:') return '';
    if (ref.origin === location.origin || /^(www\.)?blackpromt\.ru$/.test(ref.hostname)) return '';
    if (/(^|\.)2gis\.(ru|com|kz|by)$/.test(ref.hostname)) return 'BP-2GIS';
    if (/(^|\.)(vk\.com|vk\.ru|ok\.ru|t\.me|telegram\.me|telegram\.org|max\.ru)$/.test(ref.hostname)) return 'BP-SOCIAL';
    if (/(^|\.)(yandex\.(ru|com|by|kz)|ya\.ru|google\.(com|ru)|bing\.com|duckduckgo\.com)$/.test(ref.hostname)) return 'BP-SEARCH';
    return 'BP-REF';
  }
  var channelKey = 'bp-entry-channel', channel = '', channelBanner = $('[data-cookie]');
  var updateBriefPreview, refusedHere = false;
  function briefSource() {
    if (!root.dataset.metrikaReady || !channelBanner) return '';
    var allowed = false;
    try { allowed = !refusedHere && window.localStorage.getItem('bp-cookie') === 'yes'; } catch (e) {}
    if (!allowed) {
      channel = '';
      try { window.sessionStorage.removeItem(channelKey); } catch (e) {}
      return '';
    }
    if (channel) return channel;
    var saved;
    try { saved = window.sessionStorage.getItem(channelKey); } catch (e) {}
    if (['BP-SEARCH', 'BP-2GIS', 'BP-SOCIAL', 'BP-ADS', 'BP-REF', 'BP-DIRECT'].includes(saved)) {
      channel = saved;
      return channel;
    }
    channel = entryChannel();
    if (channel) try { window.sessionStorage.setItem(channelKey, channel); } catch (e) {}
    return channel;
  }
  if (channelBanner && root.dataset.metrikaReady) {
    function refreshChannel() {
      briefSource();
      if (updateBriefPreview) updateBriefPreview();
    }
    briefSource();
    channelBanner.addEventListener('click', function (e) {
      var button = e.target.closest('[data-cookie-yes], [data-cookie-no]');
      if (!button) return;
      refusedHere = button.hasAttribute('data-cookie-no');
      refreshChannel();
    });
    window.addEventListener('storage', function (e) {
      if (e.key !== 'bp-cookie' && e.key !== null) return;
      refusedHere = e.newValue !== 'yes';
      refreshChannel();
    });
    window.addEventListener('pageshow', refreshChannel);
  }

  if (has.gsap) {
    gsap.registerPlugin.apply(gsap, [ST, window.SplitText, window.Flip, window.ScrambleTextPlugin].filter(Boolean));
    gsap.defaults({ ease: 'power3.out', duration: 0.9 });
  }

  /* ---------- плавная прокрутка (только мышь и тачпад) ---------- */
  var lenis = null;
  function lenisOn() {
    if (lenis || !window.Lenis || !fine || less() || !has.gsap) return;
    lenis = new window.Lenis({ lerp: 0.115, anchors: true, prevent: function (n) { return !!n.closest('dialog'); } });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(lenisTick); gsap.ticker.lagSmoothing(0);
  }
  function lenisTick(t) { if (lenis) lenis.raf(t * 1000); }
  function lenisOff() { if (!lenis) return; gsap.ticker.remove(lenisTick); lenis.destroy(); lenis = null; }
  function scrollLock(on) { if (lenis) { if (on) lenis.stop(); else lenis.start(); } }

  /* ---------- шапка, полоса прогресса ---------- */
  var top = $('[data-top]'), bar = $('[data-progress]'), lastY = 0, ticking = false, ember = null;
  // На главной нет кнопки «Следующий блок». Подсветка якорей нужна и без неё.
  var sectionLinks = root.dataset.page === 'home' ? $$('.studio-link[href^="#"]') : [];
  var linkedSections = Array.from(new Set(sectionLinks.map(function (link) {
    return doc.getElementById(link.hash.slice(1));
  }).filter(Boolean)));
  var activeSection;
  linkedSections.forEach(function (section) {
    if (!section.hasAttribute('tabindex')) section.tabIndex = -1;
  });
  function markSection() {
    var marker = Math.max(top.offsetHeight + 24, window.innerHeight * .22);
    var current = linkedSections.find(function (section) {
      var rect = section.getBoundingClientRect();
      return rect.top <= marker && marker < rect.bottom;
    });
    if (current === activeSection) return;
    activeSection = current;
    sectionLinks.forEach(function (link) {
      if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY, max = doc.documentElement.scrollHeight - window.innerHeight;
      if (top && linkedSections.length) markSection();
      if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0) + ')';
      if (top) {
        top.classList.toggle('is-stuck', y > 24);
        top.classList.toggle('is-hidden', y > 640 && y > lastY + 4 && !doc.querySelector('dialog[open]'));
        if (y < lastY - 4) top.classList.remove('is-hidden');
      }
      if (ember) ember.scroll = clamp(y / (window.innerHeight * 0.9), 0, 1);
      if (paintNext) paintNext();
      lastY = y;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (linkedSections.length) {
    window.addEventListener('resize', onScroll, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(onScroll).observe($('#main'));
  }

  /* ---------- тёплое пятно за курсором ---------- */
  var warmth = $('[data-warmth]');
  if (warmth && fine && has.gsap) {
    var wx = gsap.quickTo(warmth, 'x', { duration: 0.9, ease: 'power3' }), wy = gsap.quickTo(warmth, 'y', { duration: 0.9, ease: 'power3' });
    window.addEventListener('pointermove', function (e) {
      if (less()) return; warmth.classList.add('is-on'); wx(e.clientX); wy(e.clientY);
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { warmth.classList.remove('is-on'); });
  }

  /* Курсор откликается на вход и наведение, название студии остаётся читаемым. */
  var logo = $('[data-logo]');
  function logoType(dur) {
    if (!logo || !has.gsap || less()) return;
    var caret = logo.nextElementSibling;
    if (caret) gsap.fromTo(caret, { scaleY: 0.25 }, { scaleY: 1, duration: dur, ease: 'power3.out', overwrite: true });
  }
  if (logo) { logo.parentNode.addEventListener('pointerenter', function () { logoType(0.7); }); }

  /* ---------- первый экран ---------- */
  var hero = $('[data-hero]'), sparks = null, stage = null, BG = { silk: 1, grid: 2, rings: 3, horizon: 4 };
  var fx = $('[data-fx]');
  function sparkColors() { if (!sparks) return; var cs = getComputedStyle(root); sparks.color = cs.getPropertyValue('--g2').trim(); sparks.color2 = cs.getPropertyValue('--g1').trim(); }
  if (fx && window.BPEmber) {
    sparks = new window.BPEmber.Sparks(fx); sparks.resize(); sparkColors();
    window.addEventListener('resize', function () { sparks.resize(); }, { passive: true });
    // искры из горячих кнопок и лёгкий след за быстрым курсором
    doc.addEventListener('click', function (e) {
      if (less()) return; if (e.target.closest('.btn--hot, .playbtn, .chip, .seg__btn, .themes__btn')) sparks.emit(e.clientX, e.clientY, 10);
    });
  }
  var word = $('[data-hero-target]'), chips = $$('[data-hero-word]'), cta = $('[data-hero-cta]');
  var CTA = { site: 'Показать сайты', app: 'Показать приложения', game: 'Показать игры' };
  var currentType = chips.length ? chips[0].dataset.heroWord : 'all', touched = false, cycle = null;
  var currentNeed = chips.length ? chips[0].dataset.need : '';

  function setWord(type, label) {
    currentType = type;
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.heroWord === type)); });
    if (cta && CTA[type]) $('span', cta).textContent = CTA[type];
    var chip = chips.filter(function (c) { return c.dataset.heroWord === type; })[0];
    currentNeed = chip ? chip.dataset.need : currentNeed; doc.dispatchEvent(new CustomEvent('bp:type'));
    $$('[data-stage-cap]').forEach(function (c) { c.hidden = c.dataset.stageCap !== type; });
    showTags(type);
    if (stage) stage.show(type, less());
    if (!word) return;
    if (has.gsap && !less()) {
      gsap.to(word, { duration: 0.75, ease: 'none', scrambleText: { text: label, chars: 'абвгдежзиклмнопрстуфхцчшыэюя', speed: 0.55, revealDelay: 0.08 } });
    } else word.textContent = label;
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () { touched = true; clearInterval(cycle); setWord(c.dataset.heroWord, c.dataset.label); });
  });
  if (cta) cta.addEventListener('click', function () { applyFilter(currentType, true); });

  var tagTimer = 0;
  function showTags(type) {
    clearTimeout(tagTimer);
    $$('[data-stage-tags]').forEach(function (t) { t.classList.remove('is-on'); });
    tagTimer = setTimeout(function () { var t = $('[data-stage-tags="' + type + '"]'); if (t) t.classList.add('is-on'); }, less() ? 0 : 1700);
  }
  function startCycle() {
    if (less() || chips.length < 2) return;
    var i = 0;
    cycle = setInterval(function () {
      if (location.hash === '#logo' || touched || less() || doc.hidden || window.scrollY > window.innerHeight * 0.8 || doc.querySelector('dialog[open]')) return;
      i = (i + 1) % chips.length; setWord(chips[i].dataset.heroWord, chips[i].dataset.label);
    }, 5200);
  }

  function initEmber() {
    var cv = $('[data-ember]');
    if (!cv || !window.BPEmber) return;
    var weak = (navigator.hardwareConcurrency || 4) <= 4 || !fine;
    ember = new window.BPEmber.Ember(cv, { scale: weak ? 0.4 : 0.5, fps: weak ? 30 : 60, maxPixels: weak ? 260000 : 520000, mode: BG[root.dataset.bg] || 4 });
    if (!ember.init()) { ember = null; cv.classList.add('is-live'); return; }   // остаётся статичный CSS-градиент
    cv.classList.add('is-live');
    if (!less() && root.dataset.bg !== 'plan') ember.start();
    var ro = function () { ember.resize(); };
    window.addEventListener('resize', ro, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { ember.visible = es[0].isIntersecting; }).observe(hero);
    doc.addEventListener('visibilitychange', function () { if (ember) ember.visible = !doc.hidden && ember.visible; if (!doc.hidden && ember) ember.visible = true; });

    var holdTimer = null, px = 0, py = 0;
    hero.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; if (!less()) ember.point(px, py); }, { passive: true });
    hero.addEventListener('pointerdown', function (e) {
      if (less() || e.target.closest('a,button,input,select')) return;
      px = e.clientX; py = e.clientY; ember.point(px, py);
      if (e.pointerType === 'touch') { if (sparks) sparks.emit(px, py, 14); return; }
      ember.hold = true; hero.classList.add('is-hot');
      holdTimer = setInterval(function () { if (sparks) sparks.emit(px + (Math.random() - 0.5) * 30, py, 4); }, 45);
    });
    var release = function () { if (ember) ember.hold = false; hero.classList.remove('is-hot'); clearInterval(holdTimer); };
    window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release);
  }

  function initStage() {
    var el = $('[data-stage]'); if (!el || !window.BPStage) return;
    var weak = (navigator.hardwareConcurrency || 4) <= 4 || !fine;
    stage = new window.BPStage(el, { count: weak ? 800 : 1500 }); stage.setColors();
    if (less()) { stage.show(currentType, true); showTags(currentType); } else stage.start();
    window.addEventListener('resize', function () { stage.resize(); }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { stage.visible = es[0].isIntersecting; }).observe(el);
    hero.addEventListener('pointermove', function (e) { if (!less()) stage.point(e.clientX, e.clientY); }, { passive: true });
    hero.addEventListener('pointerleave', function () { stage.unpoint(); });
    var qt = $('[data-quick-text]');
    // сцена «слушает» текст заявки: по словам понимает, что нужно, и показывает подходящее устройство
    var guess = function (v) { v = v.toLowerCase(); if (/игр|шутер|аркад|платформер/.test(v)) return 'game'; if (/прилож|кабинет|бот|crm|учёт|учет|сервис/.test(v)) return 'app'; if (/сайт|лендинг|магазин|каталог|визитк/.test(v)) return 'site'; return null; };
    if (qt) qt.addEventListener('input', function () {
      stage.pulse(0.55); qt.style.height = 'auto'; qt.style.height = qt.scrollHeight + 'px';
      var g = guess(qt.value);
      if (g && g !== currentType) { touched = true; clearInterval(cycle); var ch = chips.filter(function (c) { return c.dataset.heroWord === g; })[0]; if (ch) setWord(g, ch.dataset.label); }
    });
  }

  function intro() {
    if (!has.gsap || less()) return;
    if (!hero) { logoType(1.1); return; }
    var lines = $$('[data-intro-line]'), rest = $$('[data-intro]'), prompt = $('.prompt');
    gsap.set(lines.concat(rest), { animation: 'none' });
    var tl = gsap.timeline({ delay: 0.15 }); logoType(1.1);
    // сначала искры складываются в название студии, потом — в первый проект
    if (stage) {
      var go = function () {
        if (logo) stage.word(logo.textContent);
        if (location.hash === '#logo') return;
        setTimeout(function () { if (!touched) { stage.show(currentType); showTags(currentType); } }, 2100);
      };
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(go); else go();
    }
    tl.fromTo(lines, { opacity: 0, yPercent: 60, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, yPercent: 0, clipPath: 'inset(-10% -5% -25% -5%)', duration: 1.05, stagger: 0.12, ease: 'power4.out' }, 0)
      .fromTo(prompt, { fontVariationSettings: '"FLAR" 0, "VOLM" 0' }, { fontVariationSettings: '"FLAR" 100, "VOLM" 60', duration: 1.6, ease: 'power2.out' }, 0.1)
      .fromTo(rest, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.09, clearProps: 'transform' }, 0.45)
      .add(function () { gsap.set(lines, { clearProps: 'clipPath' }); startCycle(); heroLive(); });
  }

  // После вступления: буквы заголовка «греются» под курсором, экран уходит с параллаксом, форма слегка наклоняется.
  var heroLiveDone = false;
  function heroLive() {
    if (heroLiveDone || !has.gsap || less() || !hero) return; heroLiveDone = true;
    var lead = $('.prompt__lead', hero), chars = [];
    if (lead && fine) {
      var sp = window.SplitText.create(lead, { type: 'words,chars', charsClass: 'ch', wordsClass: 'wd' }); chars = sp.chars;
      hero.addEventListener('pointermove', function (e) {
        if (less()) return;
        for (var i = 0; i < chars.length; i++) {
          var c = chars[i], r = c.getBoundingClientRect();
          var d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
          var k = clamp(1 - d / 190, 0, 1), old = +c.dataset.k || 0;
          c.classList.toggle('up', k > old); c.dataset.k = k; c.style.setProperty('--k', k.toFixed(3));
        }
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { chars.forEach(function (c) { c.classList.remove('up'); c.dataset.k = 0; c.style.setProperty('--k', 0); }); });
    }
    var main = $('.hero__main', hero), quickEl = $('.stage', hero);
    gsap.to(main, { yPercent: -9, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    if (quickEl) {
      gsap.to($('.hero__side', hero), { yPercent: -16, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      if (fine) {
        var qx = gsap.quickTo(quickEl, 'rotationY', { duration: 0.8, ease: 'power3' }), qy = gsap.quickTo(quickEl, 'rotationX', { duration: 0.8, ease: 'power3' });
        gsap.set(quickEl, { transformPerspective: 1100 });
        hero.addEventListener('pointermove', function (e) {
          if (less()) return; var r = hero.getBoundingClientRect();
          qx(((e.clientX - r.left) / r.width - 0.5) * 16); qy((0.5 - (e.clientY - r.top) / r.height) * 11);
        }, { passive: true });
        hero.addEventListener('pointerleave', function () { qx(0); qy(0); });
      }
    }
  }

  /* ---------- появление при прокрутке: «нагрев и остывание» ---------- */
  var reveals = [];
  function initReveals() {
    if (!has.gsap || less()) return;
    var hot = getComputedStyle(root).getPropertyValue('--accent').trim();
    $$('[data-reveal="lines"]').forEach(function (el) {
      var st = window.SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: function (self) {
          return gsap.from(self.lines, {
            yPercent: 105, color: hot, duration: 1, stagger: 0.09, ease: 'power4.out', clearProps: 'color',
            scrollTrigger: { trigger: el, start: 'top 86%', once: true }
          });
        }
      });
      reveals.push(st);
    });
    $$('[data-reveal]:not([data-reveal="lines"])').forEach(function (el, i) {
      reveals.push(gsap.from(el, { opacity: 0, y: 26, duration: 0.9, delay: (i % 3) * 0.08, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
    });
    $$('[data-work]').forEach(function (el) {
      var media = $('.work__frame', el), body = $$('.work__body > *', el);
      var tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 84%', once: true } });
      tl.from(media, { clipPath: 'inset(100% 0 0 0 round 14px)', y: 40, duration: 1.15, ease: 'power4.out', clearProps: 'clipPath,transform' }, 0)
        .from(body, { opacity: 0, y: 22, duration: 0.75, stagger: 0.07 }, 0.2);
      reveals.push(tl);
    });
    // шаги: линия «прогорает» вместе с прокруткой
    $$('[data-sheet] i').forEach(function (l) { reveals.push(gsap.from(l, { scaleX: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: l, start: 'top 90%', once: true } })); });
    var steps = $('[data-steps]'), fill = $('[data-steps-fill]');
    if (steps && fill && !initStory()) {
      reveals.push(gsap.to(fill, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: steps, start: 'top 68%', end: 'bottom 62%', scrub: 0.6 } }));
      $$('[data-step]', steps).forEach(function (s) {
        ST.create({ trigger: s, start: 'top 66%', onEnter: function () { s.classList.add('is-lit'); }, onLeaveBack: function () { s.classList.remove('is-lit'); } });
      });
    }
    // «О нас»: слова проявляются по мере прокрутки, как при чтении
    $$('[data-words]').forEach(function (el) {
      var st = window.SplitText.create(el, { type: 'words', wordsClass: 'w' });
      reveals.push(st);
      reveals.push(gsap.fromTo(st.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.06, scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: 0.5 } }));
    });
    // цифры досчитываются, когда появляются
    $$('[data-count]').forEach(function (el, i) {
      var end = +el.dataset.count || 0, o = { v: 0 };
      reveals.push(gsap.to(o, { v: end, duration: 1.8, delay: i * 0.12, ease: 'power2.out',
        onUpdate: function () { el.textContent = Math.round(o.v).toLocaleString('ru-RU'); },
        scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
      reveals.push(gsap.from(el.parentNode, { opacity: 0, y: 30, duration: 0.9, delay: i * 0.12, scrollTrigger: { trigger: el, start: 'top 92%', once: true } }));
    });
    // лента кадров: ряды едут навстречу, при быстрой прокрутке слегка наклоняются
    var reel = $('[data-reel]');
    if (reel) {
      var rows = $$('[data-reel-row]', reel);
      rows.forEach(function (row) {
        var dir = +row.dataset.reelRow;
        reveals.push(gsap.fromTo(row, { xPercent: dir < 0 ? 0 : -12 }, { xPercent: dir < 0 ? -14 : 0, ease: 'none', scrollTrigger: { trigger: reel, start: 'top bottom', end: 'bottom top', scrub: 0.8 } }));
      });
      var skew = gsap.quickTo(rows, 'skewX', { duration: 0.5, ease: 'power3' });
      ST.create({ trigger: reel, start: 'top bottom', end: 'bottom top', onUpdate: function (self) { skew(clamp(self.getVelocity() / -260, -7, 7)); } });
      reveals.push(gsap.from($$('.reel__item', reel), { opacity: 0, scale: 0.9, duration: 0.8, stagger: { each: 0.03, from: 'center' }, scrollTrigger: { trigger: reel, start: 'top 88%', once: true } }));
    }
    var drift = $('[data-drift]');
    if (drift) reveals.push(gsap.fromTo($('.drift__row', drift), { xPercent: 0 }, { xPercent: -42, ease: 'none', scrollTrigger: { trigger: drift, start: 'top bottom', end: 'bottom top', scrub: 0.9 } }));
  }
  /* ---------- «Подход»: экран закрепляется, задача превращается в готовый сайт ---------- */
  function initStory() {
    var sec = $('[data-story]'), pin = $('[data-story-pin]');
    if (!sec || !pin || !has.gsap || less() || !window.matchMedia('(min-width: 62em)').matches || !$('[data-mock]', sec)) return false;
    sec.classList.add('story--live');
    var q = function (x) { return $(x, sec); }, stepsEl = $$('[data-step]', sec), fill = q('[data-steps-fill]');
    var text = q('[data-mock-text]'), prompt = q('[data-mock-prompt]'), wire = q('[data-mock-wire]'), wi = $$('[data-mock-wire] i', sec), shot = q('[data-mock-shot]');
    var draft = q('[data-mock-draft]'), done = q('[data-mock-done]'), ua = q('[data-mock-url-a]'), ub = q('[data-mock-url-b]');
    var setStep = function (n) { stepsEl.forEach(function (s, i) { s.classList.toggle('is-lit', i <= n); }); };
    gsap.set(wire, { opacity: 1 }); gsap.set(wi, { opacity: 0, scale: 0.5 }); gsap.set(done, { scale: 0.6 });
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: pin, start: 'top top', end: '+=2800', pin: true, scrub: 0.6, anticipatePin: 1,
      onUpdate: function (self) { setStep(Math.min(3, Math.floor(self.progress * 4.001))); gsap.set(fill, { scaleY: self.progress }); } } });
    tl.fromTo(text, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.85 }, 0.05)
      .to(prompt, { opacity: 0, yPercent: -8, duration: 0.3 }, 1)
      .to(wi, { opacity: 1, scale: 1, duration: 0.45, stagger: 0.07, ease: 'back.out(1.7)' }, 1.1)
      .to(draft, { opacity: 1, duration: 0.2 }, 1.2)
      .fromTo(shot, { opacity: 0, filter: 'grayscale(1) blur(16px) brightness(0.55)' }, { opacity: 1, filter: 'grayscale(0.7) blur(6px) brightness(0.8)', duration: 0.7 }, 2)
      .to(wire, { opacity: 0.3, duration: 0.6 }, 2.2)
      .to(wire, { opacity: 0, duration: 0.3 }, 3)
      .to(shot, { filter: 'grayscale(0) blur(0px) brightness(1)', duration: 0.55 }, 3)
      .to(draft, { opacity: 0, duration: 0.15 }, 3)
      .to(ua, { opacity: 0, duration: 0.15 }, 3.05).to(ub, { opacity: 1, duration: 0.15 }, 3.15)
      .to(done, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2.2)' }, 3.4)
      .to({}, { duration: 0.45 });
    reveals.push(tl); reveals.push({ kill: function () { sec.classList.remove('story--live'); gsap.set([text, prompt, wire, shot, draft, done, ua, ub].concat(wi), { clearProps: 'all' }); } });
    return true;
  }

  function showAll() {
    if (has.gsap) { ST.getAll().forEach(function (t) { t.kill(); }); reveals.forEach(function (r) { if (r && r.revert) r.revert(); else if (r && r.kill) r.kill(); }); reveals = []; }
    $$('[data-step]').forEach(function (s) { s.classList.add('is-lit'); });
    var fill = $('[data-steps-fill]'); if (fill) fill.style.transform = 'scaleY(1)';
  }

  /* ---------- фильтр работ ---------- */
  var seg = $('[data-seg]'), pill = seg && $('.seg__pill', seg), grid = $('[data-grid]'), cards = $$('[data-work]'), filter = 'all';
  var workDirections = { site: 'sites', software: 'software', app: 'software', game: 'games', ad: 'ads' };
  var workArchive = $('[data-work-archive]'), workArchiveLabel = workArchive && $('span', workArchive);
  var allWorksLabel = workArchiveLabel && workArchiveLabel.textContent;
  var archiveLabels = { sites: 'Все сайты', software: 'Все проекты ПО', games: 'Все игры', ads: 'Все рекламные ролики' };
  function movePill() {
    if (!seg) return; var b = $('.seg__btn[aria-selected="true"]', seg); if (!b) return;
    pill.style.width = b.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (b.offsetLeft) + 'px)';
  }
  function applyFilter(type, fromHero) {
    if (!seg) return;
    if (!$('.seg__btn[data-filter="' + type + '"]', seg)) type = 'all';
    var changed = type !== filter; filter = type;
    $$('.seg__btn', seg).forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.filter === type)); });
    movePill();
    if (!changed) return;
    if (workArchive) {
      var direction = workDirections[type];
      workArchive.setAttribute('href', 'portfolio/' + (direction ? '?direction=' + direction : ''));
      workArchiveLabel.textContent = archiveLabels[direction] || allWorksLabel;
    }
    var match = function (c) { return type === 'all' || c.dataset.types.split(' ').indexOf(type) >= 0; };
    $$('[data-work-link]', grid).forEach(function (link) {
      var url = new URL(link.href);
      if (workDirections[type]) url.searchParams.set('direction', workDirections[type]);
      else url.searchParams.delete('direction');
      link.href = url.href;
    });
    var empty = $('[data-works-empty]');
    if (empty) {
      empty.hidden = cards.some(match);
      var hasPublished = data.projects.some(function (project) { return !project.draft && window.BPRender.projectTypes(project).includes(type); });
      $('[data-empty-message]', empty).textContent = hasPublished ? 'В этом направлении пока нет избранных работ.' :
        type === 'ad' ? 'Рекламные ролики пока не опубликованы.' : 'Проекты пока не опубликованы.';
    }
    if (has.gsap && !less() && !fromHero) {
      var state = window.Flip.getState(cards);
      cards.forEach(function (c) { c.hidden = !match(c); });
      window.Flip.from(state, {
        duration: 0.75, ease: 'power3.inOut', absolute: true, nested: true,
        onEnter: function (els) { return gsap.fromTo(els, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.55, delay: 0.15 }); },
        onLeave: function (els) { return gsap.to(els, { opacity: 0, scale: 0.96, duration: 0.3 }); },
        onComplete: function () { gsap.set(cards, { clearProps: 'opacity,scale,transform' }); ST.refresh(); }
      });
    } else {
      cards.forEach(function (c) { c.hidden = !match(c); });
      if (has.gsap) ST.refresh();
    }
  }
  if (seg) {
    seg.addEventListener('click', function (e) { var b = e.target.closest('[data-filter]'); if (b) applyFilter(b.dataset.filter); });
    window.addEventListener('resize', movePill, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(movePill);
    movePill();
  }

  /* ---------- карточки: наклон, подсветка, прокрутка скриншота ---------- */
  $$('[data-tilt]').forEach(function (m) {
    m.addEventListener('pointermove', function (e) {
      var r = m.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      m.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); m.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      if (!fine || less()) return;
      m.style.setProperty('--rx', ((0.5 - y) * 5).toFixed(2) + 'deg'); m.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg');
    }, { passive: true });
    m.addEventListener('pointerleave', function () { m.style.setProperty('--rx', '0deg'); m.style.setProperty('--ry', '0deg'); });
  });
  $$('[data-pan]').forEach(function (view) {
    var img = $('img', view), hovering = false, target = 0;
    function span() { return Math.max(0, img.offsetHeight - view.offsetHeight); }
    var to = has.gsap ? gsap.quickTo(img, 'y', { duration: 0.7, ease: 'power3' }) : function (v) { img.style.transform = 'translateY(' + v + 'px)'; };
    function set(p) { target = clamp(p, 0, 1); to(-target * span()); }
    view.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') hovering = true; });
    view.addEventListener('pointerleave', function () { hovering = false; });
    view.addEventListener('pointermove', function (e) {
      if (!hovering) return; var r = view.getBoundingClientRect(); set(((e.clientY - r.top) / r.height - 0.12) / 0.76);
    }, { passive: true });
    if (has.gsap && !less()) ST.create({ trigger: view, start: 'top 85%', end: 'bottom 15%', onUpdate: function (s) { if (!hovering) set(s.progress * 0.55); } });
  });

  /* ---------- «магнитные» кнопки и тёплое пятно на кнопке ---------- */
  doc.addEventListener('pointermove', function (e) {
    var b = e.target.closest && e.target.closest('.btn'); if (!b) return;
    var r = b.getBoundingClientRect(); b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px');
  }, { passive: true });
  if (fine && has.gsap) $$('[data-magnetic]').forEach(function (el) {
    var x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', function (e) {
      if (less()) return; var r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.22); y((e.clientY - r.top - r.height / 2) * 0.32);
    }, { passive: true });
    el.addEventListener('pointerleave', function () { gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' }); });
  });

  /* ---------- окно с игрой ---------- */
  var player = $('[data-player]'), pStage = $('[data-player-stage]');
  function openPlayer(slug) {
    var p = bySlug[slug]; if (!p || !p.play || !player) return;
    if (caseDlg && caseDlg.open) caseDlg.close();
    $('[data-player-title]').textContent = p.title; $('[data-player-hint]').textContent = p.play.hint || '';
    $('[data-player-new]').href = p.play.src;
    pStage.innerHTML = '<p class="player__loading">Загружаем игру…</p>';
    var f = doc.createElement('iframe');
    f.title = 'Игра «' + p.title + '»'; f.allow = 'fullscreen; gamepad; autoplay'; f.setAttribute('allowfullscreen', '');
    f.addEventListener('load', function () { var l = $('.player__loading', pStage); if (l) l.remove(); try { f.contentWindow.focus(); } catch (e) {} });
    f.src = p.play.src;
    player.showModal(); pStage.appendChild(f); scrollLock(true);
    if (has.gsap && !less()) gsap.fromTo($('.player__win', player), { opacity: 0, scale: 0.92, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'power4.out', clearProps: 'transform' });
  }
  if (player) {
    player.addEventListener('close', function () { pStage.innerHTML = ''; scrollLock(false); if (doc.fullscreenElement) try { doc.exitFullscreen(); } catch (e) {} });
    $('[data-player-close]').addEventListener('click', function () { player.close(); });
    $('[data-player-full]').addEventListener('click', function () {
      try { var r = pStage.requestFullscreen && pStage.requestFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
    });
    player.addEventListener('click', function (e) { if (e.target === player) player.close(); });
  }

  /* ---------- окно «Как делали» ---------- */
  var caseDlg = $('[data-casedlg]'), caseBox = $('[data-case-content]');
  function openCase(slug) {
    var p = bySlug[slug]; if (!p || !caseDlg || !window.BPRender) return;
    caseBox.innerHTML = window.BPRender.caseHtml(p, workDirections[filter]);
    caseDlg.showModal(); $('.case__sheet', caseDlg).scrollTop = 0; scrollLock(true);
    doc.dispatchEvent(new CustomEvent('bp:goal', { detail: { name: 'case_open' } }));
    if (has.gsap && !less()) {
      gsap.fromTo($('.case__sheet', caseDlg), { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power4.out', clearProps: 'transform' });
      gsap.from($$('.case__content > *', caseDlg), { opacity: 0, y: 20, duration: 0.6, stagger: 0.06, delay: 0.12 });
      gsap.from($$('.shot', caseDlg), { clipPath: 'inset(0 100% 0 0)', duration: 0.9, stagger: 0.1, delay: 0.25, ease: 'power4.out', clearProps: 'clipPath' });
    }
  }
  if (caseDlg) {
    caseDlg.addEventListener('close', function () {
      $$('video', caseBox).forEach(function (video) { video.pause(); });
      scrollLock(false);
    });
    $('[data-case-close]').addEventListener('click', function () { caseDlg.close(); });
    caseDlg.addEventListener('click', function (e) { if (e.target === caseDlg) caseDlg.close(); });
  }
  doc.addEventListener('click', function (e) {
    var pl = e.target.closest('[data-play]'); if (pl) { e.preventDefault(); openPlayer(pl.dataset.play); return; }
    var cs = e.target.closest('[data-case]'); if (cs) { e.preventDefault(); openCase(cs.dataset.case); }
  });

  /* ---------- сообщения: быстрая форма и конструктор фразы ---------- */
  // Запасные способы связи используют тот же текст, что и заявка.
  function copyText(text, done) {
    try {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } catch (e) { done(false); }
  }
  function selectCopyText(el) {
    var selection = window.getSelection();
    if (!selection) return;
    var range = doc.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  function wireMessage(form, compose, subject, canShare) {
    var sync = function () {
      var t = compose();
      $$('[data-send]', form).forEach(function (a) {
        var base = a.dataset.base || (a.dataset.base = a.getAttribute('href'));
        if (canShare && !canShare()) { a.href = base; return; }
        if (a.dataset.send === 'email') a.href = base.split('?')[0] + '?subject=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(t);
      });
      return t;
    };
    ['input', 'change'].forEach(function (ev) { form.addEventListener(ev, sync); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    doc.addEventListener('bp:type', sync);
    var btn = $('[data-copy]', form), label = $('[data-copy-label]', form);
    if (btn) btn.addEventListener('click', function () {
      var t = sync(), done = function (ok) {
        label.textContent = ok ? 'Скопировано' : 'Не получилось скопировать';
        var help = $('[data-copy-help]', form), preview = $('[data-brief-text]', form);
        if (help) help.hidden = ok;
        if (!ok && preview) {
          preview.closest('details').open = true;
          selectCopyText(preview);
        }
        setTimeout(function () { label.textContent = 'Скопировать текст'; }, 2200);
      };
      copyText(t, done);
    });
    sync();
  }
  var quick = $('[data-quick]');
  if (quick) {
    var qText = $('[data-quick-text]', quick), qNeed = $('[data-quick-need]', quick);
    wireMessage(quick, function () {
      if (qNeed) qNeed.textContent = currentNeed;
      var t = (quick.dataset.greeting || 'Здравствуйте!') + ' ' + currentNeed + '.';
      if (qText.value.trim()) t += ' ' + qText.value.trim();
      return t;
    }, function () { return 'Заказ: ' + currentNeed.toLowerCase(); });
  }
  if (doc.documentElement.dataset.page === 'home' && location.hash === '#quotes') {
    location.replace(new URL('reviews/', doc.baseURI).href);
  }
  var brief = $('[data-brief]');
  if (brief) {
    var what = $('[data-brief-what]', brief), task = $('[data-brief-task]', brief), out = $('[data-brief-text]', brief);
    var siteFormat = $('[data-brief-format]', brief), formatField = $('[data-brief-format-field]', brief);
    var reference = $('[data-brief-reference]', brief), example = $('[data-brief-example]', brief);
    var contactSection = brief.closest('section'), contactTitle = $('#contact-title', contactSection);
    var directChat = $('.contact__chat', contactSection), contactNote = $('[data-contact-note]', contactSection);
    var initialTitle = contactTitle.textContent, initialNote = contactNote.textContent;
    var selection = $('[data-brief-selection]', brief), question = $('[data-brief-question]', brief);
    var dropPackage = $('[data-drop-package]', brief), chosenPackage = null;
    var manual = $('[data-brief-manual]', brief), lastChoice;
    var replyContact = $('[data-brief-contact]', brief);
    var extraContact = $('[data-brief-extra]', brief), briefCheck = $('[data-brief-consent]', brief);
    var chatLabel = directChat && $('span', directChat), normalChatLabel = chatLabel && chatLabel.textContent;
    function resetBriefConsent() {
      if (briefCheck) briefCheck.checked = false;
      delete manual.dataset.visible;
    }
    if (extraContact) {
      replyContact.addEventListener('input', resetBriefConsent);
      $('[data-remove-contact]', extraContact).addEventListener('click', function () {
        replyContact.value = '';
        replyContact.dispatchEvent(new Event('input', { bubbles: true }));
        var details = replyContact.closest('details');
        (details && !details.open ? $('summary', details) : replyContact).focus({ preventScroll: true });
      });
    }
    brief.addEventListener('change', function (e) {
      if (e.target === brief || e.target.matches('[data-brief-term]')) resetBriefConsent();
    });
    var mailLink = $('[data-send="email"]', brief), copyAddress = $('[data-copy-address]', brief);
    if (mailLink && copyAddress) {
      var email = $('[data-email]', brief), mailHelp = $('[data-mail-help]', brief), addressStatus = $('[data-address-status]', brief);
      copyAddress.hidden = false;
      mailLink.addEventListener('click', function () {
        if (!briefConsent()) return;
        mailHelp.textContent = 'Отправьте черновик из почты. Если он не открылся, скопируйте адрес студии и текст заявки в новое письмо.';
      });
      copyAddress.addEventListener('click', function () {
        copyText(email.textContent, function (ok) {
          if (!ok) selectCopyText(email);
          addressStatus.textContent = ok ? 'Адрес скопирован.' : 'Скопируйте выделенный адрес вручную.';
        });
      });
    }
    var initialTaskHint = task.placeholder;
    function syncSelection() {
      var option = what.options[what.selectedIndex], type = option && option.dataset.type;
      formatField.hidden = type !== 'site';
      var placeholder = initialTaskHint || 'Расскажите о задаче.';
      if (!directChat || !window.BPContact || brief.dataset.delivery !== 'telegram-direct') {
        task.placeholder = placeholder;
        return;
      }
      var format = !formatField.hidden && siteFormat.value && siteFormat.options[siteFormat.selectedIndex];
      var title = chosenPackage ? chosenPackage.packageTitle : format ? format.textContent : '';
      var item = example.value.trim();
      if (item) {
        var product = title || (option && option.textContent) || 'Проект';
        title = product + (reference.dataset.feature ? ' с функцией «' : ' по примеру «') + item + '»';
      }
      var contact = replyContact.value.trim();
      if (extraContact) {
        extraContact.hidden = !contact;
        $('[data-brief-extra-value]', extraContact).textContent = contact;
      }
      var term = $('[data-brief-term]', brief);
      var hasDraft = title || task.value.trim() || contact || (term && term.value) ||
        $('[data-brief-needs] [aria-pressed="true"]', brief) || type !== 'site';
      if (chatLabel) chatLabel.textContent = hasDraft ? 'Открыть чат без черновика' : normalChatLabel;
      var choice = [type, title, reference.dataset.slug || '', chosenPackage && chosenPackage.package].join(':');
      if (lastChoice === choice) return;
      if (lastChoice !== undefined) resetBriefConsent();
      lastChoice = choice;
      contactTitle.textContent = title || initialTitle;
      contactNote.textContent = chosenPackage
        ? chosenPackage.packagePrice + ' · ' + chosenPackage.packageTerm + '. Цена и срок уже в черновике.'
        : title ? 'Ваш выбор уже в сообщении. Можно сразу спросить Ивана о цене и сроках.' : initialNote;
      if (dropPackage) dropPackage.hidden = !chosenPackage;
      contactSection.classList.toggle('contact--selected', !!title);
      directChat.hidden = !!title;
      $('summary', selection).hidden = !title;
      if (!title) selection.open = true;
      task.required = !title;
      question.textContent = title ? 'Детали (по желанию)' : 'Что хотите сделать?';
      var hints = {
        landing: 'Например, собираем заявки на курс.',
        company: 'Например, открываем вторую клинику.',
        custom: 'Например, считаем цену проката по дням.'
      };
      task.placeholder = chosenPackage ? 'Расскажите о своём бизнесе или пришлите ссылку на него.'
        : title ? (format && hints[format.value] || 'Что взять из примера, а что изменить?') : placeholder;
    }
    function composeBrief() {
      var format = !formatField.hidden && siteFormat.options[siteFormat.selectedIndex];
      var topic = (format && format.dataset.topic) || what.value;
      if (chosenPackage) topic = chosenPackage.packageTitle.toLowerCase() + ' за ' + chosenPackage.packagePrice +
        ' (срок — ' + chosenPackage.packageTerm + ')';
      var parts = [(brief.dataset.greeting || 'Здравствуйте!') + ' Хочу обсудить ' + topic + '.'];
      if (task.value.trim()) parts.push(task.value.trim());
      if (example.value.trim()) parts.push((reference.dataset.feature ? 'Нужна функция «' : 'Пример из портфолио — «') + example.value.trim() + '».');
      var nd = $$('[data-brief-needs] [aria-pressed="true"]', brief).map(function (x) { return x.textContent; });
      var extras = chosenPackage ? nd.filter(function (name) {
        return !['каталог с ценами', 'форма заявки', 'калькулятор'].includes(name.trim().toLowerCase());
      }) : [];
      if (extras.length) nd = nd.filter(function (name) { return !extras.includes(name); });
      if (nd.length) parts.push((nd.length === 1 ? 'Меня интересует ' : 'Меня интересуют ') + nd.join(', ') + '.');
      if (extras.length) parts.push('Отдельно прошу оценить дополнения — ' + extras.join(', ') + '.');
      var tm = $('[data-brief-term]', brief); if (tm && tm.value) parts.push('Желаемый срок — ' + tm.value + '.');
      if (!chosenPackage && !task.required && !task.value.trim()) parts.push('Подскажите, пожалуйста, сколько это будет стоить и сколько времени займёт работа?');
      return parts.join('\n\n');
    }
    function briefConsent() { return window.BPContact && window.BPContact.readConsent(brief); }
    brief.addEventListener('click', function (event) {
      if (!event.target.closest('[data-send]') || briefConsent()) return;
      event.preventDefault();
      var checkbox = $('[data-brief-consent]', brief);
      if (checkbox) { checkbox.focus(); checkbox.reportValidity(); }
    });
    function briefDraft() {
      var contact = replyContact.value.trim(), consent = briefConsent();
      var code = brief.dataset.delivery === 'telegram-direct' ? briefSource() : '';
      return composeBrief() + (contact ? '\n\nДля ответа — ' + contact : '') +
        (code ? '\n\nИсточник: ' + code : '') + (consent ? '\n\n' + consent.statement : '');
    }
    updateBriefPreview = function () { out.textContent = briefDraft(); };
    wireMessage(brief, function () {
      syncSelection();
      var text = briefDraft();
      out.textContent = text;
      return text;
    }, function () { return 'Обсудить ' + what.value; }, briefConsent);
    if (window.BPContact) {
      var directMessagesOnly = brief.dataset.delivery === 'telegram-direct';
      var sendLead = window.BPContact.createSender(brief);
      var submitLead = $('[data-brief-submit]', brief), leadStatus = $('[data-brief-status]', brief);
      var alternatives = $('[data-brief-alternatives]', brief), route = $('[data-brief-route]', brief);
      var profile = $('[data-telegram-profile]', brief);
      var leadPending = false, deliveredLead = '', leadReady, manualAfterError = false;
      function showLeadRoute(ready) {
        leadReady = ready;
        submitLead.hidden = !ready && !profile && (directMessagesOnly || !mailLink);
        submitLead.firstElementChild.textContent = ready ? 'Отправить заявку' :
          profile ? 'Открыть черновик в Telegram' : 'Открыть черновик письма';
        route.textContent = ready ? '' : profile
          ? 'Текст передаётся Telegram при открытии. Иван увидит его, когда вы нажмёте «Отправить».'
          : mailLink ? 'Откроем готовое письмо. Отправьте его из своей почты.' : 'Выберите другой способ связи.';
        if (!ready && !profile && !mailLink) alternatives.open = true;
      }
      function refreshLeadRoute() {
        return window.BPContact.isReady(brief).then(function (ready) {
          showLeadRoute(ready && !manualAfterError);
          return leadReady;
        });
      }
      if (directMessagesOnly) showLeadRoute(false);
      else if ('IntersectionObserver' in window) {
        var leadObserver = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) { refreshLeadRoute(); leadObserver.disconnect(); }
        }, { rootMargin: '350px' });
        leadObserver.observe(brief);
      } else refreshLeadRoute();
      if (!directMessagesOnly) brief.addEventListener('focusin', refreshLeadRoute);
      function currentLead() {
        var consent = briefConsent();
        return { type: 'lead', contact: replyContact.value.trim(), message: composeBrief(), consentVersion: consent && consent.version, website: brief.elements.website.value };
      }
      function onBriefEdit() {
        task.setCustomValidity(''); replyContact.setCustomValidity('');
        if (leadPending) return;
        if (deliveredLead && deliveredLead === JSON.stringify(currentLead())) return;
        submitLead.disabled = false;
        leadStatus.textContent = '';
      }
      brief.addEventListener('input', onBriefEdit);
      brief.addEventListener('change', onBriefEdit);
      brief.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (leadPending) return;
        var lead = currentLead(), submitted = JSON.stringify(lead);
        if (submitted === deliveredLead) {
          leadStatus.textContent = 'Эта заявка уже доставлена.';
          return;
        }
        task.setCustomValidity(task.required && !task.value.trim() ? 'Расскажите о задаче.' :
          lead.message.length > 3000 ? 'Сократите описание или список пожеланий.' : '');
        if (!directMessagesOnly) replyContact.setCustomValidity(lead.contact ? '' : 'Оставьте контакт для ответа.');
        if (!brief.reportValidity()) return;
        if (!lead.consentVersion) {
          leadStatus.textContent = 'Обновите страницу, чтобы прочитать и подтвердить согласие на обработку данных.';
          return;
        }
        if (leadReady === false && profile) {
          var draft = briefDraft();
          var requested = window.BPContact.openTelegramDraft(profile.href, draft);
          if (requested) {
            flyPlane();
            doc.dispatchEvent(new CustomEvent('bp:goal', { detail: {
              name: 'telegram_draft', placement: 'brief', project: reference.dataset.project || '', feature: reference.dataset.feature || ''
            } }));
          }
          // Telegram не подтверждает открытие чата. Запасной путь показываем при каждой попытке.
          leadStatus.textContent = requested
            ? 'Если черновик не появился, скопируйте текст и вставьте его в чат.'
            : 'Скопируйте текст и вставьте его в личный чат.';
          manual.dataset.visible = 'true';
          manual.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          return;
        }
        if (directMessagesOnly) return;
        leadPending = true;
        submitLead.disabled = true;
        try {
          var shownRoute = leadReady;
          if (!await refreshLeadRoute()) {
            if (!briefConsent()) return;
            if (profile || shownRoute !== false || !mailLink) return;
            alternatives.open = true;
            leadStatus.textContent = 'Отправьте письмо в почтовом приложении. Если оно не открылось, скопируйте адрес и текст ниже.';
            window.location.href = mailLink.href;
            return;
          }
          // A route change needs another, explicit click on the updated action.
          if (shownRoute === false || !briefConsent()) return;
          leadStatus.textContent = 'Отправляем заявку…';
          await sendLead(lead);
          deliveredLead = submitted;
          leadStatus.textContent = 'Заявка доставлена. Ответим по указанному контакту.';
          doc.dispatchEvent(new CustomEvent('bp:goal', { detail: { name: 'lead_submit' } }));
        } catch (error) {
          alternatives.open = true;
          if (profile) {
            manualAfterError = true;
            showLeadRoute(false);
            leadStatus.textContent = 'Доставка не подтверждена. Можно открыть черновик в Telegram и отправить его владельцу.';
          } else leadStatus.textContent = error.status === 429
            ? 'Слишком много попыток. Попробуйте позже или напишите нам напрямую.'
            : 'Доставка не подтверждена. Попробуйте ещё раз или напишите нам напрямую.';
        } finally {
          leadPending = false;
          submitLead.disabled = deliveredLead === JSON.stringify(currentLead());
        }
      });
    }
    var formats = ['landing', 'company', 'custom'];
    var features = { car: 'Разборка машины в 3D', neon: 'Конфигуратор неоновой вывески', day: 'Интерактивная смена времени суток',
      rent: 'Калькулятор мотопроката', route: 'Интерактивная карта маршрута', compare: 'Сравнение до и после',
      house: '3D-конфигуратор дома', clean: 'Интерактивная химчистка' };
    var restoringChoice = false;
    function findPublicProject(slug) {
      if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;
      return data.projects.find(function (p) {
        return !p.draft && p.slug === slug && (!p.types || p.types.includes('site'));
      });
    }
    function clearExample() {
      example.value = '';
      reference.dataset.slug = '';
      reference.dataset.project = '';
      reference.dataset.feature = '';
      reference.hidden = true;
    }
    // Ссылку составляем только по кодам из каталога. Введённые вручную поля остаются в форме.
    function syncBriefAddress() {
      if (restoringChoice) return;
      chosenPackage = null;
      var url = new URL(location.pathname, location.origin);
      url.hash = 'contact';
      url.searchParams.set('brief', 'sites');
      if (formats.includes(siteFormat.value)) url.searchParams.set('format', siteFormat.value);
      var project = findPublicProject(reference.dataset.project), feature = reference.dataset.feature;
      if (project && example.value === project.title) url.searchParams.set('project', project.slug);
      else if (Object.prototype.hasOwnProperty.call(features, feature) && example.value === features[feature]) {
        url.searchParams.set('feature', feature);
      }
      if (location.href !== url.href) history.replaceState(history.state, '', url.href);
    }
    what.addEventListener('change', function () {
      if (restoringChoice) return;
      siteFormat.value = '';
      clearExample();
      syncBriefAddress();
    });
    siteFormat.addEventListener('change', syncBriefAddress);
    example.addEventListener('input', syncBriefAddress);
    if (dropPackage) dropPackage.addEventListener('click', function () {
      siteFormat.value = '';
      siteFormat.dispatchEvent(new Event('change', { bubbles: true }));
      siteFormat.focus({ preventScroll: true });
    });
    // Из URL берём только код. Название, цена и срок всегда из опубликованного предложения.
    function findPackage(code) {
      if (code !== 'site') return null;
      var link = $('a[data-start-brief][data-package="site"]');
      return link && link.dataset.packageTitle && link.dataset.packagePrice && link.dataset.packageTerm ? link.dataset : null;
    }
    function openBriefIntent(url) {
      if (url.hash !== '#contact') return;
      // Старые ссылки на ролики и комплексный запуск открывают обычный вопрос о сайте.
      var siteIntent = url.searchParams.get('brief') === 'sites';
      var format = siteIntent && url.searchParams.get('format');
      siteFormat.value = formats.includes(format) ? format : '';
      var project = siteIntent && findPublicProject(url.searchParams.get('project'));
      var feature = siteIntent && url.searchParams.get('feature');
      var featureName = Object.prototype.hasOwnProperty.call(features, feature) ? features[feature] : '';
      var slug = project ? project.slug : featureName ? 'lab-' + feature : '';
      chosenPackage = siteIntent && !slug && !format ? findPackage(url.searchParams.get('package')) : null;
      if (chosenPackage) siteFormat.value = 'landing';
      example.value = project ? project.title : featureName;
      reference.dataset.slug = slug;
      reference.dataset.project = project ? project.slug : '';
      reference.dataset.feature = !project && featureName ? feature : '';
      reference.hidden = !slug;
      delete manual.dataset.visible;
      restoringChoice = true;
      try {
        example.dispatchEvent(new Event('input', { bubbles: true }));
      } finally { restoringChoice = false; }
      selection.open = task.required;
    }
    openBriefIntent(new URL(location.href));
    window.addEventListener('popstate', function () { openBriefIntent(new URL(location.href)); });
    doc.addEventListener('click', function (e) {
      var link = e.target.closest('a[data-start-brief], a[href="#contact"]');
      if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      var url = link.getAttribute('href') === '#contact' ? new URL(location.pathname + '#contact', location.origin) : new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname) return;
      e.preventDefault();
      e.stopPropagation(); // Lenis also listens for anchors on window.
      var modal = link.closest('dialog[open]');
      if (modal) { modal.close(); scrollLock(false); }
      if (url.href !== location.href) history.pushState(null, '', url.href);
      openBriefIntent(url);
      var section = brief.closest('section');
      if (lenis && !less()) lenis.scrollTo(section, { duration: .95, onComplete: function () {
        if (url.href !== location.href) return;
        // A filter animation above the form can change the height of the pinned process section.
        if (ST) ST.refresh();
        var inset = parseFloat(getComputedStyle(doc.documentElement).scrollPaddingTop) || 0;
        if (Math.abs(section.getBoundingClientRect().top - inset) > 2) {
          lenis.resize();
          lenis.scrollTo(section, { immediate: true });
        }
      } });
      else section.scrollIntoView({ behavior: less() ? 'instant' : 'smooth' });
      if (!e.detail) contactTitle.focus({ preventScroll: true });
    });
    $('[data-drop-example]', reference).addEventListener('click', function () {
      clearExample();
      example.dispatchEvent(new Event('input', { bubbles: true }));
      siteFormat.focus({ preventScroll: true });
    });
  }

  /* ---------- подвал: надпись «прогревается» под курсором ---------- */
  var mark = $('[data-footmark]');
  if (mark) {
    var span = $('span', mark);
    mark.addEventListener('pointermove', function (e) {
      var r = span.getBoundingClientRect();
      mark.style.setProperty('--fx', (e.clientX - r.left) + 'px'); mark.style.setProperty('--fy', (e.clientY - r.top) + 'px');
    }, { passive: true });
    if (has.gsap && !less()) gsap.fromTo(mark, { '--fx': '8%' }, { '--fx': '92%', ease: 'none', scrollTrigger: { trigger: mark, start: 'top bottom', end: 'bottom bottom', scrub: 0.8 } });
  }

  /* ---------- меню для телефона ---------- */
  var menu = $('[data-menu]');
  var menuButton = $('[data-menu-open]');
  if (menu && menuButton) {
    menuButton.addEventListener('click', function () {
      menu.showModal();
      menuButton.setAttribute('aria-expanded', 'true');
      scrollLock(true);
    });
    $('[data-menu-close]', menu).addEventListener('click', function () { menu.close(); });
    menu.addEventListener('close', function () {
      menuButton.setAttribute('aria-expanded', 'false');
      scrollLock(!!$('dialog[open]'));
    });
    $$('[data-menu-link]', menu).forEach(function (a) {
      a.addEventListener('click', function () {
        menu.close();
        // Lenis перехватывает якорь до асинхронного события close.
        if (a.hash && a.pathname === location.pathname) scrollLock(!!$('dialog[open]'));
      });
    });
    window.matchMedia('(max-width: 56em)').addEventListener('change', function (event) {
      if (!event.matches && menu.open) menu.close();
    });
  }

  /* ---------- второй «горизонт» — в разделе контактов ---------- */
  var ember2 = null;
  (function () {
    var cv = $('[data-ember2]'); if (!cv || !window.BPEmber) return;
    ember2 = new window.BPEmber.Ember(cv, { scale: 0.4, fps: 30, maxPixels: 300000, mode: 4 });
    if (!ember2.init()) { ember2 = null; return; }
    cv.classList.add('is-live'); ember2.visible = false;
    if (!less()) ember2.start();
    window.addEventListener('resize', function () { ember2.resize(); }, { passive: true });
    var sec = cv.parentNode;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { ember2.visible = es[0].isIntersecting; if (ember2.visible) ember2.resize(); }).observe(sec);
    sec.addEventListener('pointermove', function (e) { if (!less()) ember2.point(e.clientX, e.clientY); }, { passive: true });
  })();

  /* ---------- переход к следующему видимому блоку ---------- */
  var nextBtn = $('[data-next]');
  if (nextBtn) {
    var stops = $$('main section[data-title], main [data-stop][data-title]'), nLabel = $('[data-next-label]', nextBtn);
    var target = null, previousTarget, inset;
    var reelControls = $('[data-hero-reel] .hr-navigation'), reelInset = 0;
    // При появлении блок временно сдвигается через transform. Прокручиваем к его месту в разметке.
    function stopPosition(el) {
      var position = el.offsetTop;
      for (var parent = el.offsetParent; parent; parent = parent.offsetParent) position += parent.offsetTop + parent.clientTop;
      return position;
    }
    var goTo = function (el, fromKeyboard) {
      var y = el ? Math.max(0, stopPosition(el) - inset) : 0;
      if (fromKeyboard) {
        var section = el || $('#main');
        var focusTarget = section.matches('h1, h2, h3') ? section : $$('h1, h2, h3, a[href], button:not([disabled]), video[controls]', section)
          .find(function (node) { return node.getClientRects().length; }) || section;
        if (focusTarget === section && !section.matches('h1, h2, h3') && section.dataset.title) {
          section.setAttribute('role', 'group');
          section.setAttribute('aria-label', section.dataset.title);
        }
        if (!focusTarget.matches('a[href], button, video[controls]')) focusTarget.tabIndex = -1;
        focusTarget.focus({ preventScroll: true });
      }
      if (lenis && !less()) lenis.scrollTo(y, { duration: 1.05 });
      else window.scrollTo({ top: y, behavior: less() ? 'auto' : 'smooth' });
    };
    var paintNext = function () {
      var y = window.scrollY, max = doc.documentElement.scrollHeight - window.innerHeight;
      target = null;
      var current = null;
      for (var i = 0; i < stops.length; i++) {
        if (!stops[i].getClientRects().length) continue;
        if (i > 0 && stopPosition(stops[i]) > y + inset + 2) { target = stops[i]; break; }
        current = stops[i];
      }
      var end = !target || y >= max - 2;
      if (end) target = null;
      if (target !== previousTarget || (target && nLabel.textContent !== target.dataset.title)) {
        previousTarget = target;
        nLabel.textContent = end ? 'Наверх' : target.dataset.title;
        nextBtn.setAttribute('aria-label', end ? 'В начало страницы' : 'К разделу «' + target.dataset.title + '»');
        nextBtn.classList.toggle('is-up', end);
      }
      nextBtn.hidden = max < 40 || (end && y < 40);
      if (reelControls && current && current.contains(reelControls)) {
        var row = reelControls.getBoundingClientRect(), button = nextBtn.getBoundingClientRect();
        var beside = button.width && row.bottom + 8 > button.top && row.top < button.bottom + 8;
        var reserve = beside && root.clientWidth >= 430 ? Math.max(0, Math.ceil(row.right + reelInset - button.left + 8)) : 0;
        if (reserve !== reelInset) {
          reelInset = reserve;
          reelControls.style.marginInlineEnd = reserve ? reserve + 'px' : '';
          reelControls.classList.toggle('is-beside-next', reserve > 0);
        }
      }
    };
    function updateInset() {
      inset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      paintNext();
    }
    nextBtn.addEventListener('click', function (e) { paintNext(); goTo(target, e.detail === 0); });
    window.addEventListener('resize', updateInset, { passive: true });
    window.addEventListener('pageshow', updateInset);
    if (window.ResizeObserver) new ResizeObserver(paintNext).observe($('#main'));
    updateInset();
    // На телефоне оставляем фильтры, ссылки и поля доступными под плавающей стрелкой.
    if (window.IntersectionObserver) {
      var nextControls = $$(':is(main, footer) :is(a[href], button, label, select, textarea, input, summary, video[controls]):not([data-zoom-src], .archive-card), .archive-card__caption, .review-story');
      var nextObserver, nextMargin;
      function watchNextArea() {
        var box = nextBtn.getBoundingClientRect();
        var mobile = window.matchMedia('(max-width: 40em), (pointer: coarse)').matches;
        var margin = mobile && box.width ? [-box.top, box.right - root.clientWidth, box.bottom - root.clientHeight, -box.left]
          .map(function (v) { return Math.ceil(v) + 'px'; }).join(' ') : '';
        if (margin === nextMargin) return;
        nextMargin = margin;
        if (nextObserver) nextObserver.disconnect();
        nextObserver = null;
        nextBtn.removeAttribute('data-over-control');
        if (!margin) return;
        var overlapping = new Set();
        nextObserver = new IntersectionObserver(function (entries, observer) {
          if (observer !== nextObserver) return;
          entries.forEach(function (entry) {
            if (entry.isIntersecting) overlapping.add(entry.target);
            else overlapping.delete(entry.target);
          });
          nextBtn.toggleAttribute('data-over-control', !!overlapping.size);
        }, { rootMargin: margin });
        nextControls.forEach(function (control) { nextObserver.observe(control); });
      }
      window.addEventListener('resize', watchNextArea, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(watchNextArea).observe(nextBtn);
      watchNextArea();
    }
    // стрелки ↓ и ↑ с зажатым Alt тоже листают блоки
    doc.addEventListener('keydown', function (e) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented || doc.querySelector('dialog[open], [data-direction-menu][open]')) return;
      if (e.target.isContentEditable || (e.target.closest && e.target.closest('input, select, textarea'))) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); paintNext(); goTo(target, true); }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        var prev = null;
        stops.forEach(function (st, i) {
          if (i > 0 && st.getClientRects().length && stopPosition(st) < window.scrollY + inset - 2) prev = st;
        });
        goTo(prev, true);
      }
    });
  }

  /* ---------- точечная сетка, которая проявляется вокруг курсора ---------- */
  var dots = $('[data-dots]');
  if (dots && fine) {
    var dx = window.innerWidth / 2, dy = window.innerHeight / 2, tx = dx, ty = dy, dotsRaf = 0;
    var dotsStep = function () {
      dx += (tx - dx) * 0.14; dy += (ty - dy) * 0.14;
      dots.style.setProperty('--cx', dx.toFixed(1) + 'px'); dots.style.setProperty('--cy', dy.toFixed(1) + 'px');
      dotsRaf = (Math.abs(tx - dx) + Math.abs(ty - dy) > 0.5) ? requestAnimationFrame(dotsStep) : 0;
    };
    window.addEventListener('pointermove', function (e) {
      if (less()) return; tx = e.clientX; ty = e.clientY;
      // над первым экраном с фоном «Сетка» вторая сетка не нужна
      var overHero = hero && e.clientY < hero.getBoundingClientRect().bottom && (root.dataset.bg || 'horizon') === 'grid';
      dots.classList.toggle('is-on', !overHero);
      if (!dotsRaf) dotsRaf = requestAnimationFrame(dotsStep);
    }, { passive: true });
  }

  /* ---------- выбор фона первого экрана ---------- */
  $$('[data-bg-set]').forEach(function (b) {
    b.setAttribute('aria-pressed', String((root.dataset.bg || 'horizon') === b.dataset.bgSet));
    b.addEventListener('click', function () {
      root.dataset.bg = b.dataset.bgSet; store('bp-bg', b.dataset.bgSet);
      $$('[data-bg-set]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (ember) ember.setMode(BG[b.dataset.bgSet] || 4);
    });
  });

  /* ---------- прицел с координатами ---------- */
  var xh = $('[data-xhair]');
  if (xh && fine) {
    var xhH = $('.xhair__h', xh), xhV = $('.xhair__v', xh), xhT = $('[data-xhair-xy]', xh), xr = 0, xX = 0, xY = 0;
    var pad4 = function (n) { n = String(Math.max(0, Math.round(n))); return ('0000' + n).slice(-4); };
    var xStep = function () {
      xr = 0; xhH.style.transform = 'translateY(' + xY + 'px)'; xhV.style.transform = 'translateX(' + xX + 'px)';
      var right = xX > window.innerWidth - 150, low = xY > window.innerHeight - 40;
      xhT.style.transform = 'translate(' + (xX + (right ? -128 : 12)) + 'px,' + (xY + (low ? -22 : 10)) + 'px)';
      xhT.textContent = 'x ' + pad4(xX) + '  y ' + pad4(xY + window.scrollY);
    };
    window.addEventListener('pointermove', function (e) {
      if (less() || e.pointerType === 'touch') return; xX = e.clientX; xY = e.clientY; xh.classList.add('is-on');
      var t = e.target; xh.classList.toggle('is-quiet', !!(t && t.closest && t.closest('a,button,input,textarea,select,label,iframe,dialog,.quick,.brief,.cab')));
      if (!xr) xr = requestAnimationFrame(xStep);
    }, { passive: true });
    window.addEventListener('scroll', function () { if (!xr && xh.classList.contains('is-on')) xr = requestAnimationFrame(xStep); }, { passive: true });
    doc.addEventListener('pointerleave', function () { xh.classList.remove('is-on'); });
  }

  /* ---------- игровой автомат ---------- */
  var cab = $('[data-arcade]');
  if (cab) {
    var cScr = $('[data-arcade-screen]', cab), cPoster = $('[data-arcade-poster]', cab), cStop = $('[data-arcade-stop]', cab), cCur = null;
    var games = data.projects.filter(function (p) { return !!p.play; }); cCur = games[0];
    var stopGame = function () { var f = $('iframe', cScr); if (f) f.remove(); cScr.classList.remove('is-live'); cStop.hidden = true; };
    var startGame = function () {
      if (!cCur || $('iframe', cScr)) return;
      var f = doc.createElement('iframe'); f.title = 'Игра «' + cCur.title + '»'; f.allow = 'fullscreen; gamepad; autoplay'; f.setAttribute('allowfullscreen', '');
      f.addEventListener('load', function () { try { f.contentWindow.focus(); } catch (e) {} });
      f.src = cCur.play.src; cScr.appendChild(f); cScr.classList.add('is-live'); cStop.hidden = false;
    };
    var pickGame = function (slug) {
      var p = bySlug[slug]; if (!p || !p.play) return; stopGame(); cCur = p;
      $$('[data-arcade-pick]', cab).forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.arcadePick === slug)); });
      cPoster.src = p.cover; cPoster.alt = p.title;
      $('[data-arcade-title]', cab).textContent = p.title; $('[data-arcade-lead]', cab).textContent = p.lead; $('[data-arcade-hint]', cab).textContent = p.play.hint || '';
      $('[data-arcade-facts]', cab).innerHTML = (p.facts || []).map(function (f) { return '<li>' + window.BPRender.esc(f) + '</li>'; }).join('');
      $('[data-arcade-case]', cab).dataset.case = slug;
      if (has.gsap && !less()) gsap.from([cPoster, $('.cab__side', cab)], { opacity: 0, y: 16, duration: 0.5, stagger: 0.08 });
    };
    $('[data-arcade-start]', cab).addEventListener('click', startGame);
    cStop.addEventListener('click', stopGame);
    $$('[data-arcade-pick]', cab).forEach(function (t) { t.addEventListener('click', function () { pickGame(t.dataset.arcadePick); }); });
    $('[data-arcade-full]', cab).addEventListener('click', function () { try { var r = cScr.requestFullscreen && cScr.requestFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) {} });
    // игра не должна работать, когда её не видно
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (!es[0].isIntersecting && !doc.fullscreenElement) stopGame(); }, { rootMargin: '300px' }).observe(cab);
  }

  /* ---------- контакты: бумажный самолётик улетает по маршруту ---------- */
  var plane = $('[data-plane]');
  function flyPlane() {
    if (!plane || less() || !plane.getClientRects().length) return;
    plane.classList.remove('is-fly'); void plane.getBoundingClientRect(); plane.classList.add('is-fly');
  }
  if (plane) doc.addEventListener('click', function (e) {
    if (!e.defaultPrevented && e.target.closest('#contact [data-copy], #contact [data-send]')) flyPlane();
  });

  /* ---------- вариант оформления: «Закат» или «Чертёж» ---------- */
  function applyLook(look) {
    if (look === 'plan') { root.dataset.theme = 'plan'; root.dataset.bg = 'plan'; if (ember) ember.stop(); }
    else { root.dataset.theme = 'sunset'; root.dataset.bg = 'horizon'; if (ember && !less()) { ember.setMode(4); ember.start(); } }
    store('bp-look', look);
    $$('[data-look-set]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.lookSet === look)); });
    if (ember) ember.colors(); sparkColors(); if (stage) stage.setColors();
    var mc = $('meta[name="theme-color"]'); if (mc) mc.content = getComputedStyle(root).getPropertyValue('--bg0').trim();
  }
  $$('[data-look-set]').forEach(function (b) {
    b.setAttribute('aria-pressed', String((root.dataset.theme === 'plan' ? 'plan' : 'sunset') === b.dataset.lookSet));
    b.addEventListener('click', function () { applyLook(b.dataset.lookSet); });
  });
  // чертёж слегка смещается за курсором — два слоя с разной глубиной
  var planEl = $('[data-plan]');
  if (planEl && fine) {
    var pls = $$('[data-plan-layer]', planEl);
    hero.addEventListener('pointermove', function (e) {
      if (less() || root.dataset.bg !== 'plan') return;
      var r = hero.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      pls.forEach(function (l) { var k = l.dataset.planLayer === '1' ? 22 : 10; l.style.transform = 'translate(' + (-nx * k).toFixed(1) + 'px,' + (-ny * k).toFixed(1) + 'px)'; });
    }, { passive: true });
  }

  /* ---------- палитра и режим анимации ---------- */
  $$('[data-theme-set]').forEach(function (b) {
    b.setAttribute('aria-pressed', String((root.dataset.theme || 'sunset') === b.dataset.themeSet));
    b.addEventListener('click', function () {
      root.dataset.theme = b.dataset.themeSet; store('bp-theme', b.dataset.themeSet);
      $$('[data-theme-set]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(root).getPropertyValue('--bg0').trim();
      if (ember) ember.colors(); sparkColors(); if (stage) stage.setColors();
    });
  });
  var motionButtons = $$('[data-motion-toggle]');
  function paintMotion() {
    motionButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(less()));
      button.title = less() ? 'Включить полную анимацию' : 'Уменьшить анимацию на сайте';
    });
  }
  function toggleMotion() {
    if (less()) { delete root.dataset.motion; store('bp-motion', 'full'); lenisOn(); if (ember) ember.start(); if (ember2) ember2.start(); if (stage) { stage.start(); stage.show(currentType); } initReveals(); heroLive(); if (has.gsap) ST.refresh(); }
    else { root.dataset.motion = 'less'; store('bp-motion', 'less'); clearInterval(cycle); lenisOff(); if (ember) ember.stop(); if (ember2) ember2.stop(); if (stage) stage.stop(); showAll(); }
    paintMotion();
  }
  motionButtons.forEach(function (button) { button.addEventListener('click', toggleMotion); });
  paintMotion();

  /* ---------- запуск ---------- */
  // карточки услуг: подсветка за курсором и переход к нужным работам
  $$('[data-spot].svc').forEach(function (m) {
    m.addEventListener('pointermove', function (e) { var r = m.getBoundingClientRect(); m.style.setProperty('--mx', (e.clientX - r.left) + 'px'); m.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true });
  });
  $$('[data-service-go]').forEach(function (a) { a.addEventListener('click', function () { applyFilter(a.dataset.serviceGo, true); }); });

  lenisOn(); initEmber(); initStage(); opening(intro); initReveals(); onScroll();
  if (less()) showAll();
  window.addEventListener('load', function () { movePill(); if (has.gsap) ST.refresh(); });

  /* ---------- портфолио: увеличение экранов и картинка рядом с курсором в ведомости ---------- */
  var zoom = $('[data-zoom]');
  if (zoom) {
    var zoomStage = $('[data-zoom-stage]', zoom), zoomImage = $('[data-zoom-img]', zoom);
    var zoomCaption = $('[data-zoom-caption]', zoom), zoomCount = $('[data-zoom-count]', zoom);
    var zoomNav = $('[data-zoom-nav]', zoom), zoomStatus = $('[data-zoom-status]', zoom);
    var reviewScale = $('[data-review-scale]', zoom);
    var zoomItems = [], zoomIndex = 0, zoomOrigin, zoomTimer, swipeStart;
    function syncReviewScale() {
      var native = zoom.classList.contains('zoom--native');
      reviewScale.hidden = !zoom.classList.contains('zoom--review') || zoomImage.hidden ||
        (!native && zoomImage.naturalWidth <= zoomImage.getBoundingClientRect().width + 1);
      reviewScale.textContent = native ? 'По ширине' : 'Увеличить';
    }
    reviewScale.addEventListener('click', function () {
      zoom.classList.toggle('zoom--native');
      syncReviewScale();
      zoomStage.focus({ preventScroll: true });
    });
    window.addEventListener('resize', function () { if (zoom.open) syncReviewScale(); }, { passive: true });
    function showZoomImage(index) {
      zoomIndex = (index + zoomItems.length) % zoomItems.length;
      var item = zoomItems[zoomIndex], caption = item.dataset.zoomCaption || item.dataset.zoomAlt || 'Экран проекта';
      zoom.classList.remove('zoom--native');
      zoomStage.scrollTop = 0;
      zoomStage.scrollLeft = 0;
      reviewScale.hidden = true;
      zoomCaption.textContent = caption;
      zoomCount.textContent = (zoomIndex + 1) + ' / ' + zoomItems.length;
      clearTimeout(zoomTimer);
      zoomStatus.textContent = '';
      // Каждый кадр получает свой элемент: запоздавший ответ не меняет текущий экран.
      var image = new Image();
      image.alt = item.dataset.zoomAlt || caption;
      image.hidden = true;
      image.dataset.zoomImg = '';
      zoomImage.replaceWith(image);
      zoomImage = image;
      zoomTimer = setTimeout(function () { zoomStatus.textContent = 'Загружаем изображение…'; }, 240);
      function settled(loaded) {
        if (zoomImage !== image || !zoom.open) return;
        clearTimeout(zoomTimer);
        image.hidden = !loaded;
        zoomStatus.textContent = loaded ? '' : 'Не удалось загрузить изображение.';
        syncReviewScale();
      }
      image.onload = function () { settled(true); };
      image.onerror = function () { settled(false); };
      image.src = item.dataset.zoomSrc;
    }
    doc.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-zoom-src]');
      if (trigger && !zoom.open) {
        if (trigger.tagName === 'A') {
          if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
        }
        var gallery = trigger.closest('.pj__gallery, [data-review-gallery]');
        var review = trigger.hasAttribute('data-review-shot');
        zoom.classList.toggle('zoom--review', review);
        zoom.setAttribute('aria-label', review ? 'Скриншоты отзывов' : 'Просмотр изображений проекта');
        if (review) {
          zoomStage.tabIndex = 0;
          zoomStage.setAttribute('role', 'region');
          zoomStage.setAttribute('aria-label', 'Изображение отзыва');
        } else {
          zoomStage.removeAttribute('tabindex'); zoomStage.removeAttribute('role'); zoomStage.removeAttribute('aria-label');
        }
        zoomOrigin = trigger;
        zoomItems = gallery ? $$('[data-zoom-src]', gallery) : [trigger];
        zoomNav.hidden = zoomItems.length < 2;
        zoom.showModal();
        scrollLock(true);
        showZoomImage(zoomItems.indexOf(trigger));
        return;
      }
      if (!zoom.open) return;
      var step = e.target.closest('[data-zoom-step]');
      if (step) showZoomImage(zoomIndex + Number(step.dataset.zoomStep));
      else if (e.target === zoom || e.target.closest('[data-zoom-close]') ||
               (!zoom.classList.contains('zoom--review') && (e.target === zoomStage || (zoomItems.length === 1 && e.target === zoomImage)))) zoom.close();
    });
    zoom.addEventListener('keydown', function (e) {
      if (zoomItems.length < 2 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (zoom.classList.contains('zoom--native') && e.target === zoomStage) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      showZoomImage(zoomIndex + (e.key === 'ArrowRight' ? 1 : -1));
    });
    zoomStage.addEventListener('touchstart', function (e) {
      swipeStart = !zoom.classList.contains('zoom--native') && zoomItems.length > 1 && e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    zoomStage.addEventListener('touchcancel', function () { swipeStart = null; });
    zoomStage.addEventListener('touchend', function (e) {
      if (!swipeStart) return;
      var dx = e.changedTouches[0].clientX - swipeStart.clientX;
      var dy = e.changedTouches[0].clientY - swipeStart.clientY;
      swipeStart = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      e.preventDefault(); // Не превращать завершившийся свайп в нажатие на фон.
      showZoomImage(zoomIndex + (dx < 0 ? 1 : -1));
    }, { passive: false });
    zoom.addEventListener('close', function () {
      if (zoom.open) return;
      clearTimeout(zoomTimer);
      swipeStart = null;
      zoomItems = [];
      scrollLock(!!$('dialog[open]'));
      if (!zoomOrigin || !zoomOrigin.isConnected) return;
      var preview = zoomOrigin.closest('.pj-preview');
      if (preview && !zoomOrigin.getClientRects().length) {
        // A resize can leave only the other device's screenshot visible.
        var visible = $$('[data-zoom-src]', preview).find(function (link) { return link.getClientRects().length; });
        if (visible) visible.focus();
      } else zoomOrigin.focus({ preventScroll: true });
    });
  }
  var reg = $('[data-reg]');
  if (reg && fine) {
    var peek = $('[data-reg-peek]', reg);
    doc.body.appendChild(peek); // вне блока с анимацией появления, иначе «прилипание» к окну не работает
    reg.addEventListener('pointermove', function (e) {
      var row = e.target.closest('.reg__row');
      if (!row || !row.dataset.peek || less()) { peek.classList.remove('is-on'); return; }
      if (peek.dataset.src !== row.dataset.peek) { peek.dataset.src = row.dataset.peek; peek.src = row.dataset.peek; }
      var x = Math.min(window.innerWidth - peek.offsetWidth - 16, e.clientX + 28), y = Math.min(window.innerHeight - peek.offsetHeight - 16, e.clientY + 20);
      peek.style.transform = 'translate(' + x + 'px,' + y + 'px)'; peek.classList.add('is-on');
    });
    reg.addEventListener('pointerleave', function () { peek.classList.remove('is-on'); });
  }

  /* ---------- заявка: что нужно внутри, срок, ориентир по цене ---------- */
  if (brief) {
    var bData = {}; try { bData = JSON.parse(brief.dataset.briefData || '{}'); } catch (e) {}
    var needsBox = $('[data-brief-needs]', brief), est = $('[data-brief-est]', brief), whatSel = $('[data-brief-what]', brief);
    if (needsBox && whatSel) {
      var selectedNeeds = new Map();
      var pickedNeeds = $('[data-brief-picked]', brief);
      var siteNeeds = (bData.needs || {}).site || [];
      var syncNeeds = function () {
        var type = whatSel.options[whatSel.selectedIndex].dataset.type;
        var chosen = selectedNeeds.get(type);
        var names = [];
        $$('.chipbtn', needsBox).forEach(function (button) {
          var pressed = !!chosen && chosen.has(button.textContent);
          button.setAttribute('aria-pressed', String(pressed));
          if (pressed) names.push(button.textContent);
        });
        if (pickedNeeds) {
          pickedNeeds.hidden = !names.length;
          pickedNeeds.textContent = names.length ? 'В заявке — ' + names.join(', ') : '';
        }
      };
      var notifyPlanner = function () {
        var picked = selectedNeeds.get('site');
        var names = siteNeeds.filter(function (name) { return picked && picked.has(name); });
        doc.dispatchEvent(new CustomEvent('bp:needs', { detail: names }));
      };
      // Выбор конструктора меняет только набор функций сайта в текущей вкладке.
      doc.addEventListener('bp:plan', function (event) {
        if (!Array.isArray(event.detail) || !event.detail.every(function (name) { return siteNeeds.includes(name); })) return;
        var next = new Set(event.detail), current = selectedNeeds.get('site') || new Set();
        if (siteNeeds.every(function (name) { return current.has(name) === next.has(name); })) return;
        selectedNeeds.set('site', next);
        if (whatSel.options[whatSel.selectedIndex].dataset.type !== 'site') return;
        syncNeeds();
        brief.dispatchEvent(new Event('change'));
      });
      var drawNeeds = function () {
        var o = whatSel.options[whatSel.selectedIndex], type = o ? o.dataset.type : 'site', list = (bData.needs || {})[type] || [];
        needsBox.textContent = '';
        list.forEach(function (name) {
          var button = doc.createElement('button');
          button.type = 'button'; button.className = 'chipbtn'; button.textContent = name;
          needsBox.appendChild(button);
        });
        syncNeeds();
        needsBox.closest('fieldset').hidden = !list.length;
        var from = (bData.from || {})[type];
        if (est) { est.hidden = !from; est.textContent = from ? 'Ориентир по цене — ' + from + '. Точную стоимость назовём после разговора.' : ''; }
        $('[data-brief-options]', brief).hidden = !list.length && !from && !$('[data-brief-term], [data-brief-options] [data-brief-contact]', brief);
      };
      needsBox.addEventListener('click', function (e) {
        var b = e.target.closest('.chipbtn'); if (!b) return;
        var type = whatSel.options[whatSel.selectedIndex].dataset.type;
        if (!selectedNeeds.has(type)) selectedNeeds.set(type, new Set());
        var selected = selectedNeeds.get(type), name = b.textContent;
        if (selected.has(name)) selected.delete(name); else selected.add(name);
        syncNeeds();
        brief.dispatchEvent(new Event('change'));
        if (type === 'site') notifyPlanner();
      });
      whatSel.addEventListener('change', drawNeeds); drawNeeds();
      if (doc.readyState === 'complete') notifyPlanner();
      else doc.addEventListener('DOMContentLoaded', notifyPlanner, { once: true });
    }
  }

  /* ---------- видео в карточках: играет при наведении, на телефоне — когда карточка на экране ---------- */
  $$('[data-video]').forEach(function (v) {
    var card = v.closest('.work__media') || v.parentNode;
    var on = function () { if (less()) return; v.classList.add('is-on'); var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    var off = function () { v.classList.remove('is-on'); v.pause(); };
    if (fine) { card.addEventListener('pointerenter', on); card.addEventListener('pointerleave', off); }
    else if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.intersectionRatio > 0.6) on(); else off(); }); }, { threshold: [0, 0.6] }).observe(card);
  });

  /* ---------- «сейчас в работе»: шкалы заполняются, когда блок на экране ---------- */
  var nows = $$('[data-now]');
  if ('IntersectionObserver' in window) {
    var nio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-seen'); nio.unobserve(e.target); } }); }, { threshold: 0.4 });
    nows.forEach(function (n) { nio.observe(n); });
  } else nows.forEach(function (n) { n.classList.add('is-seen'); });

  /* ---------- вопросы: открыт один ответ ---------- */
  $$('.faq__item').forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open) $$('.faq__item').forEach(function (o) { if (o !== d) o.open = false; }); });
  });

  /* ---------- заставка при первом заходе ---------- */
  function opening(done) {
    var box = $('[data-opening]'), root = doc.documentElement, pv = window.__bpOpening, force = location.hash === '#opening' || pv === 'force';
    $$('[data-opening-replay]').forEach(function (a) {
      a.addEventListener('click', function (e) { if (!box || !has.gsap || less()) return; e.preventDefault(); window.scrollTo(0, 0); playOpening(box, function () {}); });
    });
    if (!box || !has.gsap || less() || pv === 'skip' || !force) { root.classList.remove('op-first'); return done(); }
    playOpening(box, done);
  }
  function playOpening(box, done) {
    var root = doc.documentElement, world = $('[data-op-world]', box), stepN = $('[data-op-n]', box), stepT = $('[data-op-t]', box);
    var type = $('[data-op-type]', box), runner = $('[data-op-runner]', box), card = $('[data-op-title]', box), veil = $('[data-op-veil]', box);
    var text = type.dataset.text || '', fin = false, typed = { n: 0 };
    var S = function (n, sel) { return $$(sel.split(',').map(function (x) { return '[data-op-s="' + n + '"] ' + x.trim(); }).join(','), box); };
    var setStep = function (n, t) { return function () { stepN.textContent = n; stepT.textContent = t; gsap.fromTo([stepN, stepT], { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.07 }); }; };
    box.hidden = false; box.classList.add('is-live'); scrollLock(true); doc.body.style.overflow = 'hidden';
    gsap.set(box, { clipPath: 'inset(0 0 0% 0)' });
    gsap.set(world, { xPercent: 0, yPercent: 0, scale: 1, transformOrigin: '0 0' });
    gsap.set($$('.op__win, .op__phone, .op__notes li, .op__chips span, .op__badge, .op__play, .op__label', box), { opacity: 0, y: 28 });
    gsap.set($$('.op__wire i', box), { scaleX: 0, transformOrigin: '0 50%' });
    gsap.set($$('.op__shot', box), { clipPath: 'inset(0 100% 0 0)' });
    gsap.set(card, { opacity: 0, scale: 0.9 }); gsap.set(veil, { opacity: 0 }); gsap.set($('[data-op-step]', box), { opacity: 1 }); gsap.set(runner, { left: '0%' });
    type.textContent = '';
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: finish });
    function finish() {
      if (fin) return; fin = true; tl.kill(); doc.removeEventListener('keydown', onKey);
      try { localStorage.setItem('bp-opening', 'seen'); } catch (e) {}
      if (location.hash === '#opening') try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      gsap.to(box, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'power4.inOut', onComplete: function () {
        box.hidden = true; box.classList.remove('is-live'); root.classList.remove('op-first'); doc.body.style.overflow = ''; scrollLock(false);
      } });
      setTimeout(done, 300);
    }
    function onKey(e) { if (e.key === 'Escape') finish(); }
    doc.addEventListener('keydown', onKey);
    $('[data-op-skip]', box).onclick = finish;
    var show = { opacity: 1, y: 0, duration: 0.6, stagger: 0.09 }, wipe = { clipPath: 'inset(0 0% 0 0)', duration: 0.9, ease: 'power2.inOut' };
    tl.call(setStep('01', 'идея'), null, 0)
      .to(S(1, '.op__label, .op__win'), show, 0.15)
      .to(typed, { n: text.length, duration: 1.7, ease: 'none', onUpdate: function () { type.textContent = text.slice(0, Math.round(typed.n)); } }, 0.6)
      .to(S(1, '.op__chips span'), { opacity: 1, y: 0, duration: 0.4, stagger: 0.12 }, 2.1)
      .to(world, { xPercent: -50, duration: 1, ease: 'power3.inOut' }, 3.0)
      .call(setStep('02', 'сайт'), null, 3.45)
      .to(S(2, '.op__label, .op__win'), show, 3.5)
      .to(S(2, '.op__wire i'), { scaleX: 1, duration: 0.45, stagger: 0.07 }, 3.8)
      .to(S(2, '.op__shot'), wipe, 4.7)
      .to(S(2, '.op__notes li'), { opacity: 1, y: 0, duration: 0.4, stagger: 0.22 }, 4.8)
      .to(S(2, '.op__badge'), { opacity: 1, y: 0, duration: 0.45, ease: 'back.out(2.2)' }, 5.5)
      .to(world, { yPercent: -50, duration: 1, ease: 'power3.inOut' }, 6.3)
      .call(setStep('03', 'приложение'), null, 6.75)
      .to(S(3, '.op__label, .op__phone'), show, 6.8)
      .to(S(3, '.op__shot'), wipe, 7.2)
      .to(S(3, '.op__notes li'), { opacity: 1, y: 0, duration: 0.4, stagger: 0.22 }, 7.5)
      .to(world, { xPercent: 0, duration: 1, ease: 'power3.inOut' }, 8.7)
      .call(setStep('04', 'игра'), null, 9.15)
      .to(S(4, '.op__label, .op__win'), show, 9.2)
      .to(S(4, '.op__shot'), wipe, 9.5)
      .to(S(4, '.op__badge'), { opacity: 1, y: 0, duration: 0.45, ease: 'back.out(2.2)' }, 10.1)
      .to(S(4, '.op__play'), { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(2.4)' }, 10.2)
      .to(S(4, '.op__notes li'), { opacity: 1, y: 0, duration: 0.4, stagger: 0.2 }, 10.2)
      .to(world, { yPercent: 0, scale: 0.5, duration: 1.25, ease: 'power3.inOut' }, 11.4)
      .to($('[data-op-step]', box), { opacity: 0, duration: 0.3 }, 11.4)
      .to(veil, { opacity: 0.42, duration: 0.8 }, 12.0)
      .to(card, { opacity: 1, scale: 1, duration: 0.7, ease: 'back.out(1.6)' }, 12.1)
      .to({}, { duration: 1.7 }, 12.8);
    tl.to(runner, { left: '100%', duration: tl.duration() - 1.5, ease: 'none' }, 0);
  }
})();
