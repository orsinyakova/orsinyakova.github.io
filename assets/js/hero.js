(() => {
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;
  if (typeof window.PORTFOLIO_INTRO === 'string') {
    const description = hero.querySelector('.hero-description');
    const lines = window.PORTFOLIO_INTRO.trim().split('\n');
    description.hidden = !lines[0];
    description.replaceChildren(...lines.flatMap((line, index) =>
      index ? [document.createElement('br'), line] : [line]));
  }
  const nameEl = hero.querySelector('[data-hero-name]');
  const intro = document.querySelector('[data-intro]');
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mqMobile = window.matchMedia('(max-width: 768px)');
  const video = hero.querySelector('[data-hero-video]');
  const videoToggle = hero.querySelector('[data-hero-video-toggle]');
  const updateVideoToggle = () => {
    const playing = !video.paused && !video.ended;
    videoToggle.classList.toggle('is-playing', playing);
    videoToggle.setAttribute('aria-label', playing ? 'Приостановить видео' : 'Воспроизвести видео');
  };
  video.addEventListener('play', updateVideoToggle);
  video.addEventListener('pause', updateVideoToggle);
  videoToggle.addEventListener('click', () => {
    if (video.paused) video.play().catch(updateVideoToggle);
    else video.pause();
  });
  videoToggle.hidden = false;

  // ---------- Имя: буквы в спанах и подгонка по ширине ----------
  nameEl.querySelectorAll('.hero-line').forEach((line) => {
    line.innerHTML = [...line.textContent].map((ch) => `<span class="hero-letter">${ch}</span>`).join('');
  });
  const letters = [...nameEl.querySelectorAll('.hero-letter')];
  const line2 = nameEl.querySelector('.hero-line--2');
  const fit = () => {
    nameEl.style.transform = '';
    nameEl.style.setProperty('--hero-size', '100px');
    const avail = nameEl.clientWidth;
    const w = line2.getBoundingClientRect().width;
    const byWidth = (avail / w) * 100;
    const byHeight = mqMobile.matches ? Math.min(115, window.innerWidth * 0.22) : Math.min(190, window.innerHeight * 0.23);
    nameEl.style.setProperty('--hero-size', `${Math.floor(Math.min(byWidth, byHeight))}px`);
  };

  // ---------- Имя уезжает в логотип при прокрутке ----------
  const logo = () => [...document.querySelectorAll('.site-header .header-logo')].find((el) => el.offsetParent !== null);
  let base = null;
  const measure = () => {
    const n = nameEl.getBoundingClientRect();
    const l = logo().getBoundingClientRect();
    const firstLetter = letters[0].getBoundingClientRect();
    base = {
      // точка «О» в документе и куда она должна прийти (левый верх логотипа)
      x0: firstLetter.left, y0: firstLetter.top + window.scrollY,
      originX: n.left, originY: n.top + window.scrollY,
      tx: l.left, ty: l.top,
      scale: parseFloat(getComputedStyle(logo()).fontSize) / parseFloat(getComputedStyle(nameEl).fontSize) * 1.04,
      range: mqMobile.matches ? Math.max(144, Math.min(224, n.height)) : Math.max(260, n.height * 0.9),
    };
  };
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const mix = (from, to, p) => from + (to - from) * p;
  const header = document.querySelector('.site-header');
  let lastLogo = null, lastSolid = null, ticking = false;
  const setLogo = (v) => { if (v !== lastLogo) { lastLogo = v; header.style.setProperty('--logo-o', v); } };
  const update = () => {
    ticking = false;
    const solid = window.scrollY > 4;
    if (solid !== lastSolid) { lastSolid = solid; header.classList.toggle('is-solid', solid); }
    if (!base || !hero.classList.contains('is-revealed')) return;
    const s = window.scrollY;
    const p = Math.min(1, Math.max(0, s / base.range));
    if (reduce) {
      nameEl.style.opacity = String(1 - p);
      setLogo(p > 0.6 ? '1' : '0');
      return;
    }
    if (p >= 1) {
      // Имя уже в логотипе, повторно обновлять его при скролле не нужно.
      if (nameEl.dataset.gone !== '1') { nameEl.dataset.gone = '1'; nameEl.style.opacity = '0'; nameEl.style.visibility = 'hidden'; }
      setLogo('1');
      return;
    }
    if (nameEl.dataset.gone === '1') { nameEl.dataset.gone = ''; nameEl.style.visibility = ''; }

    if (mqMobile.matches) {
      const scale = mix(1, base.scale, p);
      // Сначала считаем путь в координатах экрана, затем компенсируем прокрутку.
      const x = mix(base.x0, base.tx, p) - (base.originX + (base.x0 - base.originX) * scale);
      const y = mix(base.y0, base.ty, p) - (base.originY - Math.max(0, s) + (base.y0 - base.originY) * scale);
      const fadeProgress = Math.max(0, (p - 0.72) / 0.28);
      const fade = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
      nameEl.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      nameEl.style.opacity = String(1 - fade);
      setLogo(String(fade));
      return;
    }

    const e = ease(p);
    const sc = 1 + (base.scale - 1) * e;
    // Где «О» окажется после масштабирования и прокрутки.
    const scaledX = base.originX + (base.x0 - base.originX) * sc;
    const scaledY = base.originY - s + (base.y0 - base.originY) * sc;
    const dx = (base.tx - scaledX) * e, dy = (base.ty - scaledY) * e;
    nameEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc.toFixed(4)})`;
    nameEl.style.opacity = p < 0.82 ? '1' : String(Math.max(0, 1 - (p - 0.82) / 0.18));
    setLogo(p < 0.8 ? '0' : String(Math.min(1, (p - 0.8) / 0.2).toFixed(2)));
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  // На телефоне при прокрутке прячется адресная строка и меняется высота окна —
  // пересчитываем имя только если поменялась ширина (поворот, изменение окна)
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW && mqMobile.matches) return;
    lastW = window.innerWidth;
    fit(); measure(); update();
  });

  const reveal = () => {
    hero.classList.remove('is-intro');
    hero.classList.add('is-revealed');
    fit(); measure(); update();
    if (!reduce && window.scrollY < hero.offsetHeight / 2) video.play().catch(updateVideoToggle);
  };

  // ---------- Заставка: буквенная сетка → имя ----------
  const ABC = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯабвгдежзиклмнопрстуфхцчшэюя';
  const rnd = () => ABC[Math.floor(Math.random() * ABC.length)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const playIntro = async () => {
    hero.classList.add('is-intro');
    root.classList.add('intro-lock');
    intro.classList.add('is-on');
    fit();
    const vw = window.innerWidth, vh = window.innerHeight;
    const cols = mqMobile.matches ? 6 : vw < 1100 ? 9 : 12;
    const cw = vw / cols;
    const rows = Math.ceil(vh / cw) + 1;
    const cellSize = Math.round(cw * 0.62);
    intro.style.setProperty('--cell-size', `${cellSize}px`);
    const grid = document.createElement('div');
    grid.className = 'intro-grid';
    grid.style.gridTemplateColumns = `repeat(${cols}, ${cw}px)`;
    grid.style.gridAutoRows = `${cw}px`;
    const total = cols * rows;
    const cells = Array.from({ length: total }, () => { const c = document.createElement('span'); c.className = 'intro-cell'; c.textContent = rnd(); grid.append(c); return c; });
    intro.append(grid);
    const skipHint = document.createElement('span');
    skipHint.className = 'intro-skip'; skipHint.textContent = 'Нажми, чтобы пропустить';
    intro.append(skipHint);

    // клетки для букв имени: по одной в каждом отрезке сетки, по порядку чтения
    const word = letters.map((l) => l.textContent);
    const visibleRows = Math.floor(vh / cw);
    const usable = cols * Math.max(1, visibleRows);
    const seg = usable / word.length;
    const targets = word.map((_, i) => Math.min(usable - 1, Math.floor(i * seg + Math.random() * Math.max(1, seg - 1))));

    let done = false;
    const finish = () => {
      if (done) return; done = true;
      clearInterval(scramble);
      intro.classList.remove('is-on');
      intro.innerHTML = '';
      root.classList.remove('intro-lock');
      try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
      reveal();
    };
    ['click', 'wheel', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, finish, { once: true, passive: true }));
    // Предохранитель: что бы ни случилось с анимацией, через 4.5 с показываем сайт
    setTimeout(finish, 4500);
    // Если вкладку спрятали посреди заставки — сразу показываем сайт
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); }, { once: true });

    // 1. буквы перебираются
    const scramble = setInterval(() => {
      for (let k = 0; k < total / 6; k++) {
        const c = cells[Math.floor(Math.random() * total)];
        if (!c.dataset.lock) c.textContent = rnd();
      }
    }, 60);
    await wait(750); if (done) return;

    // 2. загораются буквы имени
    const ghostColor = getComputedStyle(cells[0]).color;
    const nameColor = getComputedStyle(nameEl).color;
    for (let i = 0; i < word.length; i++) {
      const c = cells[targets[i]];
      c.dataset.lock = '1'; c.textContent = word[i];
      c.animate([{ color: ghostColor, filter: 'blur(.4px)' }, { color: nameColor, filter: 'blur(0)' }], { duration: 220, fill: 'forwards' });
      await wait(45); if (done) return;
    }
    await wait(250); if (done) return;

    // 3. остальные гаснут
    clearInterval(scramble);
    cells.forEach((c) => { if (!c.dataset.lock) c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }); });
    skipHint.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
    await wait(260); if (done) return;

    // 4. буквы слетаются в большое имя
    const heroSize = parseFloat(getComputedStyle(nameEl).fontSize);
    const flies = word.map((ch, i) => {
      const cell = cells[targets[i]];
      const from = cell.getBoundingClientRect();
      const to = letters[i].getBoundingClientRect();
      const s0 = cellSize / heroSize;
      const f = document.createElement('span');
      f.className = 'intro-fly'; f.textContent = ch;
      f.style.fontSize = `${heroSize}px`;
      intro.append(f);
      const fx = from.left + (from.width - to.width * s0) / 2, fy = from.top + (from.height - to.height * s0) / 2;
      f.style.transform = `translate(${fx}px, ${fy}px) scale(${s0})`;
      cell.style.visibility = 'hidden';
      return f.animate([
        { transform: `translate(${fx}px, ${fy}px) scale(${s0})` },
        { transform: `translate(${to.left}px, ${to.top}px) scale(1)` },
      ], { duration: 720, delay: i * 25, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
    });
    intro.animate([{ backgroundColor: getComputedStyle(intro).backgroundColor }, { backgroundColor: 'transparent' }], { duration: 500, delay: 450, fill: 'forwards' });
    await Promise.race([Promise.all(flies.map((a) => a.finished.catch(() => {}))), wait(1300)]);
    if (done) return;
    finish();
  };

  const start = async () => {
    try { await document.fonts.ready; } catch (e) {}
    fit();
    let seen = false;
    try { seen = sessionStorage.getItem('introSeen') === '1'; } catch (e) {}
    const deep = new URLSearchParams(location.search).has('work');
    if (reduce || seen || deep || window.scrollY > 10) {
      reveal();
      return;
    }
    playIntro();
  };
  start();
})();
