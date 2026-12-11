'use strict';

const $ = (id) => document.getElementById(id);
const form = $('form');
const workspace = $('workspace');
const list = $('projects');
const fields = $('fields');
const save = $('save');
const publish = $('publish');
const status = $('status');

let data, revision, selected, dragged, dropRow;
const covers = new Map();
const newProjects = new Set();
let dirty = false;
let busy = false;

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle('error', error);
}

function controls() {
  workspace.disabled = busy || !data;
  save.disabled = busy || !dirty;
  publish.disabled = busy || !data;
}

function changed() {
  if (!dirty) message('Есть несохранённые изменения.');
  dirty = true;
  controls();
}

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function button(text, className) {
  const node = element('button', text, className);
  node.type = 'button';
  return node;
}

function reorder(project, index) {
  const current = data.projects.indexOf(project);
  if (index === current) return;
  data.projects.splice(current, 1);
  data.projects.splice(index, 0, project);
  changed();
  renderList();
}

function renderList() {
  list.replaceChildren(...data.projects.map((project, index) => {
    const row = element('li', '', 'row');
    row.classList.toggle('selected', project === selected);
    row.dataset.index = index;
    const grip = element('span', '⠿', 'grip');
    grip.draggable = true;
    grip.title = 'Перетащить карточку';
    grip.setAttribute('aria-hidden', 'true');
    grip.addEventListener('dragstart', (event) => {
      if (busy) return event.preventDefault();
      dragged = project;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', project.id);
      event.dataTransfer.setDragImage(row, 20, 20);
    });
    const open = button('', 'project');
    open.setAttribute('aria-pressed', String(project === selected));
    const source = coverSource(project);
    if (source) {
      const thumbnail = element('img');
      thumbnail.src = source;
      thumbnail.alt = '';
      open.append(thumbnail);
    }
    open.append(element('span', project.title || 'Без названия'));
    open.addEventListener('click', () => {
      selected = project;
      renderFields();
      renderList();
      list.children[index].querySelector('.project').focus();
    });
    const arrows = [-1, 1].map((step) => {
      const move = button(step < 0 ? '↑' : '↓', 'move');
      const target = index + step;
      move.setAttribute('aria-label', `${project.title}: ${step < 0 ? 'выше' : 'ниже'}`);
      move.disabled = target < 0 || target >= data.projects.length;
      move.addEventListener('click', () => {
        reorder(project, target);
        const movedRow = list.children[target];
        const nextMove = movedRow.querySelectorAll('.move')[step < 0 ? 0 : 1];
        (nextMove.disabled ? movedRow.querySelector('.project') : nextMove).focus();
      });
      return move;
    });
    row.append(grip, open, ...arrows);
    return row;
  }));
}

function clearDrop() {
  if (dropRow) delete dropRow.dataset.drop;
  dropRow = null;
}

list.addEventListener('dragover', (event) => {
  const row = event.target.closest('.row');
  if (!dragged || !row || busy) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  clearDrop();
  dropRow = row;
  const rect = row.getBoundingClientRect();
  row.dataset.drop = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
});

list.addEventListener('drop', (event) => {
  if (!dragged || !dropRow || busy) return;
  event.preventDefault();
  const insertion = Number(dropRow.dataset.index) + (dropRow.dataset.drop === 'after' ? 1 : 0);
  const index = insertion - (data.projects.indexOf(dragged) < insertion ? 1 : 0);
  clearDrop();
  reorder(dragged, index);
  dragged = null;
});

list.addEventListener('dragleave', (event) => {
  if (!list.contains(event.relatedTarget)) clearDrop();
});
document.addEventListener('dragend', () => {
  clearDrop();
  dragged = null;
});

function field(parent, label, value, onChange, rows = 0) {
  const wrapper = element('label', label);
  const input = element(rows ? 'textarea' : 'input');
  if (rows) input.rows = rows;
  input.value = value || '';
  input.addEventListener('input', () => {
    onChange(input.value);
    changed();
  });
  wrapper.append(input);
  parent.append(wrapper);
  return input;
}

function coverSource(project) {
  if (covers.has(project.id)) return covers.get(project.id).url;
  const media = project.media || [];
  const cover = media.find((item) => item.id === 'card-preview')
    || media.find((item) => item.id === project.case?.cover) || media[0];
  return cover ? '/' + (cover.thumb || cover.src) : '';
}

function renderCover(project) {
  const wrapper = element('label', 'Обложка карточки');
  const preview = element('img', '', 'cover-preview');
  preview.alt = '';
  const source = coverSource(project);
  if (source) {
    preview.src = source;
    wrapper.append(preview);
  }
  const input = element('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    busy = true;
    controls();
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const url = canvas.toDataURL('image/webp', 0.88);
      if (!url.startsWith('data:image/webp;base64,')) throw new Error();
      covers.set(project.id, { url, w: canvas.width, h: canvas.height });
      preview.src = url;
      wrapper.insertBefore(preview, input);
      renderList();
      changed();
      message('Обложка готова. Есть несохранённые изменения.');
    } catch {
      message('Не удалось открыть изображение. Попробуйте JPG, PNG или WebP.', true);
    } finally {
      input.value = '';
      busy = false;
      controls();
    }
  });
  wrapper.append(input);
  fields.append(wrapper);
}

function renderCategories(project) {
  const group = element('fieldset');
  group.append(element('legend', 'Категории'));
  const options = element('div', '', 'categories');
  for (const { key, label } of data.categories) {
    const wrapper = element('label', label, 'check');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = (project.cats || []).includes(key);
    input.addEventListener('change', () => {
      project.cats = [...options.querySelectorAll('input:checked')].map((item) => item.value);
      changed();
    });
    input.value = key;
    wrapper.prepend(input);
    options.append(wrapper);
  }
  group.append(options);
  fields.append(group);
}

