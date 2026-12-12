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
    const mobile = window.matchMedia('(max-width: 768px)');
    const menu = document.createElement('dialog');
    menu.id = 'mobile-menu';
    menu.className = 'mobile-menu';
    menu.setAttribute('aria-label', 'Меню');

    const bar = document.createElement('div');
    bar.className = 'mobile-menu-bar';
    const logo = navToggle.closest('.site-header').querySelector('.header-logo');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'pill interactive-pill mobile-menu-close';
    close.textContent = 'Закрыть';
    close.setAttribute('autofocus', '');
    bar.append(logo.cloneNode(true), close);

    const mobileNav = nav.cloneNode(true);
    mobileNav.removeAttribute('id');
    mobileNav.className = 'mobile-menu-nav';
    menu.append(bar, mobileNav);

    const telegram = dd?.querySelector('a[href^="https://t.me/"]');
    if (telegram) {
      const action = telegram.cloneNode();
      action.className = 'pill interactive-pill project-cta mobile-menu-cta';
      action.textContent = 'Обсудить проект';
      menu.append(action);
    }
    document.body.append(menu);

    navToggle.addEventListener('click', () => {
      navToggle.focus({ preventScroll: true });
      menu.showModal();
      navToggle.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('mobile-menu-open');
    });
    close.addEventListener('click', () => menu.close());
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        menu.close();
      }
    });
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) menu.close();
    });
    menu.addEventListener('close', () => {
      navToggle.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('mobile-menu-open');
    });
    mobile.addEventListener('change', () => {
      if (!mobile.matches && menu.open) menu.close();
    });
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
