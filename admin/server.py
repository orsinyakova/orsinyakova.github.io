#!/usr/bin/env python3
"""Локальная админка портфолио.

Запуск: python3 admin/server.py  (или двойной клик по «Запустить админку.command»)
Админка: http://localhost:8800/admin/   Сайт: http://localhost:8800/

Хранит всё в content/data.json и после каждого сохранения пересобирает
assets/js/works.js, из которого читает сайт. Без сторонних библиотек.
"""
import base64
import hashlib
import http.server
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'content', 'data.json')
WORKS_JS = os.path.join(ROOT, 'assets', 'js', 'works.js')
PORT = int(os.environ.get('PORT', 8800))
SERVER_VERSION = 7
COVER_DIR = 'assets/works/covers'
COVER_PATH = re.compile(r'assets/works/covers/[0-9a-f]{64}\.webp')
LOCK = threading.Lock()

# ---------------------------------------------------------------- типографика
SHORT = r'(?<![\w\-])([А-Яа-яЁёA-Za-z]{1,3}|\d+) (?=\S)'
def nbsp(t):
    if not t: return t
    t = re.sub(SHORT, lambda m: m.group(1) + ' ', t)
    t = t.replace(' — ', ' — ').replace(' – ', ' — ')
    return t

def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError((p.stderr or p.stdout or 'ошибка').strip()[-400:])
    return p.stdout

# ---------------------------------------------------------------- данные и сборка сайта
def load():
    with open(DATA, encoding='utf-8') as f: return json.load(f)

def revision(data):
    return '"' + hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest() + '"'

def validate(data):
    if not isinstance(data, dict) or not isinstance(data.get('projects'), list):
        raise ValueError('Неверный формат данных')
    if 'intro' in data and not isinstance(data['intro'], str):
        raise ValueError('Описание первого экрана должно быть текстом')
    ids = set()
    for p in data['projects']:
        if not p.get('id') or p['id'] in ids: raise ValueError(f'Повтор или пустой id проекта: {p.get("id")}')
        ids.add(p['id'])
        if not (p.get('title') or '').strip(): raise ValueError('У проекта нет названия')
        site = p.get('site')
        if site:
            url = urllib.parse.urlsplit(site)
            if url.scheme not in ('http', 'https') or not url.netloc:
                raise ValueError(f'Проверьте ссылку проекта «{p["title"]}»')
    ho = data.get('heroOrder', [])
    if not isinstance(ho, list) or not all(isinstance(x, str) for x in ho):
        raise ValueError('Неверный формат порядка первого экрана')
    go = data.get('galleryOrder', {})
    if not isinstance(go, dict) or any(not isinstance(v, list) or not all(isinstance(x, str) for x in v) for v in go.values()):
        raise ValueError('Неверный формат порядка галереи')
    for p in data['projects']:
        mids = set()
        for m in p.get('media', []):
            if m['id'] in mids: raise ValueError(f'Повтор файла в проекте «{p["title"]}»')
            mids.add(m['id'])
            for k in ('src', 'thumb'):
                if '..' in m[k] or not m[k].startswith('assets/'): raise ValueError('Неверный путь к файлу')

