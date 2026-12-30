(() => {
  'use strict';
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const I18N = window.I18N || {};
  const LANGS = ['nn', 'en', 'de'];
  const CODES = { nn: 'NO', en: 'EN', de: 'DE' };
  const t = (key) => (I18N[root.dataset.lang] || {})[key] || I18N.nn[key];

  root.classList.add('js');

  // === Mobile menu ===
  const menuBtn = document.getElementById('menu-btn');
  const nav = document.getElementById('nav');

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', t(open ? 'menu.close' : 'menu.open'));
  }

  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = !nav.classList.contains('open');
      setMenu(open);
      if (open) nav.querySelector('a')?.focus();
    });
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  }

  // === Copyright year: follows the calendar, in every language ===
  const year = String(Math.max(2026, new Date().getFullYear()));
  document.querySelectorAll('[data-i18n="footer.copy"]').forEach(el => { el.textContent = el.textContent.replace('2026', year); });
  Object.values(I18N).forEach(d => { if (d['footer.copy']) d['footer.copy'] = d['footer.copy'].replace('2026', year); });

  // === Language ===
  // The Norwegian text is the page markup itself. Remember it so we can switch back.
  const pairs = (el) => el.dataset.i18nAttr.split(',').map(p => p.split(':').map(s => s.trim()));
  const original = new Map();
  document.querySelectorAll('[data-i18n]').forEach(el => original.set(el, { html: el.innerHTML }));
  document.querySelectorAll('[data-i18n-attr]').forEach(el => {
    const o = original.get(el) || {};
    o.attrs = Object.fromEntries(pairs(el).map(([a]) => [a, el.getAttribute(a)]));
    original.set(el, o);
  });

  const langBtn = document.getElementById('lang-btn');
  const langMenu = document.getElementById('lang-menu');

  function setLang(lang) {
    const dict = lang === 'nn' ? {} : I18N[lang] || {};
    original.forEach((o, el) => {
      if (o.html !== undefined) el.innerHTML = dict[el.dataset.i18n] ?? o.html;
      if (o.attrs) pairs(el).forEach(([a, k]) => el.setAttribute(a, dict[k] ?? o.attrs[a]));
    });
    root.lang = lang;
    root.dataset.lang = lang;
    if (langBtn) {
      langBtn.querySelector('.flag').className = `flag flag-${lang}`;
      langBtn.querySelector('.lang-code').textContent = CODES[lang];
      langMenu.querySelectorAll('[data-set-lang]').forEach(a => a.setAttribute('aria-current', String(a.dataset.setLang === lang)));
    }
    if (menuBtn) menuBtn.setAttribute('aria-label', t(nav.classList.contains('open') ? 'menu.close' : 'menu.open'));
    root.classList.remove('i18n-wait');
  }

  function setLangMenu(open) {
    langMenu.hidden = !open;
    langBtn.setAttribute('aria-expanded', String(open));
  }

  if (langBtn && langMenu) {
    langBtn.addEventListener('click', () => {
      const open = langMenu.hidden;
      setLangMenu(open);
      if (open) langMenu.querySelector('[aria-current="true"]')?.focus();
    });
    langMenu.addEventListener('click', (e) => {
      const a = e.target.closest('[data-set-lang]');
      if (!a) return;
      e.preventDefault();
      store.set('lang', a.dataset.setLang);
      setLang(a.dataset.setLang);
      setLangMenu(false);
      langBtn.focus();
    });
  }

  // A ?lang= link is an explicit choice, so remember it like a menu click.
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(fromUrl)) store.set('lang', fromUrl);
  setLang(LANGS.includes(root.dataset.lang) ? root.dataset.lang : 'nn');

  // === Map: nothing is fetched from Google until the visitor asks for it ===
  const map = document.getElementById('map');
  const mapBtn = document.getElementById('map-btn');
  if (map && mapBtn) {
    mapBtn.hidden = false;
    mapBtn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = map.dataset.src;
      f.title = map.querySelector('h3').textContent;
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.allowFullscreen = true;
      map.append(f);
      f.focus();
    });
  }

  // === Header gets a solid background once the page is scrolled ===
  const head = document.querySelector('.site-header');
  const onScroll = () => head.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // === Contact form: shown only when a Turnstile key is set; nothing is loaded until it is used ===
  const form = document.getElementById('skjema');
  const demo = location.protocol === 'file:'; // opened from disk: show the form, send nothing
  if (form && (form.dataset.sitekey || demo)) {
    form.hidden = false;
    document.querySelectorAll('.hero .btn-primary').forEach(a => { a.href = '#kontakt'; });
    document.getElementById('mail-btn').hidden = true;
    const guard = document.getElementById('f-guard');
    const elm = (n) => form.elements[n];
    const status = document.getElementById('f-status');
    const send = form.querySelector('[type=submit]');
    let widget, ready;
    const loadCheck = () => ready ??= new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = () => { widget = turnstile.render('#f-check', { sitekey: form.dataset.sitekey, language: root.dataset.lang === 'nn' ? 'nb' : root.dataset.lang, size: 'flexible', action: 'kontakt', theme: 'light', callback: () => guard.classList.add('ready') }); guard.classList.add('loaded'); ok(); };
      s.onerror = () => { ready = null; no(); };
      document.head.append(s);
    });
    const token = async () => {
      await loadCheck();
      for (let i = 0; i < 60; i++) {
        const v = turnstile.getResponse(widget);
        if (v) return v;
        await new Promise(r => setTimeout(r, 500));
      }
      throw new Error('no token');
    };
    if (!demo) form.addEventListener('focusin', () => loadCheck().catch(() => {}), { once: true });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(['topic', 'name', 'contact', 'message', 'website'].map(n => [n, form.elements[n].value.trim()]));
      const contactOk = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(d.contact) || /^\+?[\d ()-]{8,20}$/.test(d.contact);
      const needText = d.topic === 'spm' && !d.message;
      form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      if (!d.name || !contactOk || needText) {
        status.textContent = t('form.invalid');
        const bad = elm(!d.name ? 'name' : !contactOk ? 'contact' : 'message');
        bad.setAttribute('aria-invalid', 'true');
        bad.focus();
        return;
      }
      send.disabled = true;
      form.classList.add('sending');
      status.textContent = t('form.sending');
      let code = 'failed';
      if (demo) { await new Promise(r => setTimeout(r, 900)); code = 'demo'; } else try {
        d.token = await token();
        const r = await fetch('/api/kontakt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
        code = (await r.json()).code;
        turnstile.reset(widget);
      } catch (x) {}
      form.classList.remove('sending');
      if (code === 'ok' || code === 'demo') { // on failure the text stays, so nothing is lost
        form.reset();
        form.classList.add('sent');
      }
      status.textContent = code === 'demo' ? 'Førehandsvising: ingenting vart sendt.' : t(code === 'ok' ? 'form.ok' : code === 'invalid' ? 'form.invalid' : 'form.failed');
      send.disabled = false;
    });
  }

  // === Close open menus on outside click / Escape ===
  document.addEventListener('click', (e) => {
    if (nav?.classList.contains('open') && !nav.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    if (langMenu && !langMenu.hidden && !langMenu.contains(e.target) && !langBtn.contains(e.target)) setLangMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (nav?.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
    if (langMenu && !langMenu.hidden) { setLangMenu(false); langBtn.focus(); }
  });

  // === Reviews ===
  const quotes = [...document.querySelectorAll('#quotes figure:not([hidden])')];
  if (quotes.length > 1) {
    const box = document.querySelector('.reviews');
    const turn = document.getElementById('turn');
    const stop = turn.querySelector('button');
    let at = 0, still = false, held = false;
    const show = (i) => { at = i; quotes.forEach((q, n) => q.classList.toggle('on', n === i)); };
    // Only seen when reached with the keyboard
    stop.addEventListener('click', () => { still = !still; stop.setAttribute('aria-pressed', String(still)); });
    ['mouseenter', 'focusin'].forEach(e => box.addEventListener(e, () => { held = true; }));
    ['mouseleave', 'focusout'].forEach(e => box.addEventListener(e, () => { held = false; }));
    box.classList.add('rolling');
    turn.hidden = false;
    show(0);
    setInterval(() => { if (!still && !held && !document.hidden) show((at + 1) % quotes.length); }, 7000);
  }
})();