$('new-project').addEventListener('click', () => {
  selected = {
    id: 'project-' + crypto.randomUUID(),
    title: '',
    cats: [data.categories[0]?.key].filter(Boolean),
    visible: true,
    media: [],
  };
  newProjects.add(selected.id);
  data.projects.push(selected);
  renderList();
  renderFields();
  changed();
  fields.querySelector('input').focus();
});

function renderFields() {
  fields.replaceChildren();
  $('project-editor').hidden = !selected;
  if (!selected) return;

  const project = selected;
  field(fields, 'Название', project.title, (value) => {
    project.title = value;
    const index = data.projects.indexOf(project);
    list.children[index].querySelector('.project span').textContent = value || 'Без названия';
  }).required = true;
  renderCover(project);
  field(fields, 'Год', project.year, (value) => { project.year = value; });
  field(fields, 'Работы по проекту · по одной на строку', (project.services || []).join('\n'), (value) => {
    project.services = value.split('\n').map((line) => line.trim()).filter(Boolean);
  }, 3);
  field(fields, 'Описание проекта', project.text, (value) => { project.text = value; }, 3);
  if (!project.case?.enabled) {
    const site = field(fields, 'Ссылка на сайт', project.site, (value) => { project.site = value.trim(); });
    site.type = 'url';
    site.pattern = 'https?://.+';
    site.title = 'Ссылка должна начинаться с https:// или http://';
  }
  renderCategories(project);
  const visible = element('input');
  visible.type = 'checkbox';
  visible.checked = project.visible !== false;
  visible.addEventListener('change', () => {
    project.visible = visible.checked;
    changed();
  });
  const visibility = element('label', 'Показывать на сайте', 'check');
  visibility.prepend(visible);
  fields.append(visibility);

  if (newProjects.has(project.id)) {
    const cancel = button('Отменить добавление');
    cancel.addEventListener('click', () => {
      const index = data.projects.indexOf(project);
      data.projects.splice(index, 1);
      newProjects.delete(project.id);
      covers.delete(project.id);
      selected = data.projects[index] || data.projects[index - 1];
      renderList();
      renderFields();
      $('new-project').focus();
    });
    fields.append(cancel);
  }

  if (project.case?.enabled) {
    const details = element('details');
    const caseFields = element('div', '', 'editor');
    details.append(element('summary', 'Тексты страницы кейса'), caseFields);
    field(caseFields, 'Клиент', project.client, (value) => { project.client = value; });
    field(caseFields, 'Вступление', project.case.lead, (value) => { project.case.lead = value; }, 3);
    (project.case.blocks || []).filter((block) => block.type === 'text').forEach((block, index) => {
      field(caseFields, `Заголовок блока ${index + 1}`, block.title, (value) => { block.title = value; });
      field(caseFields, `Текст блока ${index + 1}`, block.text, (value) => { block.text = value; }, 4);
    });
    fields.append(details);
  }
}

async function request(path, options) {
  const response = await fetch(path, options);
  const json = await response.json().catch(() => null);
  if (!response.ok || !json || json.ok === false) {
    throw new Error(json?.message || 'Локальная админка недоступна.');
  }
  revision = response.headers.get('ETag') || revision;
  return json;
}

async function submit(publishing) {
  if (busy) return;
  if (dirty) {
    const incomplete = data.projects.find((project) => !project.title.trim() ||
      (project.visible !== false && (!project.cats?.length ||
        (project.id.startsWith('project-') && !coverSource(project)))));
    if (incomplete) {
      selected = incomplete;
      renderList();
      renderFields();
      message('Заполните название, категорию и обложку видимого проекта.', true);
      fields.querySelector('input').focus();
      return;
    }
    if (!form.reportValidity()) return;
  }
  busy = true;
  controls();
  message(publishing ? 'Публикую…' : 'Сохраняю…');
  try {
    if (dirty) {
      const result = await request('/api/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'If-Match': revision },
        body: JSON.stringify({ data, covers: Object.fromEntries(covers) }),
      });
      if (covers.size) {
        const selectedId = selected?.id;
        data = result.data;
        selected = data.projects.find((project) => project.id === selectedId);
        covers.clear();
      }
      newProjects.clear();
      renderList();
      renderFields();
      dirty = false;
    }
    if (publishing) await request('/api/publish', { method: 'POST' });
    message(publishing ? 'Отправлено на GitHub Pages.' : 'Сохранено. Можно опубликовать.');
  } catch (error) {
    message(error.message, true);
  } finally {
    busy = false;
    controls();
  }
}

save.addEventListener('click', () => submit(false));
publish.addEventListener('click', () => submit(true));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (dirty) submit(false);
});
window.addEventListener('beforeunload', (event) => {
  if (dirty) event.preventDefault();
});

async function init() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
    message('Откройте «Запустить админку.command» в папке сайта.', true);
    return;
  }
  try {
    data = await request('/api/data');
    if (!revision) {
      data = null;
      message('Перезапустите админку через «Запустить админку.command».', true);
      return;
    }
    selected = data.projects[0];
    const intro = $('intro');
    intro.value = data.intro ?? 'Разрабатываю сайты на Тильде и без неё.\n…а ещё айдентику, мерч, спортивную форму и графику.';
    intro.addEventListener('input', () => {
      data.intro = intro.value;
      changed();
    });
    renderList();
    renderFields();
    workspace.hidden = false;
    controls();
    message('');
  } catch (error) {
    message(error.message, true);
  }
}

init();
