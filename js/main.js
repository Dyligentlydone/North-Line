/* North Line Property Services — interactions
   Vanilla JS, no dependencies. Everything degrades gracefully. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealAll = location.search.includes('all');

  /* ---------- footer year ---------- */
  $('[data-year]').textContent = new Date().getFullYear();

  /* ---------- header: solid + hide on scroll ---------- */
  const head = $('[data-head]');
  let lastY = 0;
  const onScrollHead = () => {
    const y = scrollY;
    head.classList.toggle('is-solid', y > 40);
    head.classList.toggle('is-hidden', y > 500 && y > lastY && !document.body.classList.contains('menu-open'));
    lastY = y;
  };
  addEventListener('scroll', onScrollHead, { passive: true });
  onScrollHead();

  /* ---------- mobile menu ---------- */
  const menu = $('[data-menu]');
  const setMenu = open => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  $('[data-menu-open]').addEventListener('click', () => setMenu(true));
  $('[data-menu-close]').addEventListener('click', () => setMenu(false));
  $$('.mmenu-nav a, .mmenu-foot a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- hero intro + parallax ---------- */
  const heroLines = $$('[data-hero-line]');
  const heroMedia = $('[data-hero-media] img');
  requestAnimationFrame(() => {
    heroLines.forEach((el, i) => {
      el.style.transition = `transform 1s cubic-bezier(.22,.9,.24,1) ${0.15 + i * 0.12}s`;
      el.style.transform = 'translateY(0)';
    });
  });
  if (!reduceMotion) {
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = scrollY;
        if (y < innerHeight) {
          heroMedia.style.transform = `scale(${1.08 + y * 0.00004}) translateY(${y * 0.18}px)`;
        }
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- reveal on scroll ---------- */
  if (revealAll || !('IntersectionObserver' in window)) {
    $$('[data-reveal]').forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    $$('[data-reveal]').forEach(el => io.observe(el));
  }

  /* ---------- stat counters ---------- */
  const counters = $$('[data-count]');
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, target = +el.dataset.count;
      cio.unobserve(el);
      if (reduceMotion) { el.textContent = target; return; }
      const t0 = performance.now(), dur = 1400;
      const tick = t => {
        const p = Math.min((t - t0) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.5 });
  counters.forEach(el => cio.observe(el));

  /* ---------- services floating preview (pointer devices) ---------- */
  const preview = $('[data-svc-preview]');
  const previewImg = $('img', preview);
  // warm the cache so previews appear instantly on first hover
  (window.requestIdleCallback || (fn => setTimeout(fn, 2000)))(() => {
    $$('.svc-row').forEach(r => { const i = new Image(); i.src = r.dataset.img; });
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion) {
    let raf = null, px = 0, py = 0;
    const move = () => {
      preview.style.left = px + 'px';
      preview.style.top = py + 'px';
      raf = null;
    };
    $$('.svc-row').forEach(row => {
      row.addEventListener('mouseenter', () => {
        previewImg.src = row.dataset.img;
        preview.classList.add('is-on');
      });
      row.addEventListener('mouseleave', () => preview.classList.remove('is-on'));
      row.addEventListener('mousemove', e => {
        px = e.clientX; py = e.clientY;
        if (!raf) raf = requestAnimationFrame(move);
      });
    });
  }

  /* ---------- work reel: drag to scroll ---------- */
  const reel = $('[data-reel]');
  let down = false, startX = 0, startL = 0, moved = false;
  reel.addEventListener('pointerdown', e => {
    down = true; moved = false; startX = e.clientX; startL = reel.scrollLeft;
    reel.classList.add('is-drag');
  });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    reel.scrollLeft = startL - dx;
  }, { passive: true });
  addEventListener('pointerup', () => { down = false; reel.classList.remove('is-drag'); });
  reel.addEventListener('click', e => { if (moved) e.preventDefault(); }, true);

  /* ---------- reviews marquee: pause on touch ---------- */
  const revM = $('[data-rev-marquee]');
  revM.addEventListener('touchstart', () => revM.classList.add('is-paused'), { passive: true });

  /* ---------- faq: close others ---------- */
  const qas = $$('.qa');
  qas.forEach(qa => qa.addEventListener('toggle', () => {
    if (qa.open) qas.forEach(o => { if (o !== qa) o.open = false; });
  }));

  /* ---------- quote form → sms / mailto ---------- */
  const form = $('[data-quote-form]');
  const note = $('[data-form-note]');
  const PHONE = '+16167308315';
  const EMAIL = 'dylanswoodworks@yahoo.com';
  const buildBody = () => {
    const f = new FormData(form);
    const lines = [
      `Hi North Line — I'd like a free quote.`,
      `Name: ${f.get('name')}`,
      f.get('address') && `Address: ${f.get('address')}`,
      f.get('service') && `Service: ${f.get('service')}`,
      f.get('date') && `Preferred date: ${f.get('date')}`,
      f.get('email') && `Email: ${f.get('email')}`,
      f.get('message') && `Details: ${f.get('message')}`
    ].filter(Boolean);
    return lines.join('\n');
  };
  const valid = () => {
    let ok = true;
    ['f-name', 'f-phone'].forEach(id => {
      const input = $('#' + id), field = input.closest('.field');
      const bad = !input.value.trim() || (id === 'f-phone' && input.value.replace(/\D/g, '').length < 7);
      field.classList.toggle('is-err', bad);
      if (bad) ok = false;
    });
    return ok;
  };
  // Pre-select the service when arriving from a service page (?svc=…)
  const svcParam = new URLSearchParams(location.search).get('svc');
  if (svcParam) $('#f-svc').value = svcParam;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!valid()) return;
    const f = new FormData(form);
    const payload = {
      name: f.get('name'), phone: f.get('phone'), email: f.get('email'),
      address: f.get('address'), service: f.get('service'), date: f.get('date'),
      message: f.get('message'), source: 'web',
    };
    // If served by the Node backend, the lead goes straight to the admin inbox.
    // Otherwise (static hosting) fall back to composing a text message.
    try {
      const r = await fetch('/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) throw 0;
      note.innerHTML = `<b>Request sent.</b> We'll text or call you shortly — usually same day. Urgent? <a href="tel:${PHONE}">(616)&nbsp;730&#8209;8315</a>`;
      note.classList.add('is-ok');
      form.reset();
    } catch {
      note.textContent = 'Opening your messaging app…';
      note.classList.add('is-ok');
      location.href = `sms:${PHONE}?&body=${encodeURIComponent(buildBody())}`;
      setTimeout(() => { note.innerHTML = 'If nothing opened, text or call us directly at <a href="tel:+16167308315">(616)&nbsp;730&#8209;8315</a>.'; }, 1200);
    }
  });
  $('[data-mailto]').addEventListener('click', e => {
    e.preventDefault();
    if (!valid()) return;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Quote request — ' + ($('#f-name').value || 'new customer'))}&body=${encodeURIComponent(buildBody())}`;
  });

  /* ---------- mobile action bar ---------- */
  const mbar = $('.mbar');
  const mbarIO = new IntersectionObserver(([e]) => {
    mbar.classList.toggle('is-show', !e.isIntersecting && scrollY > 200);
  }, { threshold: 0 });
  mbarIO.observe($('.hero'));
  addEventListener('scroll', () => {
    if (scrollY <= 200) mbar.classList.remove('is-show');
  }, { passive: true });
})();
