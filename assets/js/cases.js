(() => {
  const P = window.PROJECTS || {};
  const projectOrder = window.PROJECT_ORDER || Object.keys(P);
  const ORDER = projectOrder.filter((id) => P[id]?.case);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const paras = (t) => String(t || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const initial = (t) => (String(t || '').replace(/[«»"'\s]/g, '')[0] || '•').toUpperCase();
  const darkText = (hex) => {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return false;
    const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
  };
  const mediaTag = (m, cls = '', opts = '') => !m ? '' : m.type === 'video'
    ? `<video class="${cls}" src="${esc(m.src)}" poster="${esc(m.thumb)}" muted loop playsinline ${reduce ? '' : 'autoplay'} ${opts}></video>`
    : `<img class="${cls}" src="${esc(m.src)}" alt="${esc(m.alt)}" width="${m.w}" height="${m.h}" ${opts}>`;
  const brand = (p) => `<span class="brand-mark" style="background:${esc(p.brandColor || '#2a2a2a')};color:${darkText(p.brandColor) ? '#0a0a0a' : '#e5e5e5'}" aria-hidden="true">${esc(initial(p.client || p.title))}</span>`;

  const latest = document.querySelector('[data-latest-projects]');
  if (latest) {
    const categoryPicker = document.querySelector('[data-latest-category-picker]');
    const categoryToggle = document.querySelector('[data-latest-category-toggle]');
    const categoryLabel = document.querySelector('[data-latest-category-label]');
    const categoryOptions = document.querySelector('[data-latest-category-options]');
    const status = document.querySelector('[data-latest-status]');
    const projects = projectOrder.filter((id) => {
      const project = P[id];
      return project?.case || project?.site || project?.media?.['card-preview'];
    });
    const categories = (window.CATEGORIES || []).filter(({ key }) =>
      projects.some((id) => P[id].cats.includes(key))
    );
    const websiteIndex = categories.findIndex(({ key }) => key === 'web');
    if (websiteIndex > 0) categories.unshift(...categories.splice(websiteIndex, 1));

    const renderCard = (id) => {
      const project = P[id];
      const featured = (window.HERO || []).find((item) => item.p === id);
      const caseCover = project.media[project.case?.cover];
      const cardPreview = project.media['card-preview'];
      const cover = cardPreview || (caseCover?.type === 'image' ? caseCover : featured || caseCover || Object.values(project.media)[0]);
      const link = project.case ? `case.html?p=${encodeURIComponent(id)}` : project.site;
      const siteActionClass = !project.case && project.site ? ' latest-card-heading--site' : '';
      const action = project.case ? 'Смотреть кейс' : 'Смотреть сайт';
      const services = (project.services || []).join(', ');

      const card = `
        <div class="latest-cover">
          ${cover ? `<img src="${esc(cover.thumb || cover.src)}" alt="" loading="lazy" decoding="async">` : ''}
        </div>
        <div class="latest-card-heading${siteActionClass}">
          <h2 class="latest-name" id="latest-name-${esc(id)}">${esc(project.title)}</h2>
          ${link ? `<span class="latest-action" id="latest-action-${esc(id)}">${action}</span>` : ''}
        </div>`;
      return `<article class="latest-card">
        ${link ? `<a class="latest-link" target="_blank" rel="noopener" href="${esc(link)}" aria-labelledby="latest-name-${esc(id)} latest-action-${esc(id)}">${card}</a>` : card}
        ${project.year ? `<p class="latest-detail">Год разработки: ${esc(project.year)}</p>` : ''}
        ${services ? `<p class="latest-detail">${esc(services)}</p>` : ''}
      </article>`;
    };

    const render = (key) => {
      const selected = key ? projects.filter((id) => P[id].cats.includes(key)) : projects;
      latest.innerHTML = selected.map(renderCard).join('') || '<p>Проекты скоро появятся.</p>';
      status.textContent = `Проектов в подборке: ${selected.length}`;
    };

    categoryOptions.innerHTML = categories.map(({ key, label }) =>
      `<button class="latest-category-option" type="button" data-category="${esc(key)}" aria-pressed="false" aria-controls="latest-grid">${esc(label)}</button>`
    ).join('');
    const choices = [...categoryOptions.querySelectorAll('button')];

    const setOpen = (open) => {
      categoryOptions.hidden = !open;
      categoryToggle.setAttribute('aria-expanded', String(open));
    };

    const selectCategory = (choice) => {
      categoryLabel.textContent = choice.textContent;
      categoryToggle.setAttribute('aria-label', `${choice.textContent}, категория проектов`);
      choices.forEach((item) => item.setAttribute('aria-pressed', String(item === choice)));
      render(choice.dataset.category);
    };

    categoryToggle.addEventListener('click', () => setOpen(categoryOptions.hidden));
    categoryOptions.addEventListener('click', (event) => {
      const choice = event.target.closest('button[data-category]');
      if (!choice) return;
      if (choice.getAttribute('aria-pressed') !== 'true') selectCategory(choice);
      categoryToggle.focus({ preventScroll: true });
      setOpen(false);
    });
    categoryPicker.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || categoryOptions.hidden) return;
      event.preventDefault();
      categoryToggle.focus({ preventScroll: true });
      setOpen(false);
    });
    categoryPicker.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !categoryPicker.contains(event.relatedTarget)) setOpen(false);
    });
    document.addEventListener('pointerdown', (event) => {
      if (!categoryOptions.hidden && !categoryPicker.contains(event.target)) setOpen(false);
    });

    if (choices.length) {
      selectCategory(choices[0]);
      categoryPicker.hidden = false;
    } else {
      render();
    }
  }

  // ---------- Список кейсов ----------
  const grid = document.querySelector('[data-cases]');
  if (grid) {
    if (!ORDER.length) grid.innerHTML = '<p class="masonry-empty">Кейсы скоро появятся.</p>';
    grid.innerHTML = ORDER.map((id) => {
      const p = P[id]; const c = p.case;
      const ids = [c.cover, ...c.blocks.flatMap((b) => b.items || [])].filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 5);
      const slides = ids.map((mid) => p.media[mid]).filter(Boolean);
      return `<article class="case-card">
        <a class="case-cover-link" target="_blank" rel="noopener" href="case.html?p=${encodeURIComponent(id)}" aria-label="${esc(p.title)}">
          <div class="case-slides" data-slides="${slides.length}">
            ${slides.map((m, i) => `<div class="case-slide${i === 0 ? ' is-active' : ''}"><img src="${esc(m.type === 'video' ? m.thumb : (m.thumb || m.src))}" alt="" loading="lazy" decoding="async"></div>`).join('')}
            ${slides.length > 1 ? `<div class="case-ind" aria-hidden="true">${slides.map((_, i) => `<span class="${i === 0 ? 'is-active' : ''}"></span>`).join('')}</div>` : ''}
          </div>
        </a>
        <a class="case-meta" target="_blank" rel="noopener" href="case.html?p=${encodeURIComponent(id)}">${brand(p)}
          <span class="case-meta-text"><span class="case-meta-title">${esc(p.title)}</span><span class="case-meta-client">${esc(p.client)}</span></span></a>
      </article>`;
    }).join('') || grid.innerHTML;

    // Наведение: позиция мыши выбирает картинку, как у референса
    grid.querySelectorAll('.case-slides').forEach((box) => {
      const n = +box.dataset.slides; if (n < 2) return;
      const slides = box.querySelectorAll('.case-slide');
      const dots = box.querySelectorAll('.case-ind span');
      const show = (k) => { slides.forEach((s, i) => s.classList.toggle('is-active', i === k)); dots.forEach((d, i) => d.classList.toggle('is-active', i === k)); };
      box.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = box.getBoundingClientRect();
        show(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))));
      });
      box.addEventListener('pointerleave', () => show(0));
    });
  }

  function renderStory(root, project, cover, nextId) {
    const paragraphs = (text) => paras(text).map((part) => `<p>${esc(part)}</p>`).join('');
    const figure = (media, isCover = false) => `<figure class="story-figure">${mediaTag(
      media, isCover ? 'story-media story-cover' : 'story-media',
      isCover ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'
    )}</figure>`;

    const chapters = [];
    for (const block of project.case.blocks) {
      if (block.type === 'text' || !chapters.length) {
        chapters.push({ title: block.title, text: block.text, rows: [] });
      }
      if (block.type === 'media') {
        const media = block.items.map((id) => project.media[id]).filter(Boolean);
        if (media.length) chapters.at(-1).rows.push(media);
      }
    }

    root.closest('.page').classList.add('page--story');
    root.classList.add('story');
    root.innerHTML = `
      <section class="story-hero" aria-labelledby="story-title">
        <div class="story-head story-grid">
          <h1 class="story-title" id="story-title">${esc(project.title)}</h1>
          ${project.case.lead ? `<div class="story-intro">${paragraphs(project.case.lead)}</div>` : ''}
        </div>
        ${cover ? figure(cover, true) : ''}
      </section>
      ${chapters.map(({ title, text, rows }, index) => `
        <section class="story-chapter"${title ? ` aria-labelledby="story-chapter-${index}"` : ''}>
          ${title || text ? `<div class="story-grid">
            ${title ? `<h2 class="story-heading" id="story-chapter-${index}">${esc(title)}</h2>` : ''}
            ${text ? `<div class="story-copy">${paragraphs(text)}</div>` : ''}
          </div>` : ''}
          ${rows.map((row) => `<div class="story-art${row.length > 1 ? ' story-art--pair' : ''}">
            ${row.map((media) => figure(media)).join('')}
          </div>`).join('')}
        </section>`).join('')}
      <nav class="story-footer" aria-label="Навигация по проектам">
        <a href="index.html#projects">← Все проекты</a>
        ${project.site ? `<a href="${esc(project.site)}" target="_blank" rel="noopener">Сайт проекта ↗</a>` : ''}
        ${nextId ? `<a href="case.html?p=${encodeURIComponent(nextId)}" target="_blank" rel="noopener">Следующий кейс ↗</a>` : ''}
      </nav>`;
  }

  // ---------- Страница кейса ----------
  const root = document.querySelector('[data-case]');
  if (root) {
    const id = new URLSearchParams(location.search).get('p');
    const p = P[id];
    if (!p?.case) {
      if (/^https?:\/\//i.test(p?.site || '')) {
        location.replace(p.site);
        return;
      }
      root.innerHTML = `<div class="case-missing"><p class="display-title">Кейс не&nbsp;найден</p><a class="animated-underline animated-underline-active" href="cases.html">Все кейсы</a></div>`;
      return;
    }
    const c = p.case;
    document.title = `${p.title.replace(/ /g, ' ')} — Оля Синякова`;
    const cover = p.media[c.cover] || Object.values(p.media)[0];
    const nextId = ORDER.length > 1 ? ORDER[(ORDER.indexOf(id) + 1) % ORDER.length] : null;
    const next = P[nextId];
    if (c.layout === 'story') {
      renderStory(root, p, cover, nextId);
      return;
    }

    const field = (label, value) => value ? `<div class="case-field"><p class="caption meta-label-like">${label}</p><div class="case-field-value">${value}</div></div>` : '';
    const services = (p.services || []).map((s) => `<span>${esc(s)}</span>`).join('');
    const meta = `
      <div class="case-meta-row">${field('Клиент', esc(p.client))}${field('Что сделала', services)}</div>
      ${p.year || p.site ? `<div class="case-meta-row">${field('Год', esc(p.year))}${field('Сайт', p.site ? `<a class="animated-underline" href="${esc(p.site)}" target="_blank" rel="noreferrer">${esc(p.site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>` : '')}</div>` : ''}`;
    const lead = paras(c.lead).map((t) => `<p class="case-lead-p">${esc(t)}</p>`).join('');

    const blocks = c.blocks.map((b) => {
      if (b.type === 'text') {
        if (!b.title && !b.text) return '';
        return `<section class="case-text layout-grid-3"><div class="case-text-inner">
          ${b.title ? `<h2 class="case-text-title">${esc(b.title)}</h2>` : ''}
          ${paras(b.text).map((t) => `<p class="case-text-p">${esc(t)}</p>`).join('')}</div></section>`;
      }
      const items = (b.items || []).map((mid) => p.media[mid]).filter(Boolean);
      if (!items.length) return '';
      return `<div class="case-row" style="--cols:${Math.min(b.cols || 1, items.length)}">${items.map((m) =>
        `<figure class="case-fig">${mediaTag(m, 'case-media', 'loading="lazy"')}</figure>`).join('')}</div>`;
    }).join('');

    root.innerHTML = `
      <div class="case-cover" aria-hidden="true">${mediaTag(cover, 'case-cover-media')}</div>
      <section class="case-info">
        <div class="case-info-grid layout-grid-3">
          <h1 class="case-title">${esc(p.title)}</h1>
          <div class="case-meta-grid">${meta}</div>
          <div class="case-lead">${lead}</div>
        </div>
      </section>
      <div class="case-content">${blocks}</div>
      ${next ? `<nav class="case-next" aria-label="Следующий кейс">
        <div class="separator"></div>
        <div class="layout-grid-3 case-next-inner">
          <p class="caption">Следующий кейс</p>
          <div class="case-next-content">
            <a class="case-next-title interactive-opacity" target="_blank" rel="noopener" href="case.html?p=${encodeURIComponent(nextId)}">${esc(next.title)}</a>
            <a class="animated-underline" target="_blank" rel="noopener" href="case.html?p=${encodeURIComponent(nextId)}">Смотреть кейс</a>
          </div>
        </div>
      </nav>` : ''}`;
  }
})();
