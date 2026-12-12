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

  const homeHeader = document.querySelector('.has-hero .site-header');
  if (homeHeader) {
    // Якорь «Портфолио» учитывает высоту шапки после переноса пунктов.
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