def compile_works(data):
    projects, by_project = {}, {}
    for p in data['projects']:
        if not p.get('visible', True): continue
        c = p.get('case') or {}
        projects[p['id']] = {
            'title': nbsp(p['title']), 'client': nbsp(p.get('client', '')), 'year': p.get('year', ''),
            'cats': p.get('cats', []), 'services': p.get('services', []), 'text': nbsp(p.get('text', '')),
            'site': p.get('site', ''), 'brandColor': p.get('brandColor', '#2a2a2a'),
            'media': {m['id']: {k: m[k] for k in ('type', 'src', 'thumb', 'w', 'h', 'alt') if k in m} for m in p.get('media', [])},
            'case': None if not c.get('enabled') else {
                'cover': c.get('cover'), 'lead': nbsp(c.get('lead', '')),
                **({'layout': c['layout']} if c.get('layout') else {}),
                'blocks': [
                    {'type': 'text', 'title': nbsp(b.get('title', '')), 'text': nbsp(b.get('text', ''))} if b['type'] == 'text'
                    else {'type': 'media', 'cols': int(b.get('cols', 1)), 'items': b.get('items', [])}
                    for b in c.get('blocks', [])
                ],
            },
        }
        by_project[p['id']] = [dict(p=p['id'], id=f"{p['id']}-{m['id']}", **{k: m[k] for k in ('type', 'src', 'thumb', 'w', 'h') if k in m})
                               for m in p.get('media', []) if m.get('gallery', True)]
    works, order = [], [p['id'] for p in data['projects'] if p['id'] in by_project]
    while any(by_project[i] for i in order):
        for i in order:
            if by_project[i]: works.append(by_project[i].pop(0))
    js = '// Собирается автоматически из content/data.json — правьте через админку\n'
    js += 'window.CATEGORIES = ' + json.dumps(data.get('categories', []), ensure_ascii=False) + ';\n'
    js += 'window.PROJECTS = ' + json.dumps(projects, ensure_ascii=False) + ';\n'
    js += 'window.PROJECT_ORDER = ' + json.dumps(order, ensure_ascii=False) + ';\n'
    js += 'window.WORKS = ' + json.dumps(works, ensure_ascii=False) + ';\n'
    # Ручной порядок картинок для каждой категории (из раздела «Порядок в галерее»)
    cats_of = {pid: set(projects[pid]['cats']) for pid in projects}
    gallery_order = {}
    for cat, ids in (data.get('galleryOrder') or {}).items():
        valid = {w['id'] for w in works if cat == 'all' or cat in cats_of.get(w['p'], ())}
        clean = [i for i in ids if i in valid]
        if clean: gallery_order[cat] = clean
    js += 'window.GALLERY_ORDER = ' + json.dumps(gallery_order, ensure_ascii=False) + ';\n'
    # Лента первого экрана: отмеченные «На первом экране» (по порядку проектов), максимум 4
    hero = []
    for p in data['projects']:
        if not p.get('visible', True): continue
        for m in p.get('media', []):
            if m.get('hero'):
                hero.append(dict(id=f"{p['id']}-{m['id']}", p=p['id'], title=nbsp(p['title']), **{k: m[k] for k in ('type', 'src', 'thumb', 'w', 'h') if k in m}))
    # Порядок, расставленный в разделе «Первый экран»
    hpos = {wid: i for i, wid in enumerate(data.get('heroOrder') or [])}
    hero.sort(key=lambda w: hpos.get(w['id'], len(hpos)))
    if not hero:  # ничего не отмечено — берём по одной картинке из первых проектов
        seen = set()
        for w in works:
            if w['p'] in seen or w.get('type') == 'video': continue
            seen.add(w['p']); hero.append(dict(w, title=projects[w['p']]['title']))
    js += 'window.HERO = ' + json.dumps(hero[:4], ensure_ascii=False) + ';\n'
    if 'intro' in data:
        js += 'window.PORTFOLIO_INTRO = ' + json.dumps(nbsp(data['intro']), ensure_ascii=False) + ';\n'
    return js

def write_file(path, content):
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(content.encode('utf-8') if isinstance(content, str) else content)
    os.replace(tmp, path)

def prepare_covers(data, covers):
    projects = {p['id']: p for p in data['projects']}
    files = {}
    prefix = 'data:image/webp;base64,'
    for pid, cover in covers.items():
        w, h = cover['w'], cover['h']
        if pid not in projects or not all(type(n) is int and 1 <= n <= 1200 for n in (w, h)):
            raise ValueError('Неверные данные обложки')
        url = cover['url']
        if not url.startswith(prefix) or len(url) > 3 * 1024 * 1024:
            raise ValueError('Неверный формат или размер обложки')
        raw = base64.b64decode(url[len(prefix):], validate=True)
        if raw[:4] != b'RIFF' or raw[8:12] != b'WEBP':
            raise ValueError('Неверный формат обложки')
        path = f'{COVER_DIR}/{hashlib.sha256(raw).hexdigest()}.webp'
        files[path] = raw
        project = projects[pid]
        media = project.get('media', [])
        card = next((item for item in media if item['id'] == 'card-preview'), None)
        if card is None:
            card = {'id': 'card-preview', 'gallery': False, 'hero': False}
            media.append(card)
        card.update(type='image', src=path, thumb=path, w=w, h=h)
        project['media'] = media
    return files

def save(data, expected_revision, covers):
    validate(data)
    files = prepare_covers(data, covers)
    compiled = compile_works(data)
    with LOCK:
        if expected_revision != revision(load()):
            raise ValueError('Данные уже изменились в другом окне. Скопируйте свои правки и обновите страницу.')
        backups = os.path.join(ROOT, 'content', 'backups')
        os.makedirs(backups, exist_ok=True)
        shutil.copy(DATA, os.path.join(backups, time.strftime('data-%Y%m%d-%H%M%S.json')))
        for old in sorted(os.listdir(backups))[:-30]:
            os.remove(os.path.join(backups, old))
        for path, raw in files.items():
            dest = os.path.join(ROOT, path)
            if not os.path.exists(dest):
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                write_file(dest, raw)
        write_file(DATA, json.dumps(data, ensure_ascii=False, indent=2))
        write_file(WORKS_JS, compiled)

