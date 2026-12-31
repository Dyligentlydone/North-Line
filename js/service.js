'use strict';
/* North Line — service page JS: header, mobile menu, reveals */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  document.documentElement.classList.add('js');

  $('[data-year]').textContent = new Date().getFullYear();

  /* header: solid after scroll + hide on fast scroll-down */
  const head = $('[data-head]');
  let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    head.classList.toggle('is-solid', y > 40);
    head.classList.toggle('is-hidden', y > 500 && y > lastY && !document.body.classList.contains('menu-open'));
    lastY = y;
  }, { passive: true });

  /* mobile menu */
  const menu = $('[data-menu]');
  const setMenu = open => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
  };
  $('[data-menu-open]').addEventListener('click', () => setMenu(true));
  $('[data-menu-close]').addEventListener('click', () => setMenu(false));
  $$('.mmenu-nav a, .mmenu-foot a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* reveal on scroll */
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $$('[data-reveal]').forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    $$('[data-reveal]').forEach(el => io.observe(el));
  }
})();
