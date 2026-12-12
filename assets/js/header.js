(() => {
  // ----- Контакты -----
  const btn = document.querySelector('.contacts-button');
  const dd = document.getElementById('contacts-dropdown');
  if (btn && dd) {
    const set = (open) => {
      btn.setAttribute('aria-expanded', String(open));
      dd.classList.toggle('is-open', open);
      document.body.classList.toggle('contacts-open', open);
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      set(btn.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('click', (e) => {
      if (!dd.contains(e.target)) set(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dd.classList.contains('is-open')) { set(false); btn.focus(); }
    });
  }

  const navToggle = document.querySelector('.header-nav-toggle');
  const nav = document.getElementById('header-nav');
  if (navToggle && nav) {
    const header = navToggle.closest('.site-header');
    const mobile = window.matchMedia('(max-width: 768px)');
    const setNav = (open) => {
      navToggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      header.classList.toggle('is-nav-open', open);
    };
    navToggle.addEventListener('click', () => setNav(!nav.classList.contains('is-open')));
    btn?.addEventListener('click', () => setNav(false));
    nav.addEventListener('click', (event) => {
      if (mobile.matches && event.target.closest('a')) setNav(false);
    });
    document.addEventListener('pointerdown', (event) => {
      if (nav.classList.contains('is-open') && !nav.contains(event.target) && !navToggle.contains(event.target)) setNav(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setNav(false);
        navToggle.focus();
      }
    });
    mobile.addEventListener('change', () => setNav(false));
  }

  const homeHeader = document.querySelector('.has-hero .site-header');
  if (homeHeader) {
    // Якорь «Портфолио» учитывает высоту шапки.
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--site-header-height', `${homeHeader.offsetHeight}px`);
    }).observe(homeHeader);
  }

  // ----- Видео: без автоплея при «уменьшить движение» -----
  const v = document.querySelector('.header-video-media');
  if (v && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    v.removeAttribute('autoplay');
    v.pause();
  }
})();