def refresh_works_urls(git):
    fingerprint = hashlib.sha256(Path(WORKS_JS).read_bytes()).hexdigest()[:16]
    source = re.compile(r'src="assets/js/works\.js(?:\?[^"]*)?"')
    target = f'src="assets/js/works.js?v={fingerprint}"'
    updates = {}
    for page in ('index.html', 'gallery.html', 'cases.html', 'case.html'):
        current = Path(ROOT, page).read_text(encoding='utf-8')
        committed = run(git + ['show', f'HEAD:{page}'])
        updated, count = source.subn(target, current)
        if count != 1 or updated != source.sub(target, committed):
            raise ValueError(f'В файле {page} есть отдельные правки. Сначала опубликуйте их.')
        if updated != committed:
            updates[page] = (current, updated)
    for page, (current, updated) in updates.items():
        if current != updated:
            write_file(os.path.join(ROOT, page), updated)
    return list(updates)

def publish():
    if not os.path.isdir(os.path.join(ROOT, '.git')):
        return {'ok': False, 'message': 'Для публикации нужна папка сайта, подключённая к GitHub.'}
    files = ['content/data.json', 'assets/js/works.js']
    git = ['git', '-C', ROOT]
    with LOCK:
        files.extend(refresh_works_urls(git))
        covers = sorted({item['src'] for p in load()['projects'] for item in p.get('media', [])
                         if COVER_PATH.fullmatch(item['src'])})
        if covers:
            run(git + ['add', '--', *covers])
        files.extend(covers)
        if run(git + ['status', '--porcelain', '--', *files]).strip():
            run(git + ['commit', '--only', '-m', 'Обновление портфолио через админку', '--', *files])
        run(git + ['push'])
    return {'ok': True}

# ---------------------------------------------------------------- HTTP
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, fmt, *args):
        # В журнал пишем только запросы к API и ошибки; первый аргумент бывает не строкой
        first = str(args[0]) if args else ''
        if '/api/' in first or fmt.startswith('code'):
            sys.stderr.write('  ' + (fmt % args) + '\n')

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_json(self, obj, code=200, etag=None):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        if etag is not None:
            self.send_header('ETag', etag)
        self.end_headers()
        self.wfile.write(body)

    def same_origin(self):
        o = self.headers.get('Origin')
        return o is None or o in (f'http://localhost:{PORT}', f'http://127.0.0.1:{PORT}')

    def read_body(self, limit=1024 * 1024 * 1024):
        n = int(self.headers.get('Content-Length') or 0)
        if n > limit: raise ValueError('Файл слишком большой')
        return n

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == '/api/data':
            data = load()
            return self.send_json(data, etag=revision(data))
        if u.path == '/api/status':
            return self.send_json({'git': os.path.isdir(os.path.join(ROOT, '.git')), 'version': SERVER_VERSION})
        if u.path in ('/admin', '/admin/'):
            self.path = '/admin/index.html'
        if any(seg in u.path for seg in ('/_originals', '/_trash', '/.git')):
            return self.send_error(404)
        return super().do_GET()

    def do_PUT(self):
        if not self.same_origin(): return self.send_error(403)
        if urllib.parse.urlparse(self.path).path != '/api/data': return self.send_error(404)
        try:
            n = self.read_body(20 * 1024 * 1024)
            body = json.loads(self.rfile.read(n).decode('utf-8'))
            data, covers = body.get('data', body), body.get('covers', {})
            save(data, self.headers.get('If-Match'), covers)
            self.send_json({'ok': True, 'data': data}, etag=revision(data))
        except Exception as e:
            self.send_json({'ok': False, 'message': str(e)}, 400)

    def do_POST(self):
        if not self.same_origin(): return self.send_error(403)
        u = urllib.parse.urlparse(self.path)
        try:
            if u.path == '/api/publish':
                return self.send_json(publish())
            return self.send_error(404)
        except Exception as e:
            return self.send_json({'ok': False, 'message': str(e)}, 400)

def main():
    if not os.path.exists(WORKS_JS) or os.path.getmtime(WORKS_JS) < os.path.getmtime(DATA):
        write_file(WORKS_JS, compile_works(load()))
    global PORT
    srv = None
    for port in range(PORT, PORT + 10):
        try:
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)
            PORT = port
            break
        except OSError:
            # Адрес занят. Если это уже запущенная админка — просто открываем её.
            try:
                import urllib.request
                with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/status', timeout=1) as r:
                    if r.status == 200:
                        url = f'http://localhost:{port}/admin/'
                        print(f'\n  Админка уже запущена — открываю {url}\n  Это окно можно закрыть.\n')
                        webbrowser.open(url)
                        return
            except Exception:
                pass
    if srv is None:
        print('Не получилось запустить админку: порты 8800–8809 заняты.'); sys.exit(1)
    url = f'http://localhost:{PORT}/admin/'
    print(f'\n  Админка: {url}\n  Сайт:    http://localhost:{PORT}/\n\n  Чтобы остановить — закрой это окно или нажми Ctrl+C.\n')
    if '--no-browser' not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try: srv.serve_forever()
    except KeyboardInterrupt: pass

if __name__ == '__main__':
    main()
