"""Opens the site in a real browser and checks it.
Run:  pip install playwright && playwright install chromium && python tests/site_test.py"""
import functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.wasm': 'application/wasm'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
bad = []
def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name, '' if ok else info)
    if not ok: bad.append(name)

# code -> id of the explanation it must get
ERRORS = json.loads((ROOT / 'tests/errors.json').read_text('utf8'))

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={'width': 1280, 'height': 860})
    problems = []
    page.on('pageerror', lambda e: problems.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and problems.append(m.text))
    shot = lambda n, full=False: SHOTS and page.screenshot(path=str(SHOTS / f'{n}.png'), full_page=full)
    page.goto(URL); page.wait_for_selector('.note'); page.evaluate('document.fonts.ready'); shot('home', True)

    got = page.evaluate('''async (list) => { const {runPython} = await import('./js/python.js'); const {explain} = await import('./js/errors.js');
      const r = []; for (const [code] of list) { const x = await runPython(code); r.push(x.error ? explain(x.error, code).id : 'no error'); } return r }''', ERRORS)
    for (code, want), g in zip(ERRORS, got): check(f'explains {want}', g == want, f'{code!r} got {g}')

    lessons = page.evaluate("import('./js/lessons.js').then(m => m.LESSONS.map(l => ({start: l.start, solution: l.solution, answer: l.quiz.answer})))")
    for i, l in enumerate(lessons, 1):
        page.goto(URL + f'#lesson-{i}')
        page.locator('.lhead .no').wait_for()
        page.click('#example .run'); page.wait_for_selector('#example .out')
        for a in ['রহিম', '20']:
            if page.locator('#example form').count(): page.fill('#example input', a); page.click('#example form button'); page.wait_for_timeout(250)
        check(f'lesson {i} example runs', page.locator('#example .note').count() == 0 and page.locator('#example form').count() == 0)
        page.click('#task .check'); page.wait_for_selector('#task .result section')
        check(f'lesson {i} unfinished code is not accepted', page.locator('#task .good').count() == 0)
        page.fill('#task textarea', l['solution']); page.click('#task .check')
        page.wait_for_selector('#task .good, #task .note')
        page.wait_for_timeout(100)
        check(f'lesson {i} solution accepted', page.locator('#task .good').count() == 1, page.locator('#task .result').inner_text())
        page.click(f'.opts button >> nth={l["answer"]}')
        if i == 5: shot('lesson', True)
    page.goto(URL + '#mistakes'); shot('mistakes', True)
    check('mistakes are kept', page.locator('.errs article').count() > 0)

    page.goto(URL + '#practice')
    page.fill('#free textarea', 'while True:\n    x = 1'); page.click('#free .run')
    page.wait_for_selector('#free .note', timeout=15000)
    check('endless loop is stopped', '৫ সেকেন্ড' in page.inner_text('#free .note'))
    page.fill('#free textarea', 'print(1 + 1)'); page.click('#free .run'); page.wait_for_selector('#free .out pre', timeout=30000)
    check('works again after a stop', page.inner_text('#free .out pre').strip() == '2')
    page.fill('#free textarea', 'x = ৫\nprint(x)'); page.click('#free .run'); page.click('#free .apply'); page.wait_for_selector('#free .out pre')
    check('one-press fix', page.input_value('#free textarea').startswith('x = 5') and page.inner_text('#free .out pre').strip() == '5')
    page.fill('#free textarea', 'print("<img src=x onerror=alert(1)>")\n<b>'); page.click('#free .run'); page.wait_for_selector('#free .note')
    check('learner code is never treated as HTML', page.locator('#free .result img, #free .note b b').count() == 0)

    page.goto(URL + '#home'); page.click('#lang'); check('English version', 'Contents' in page.inner_text('.toc')); shot('home-en')
    left = [x for x in page.evaluate("[...document.querySelectorAll('h1,h2,h3,p,.btn,nav a')].map(e=>e.textContent)") if re.search('[ঀ-৿]', x)]
    check('no Bangla left in the English interface', not left, left)

    for theme, w in (('light', 360), ('dark', 390)):
        ctx = b.new_context(viewport={'width': w, 'height': 800}, color_scheme=theme, has_touch=True, is_mobile=True, device_scale_factor=2)
        m = ctx.new_page()
        for h in ('home', 'lesson-10', 'practice'):
            m.goto(URL + '#' + h); m.wait_for_selector('.pad'); m.wait_for_timeout(300)
            check(f'{h} fits a {w}px phone', m.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            if SHOTS: m.screenshot(path=str(SHOTS / f'phone-{theme}-{h}.png'))
    check('no script errors', not problems, problems)
    ctx = b.new_context(); o = ctx.new_page(); o.goto(URL)
    o.evaluate('navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise(r => navigator.serviceWorker.oncontrollerchange = r)).then(() => 1)')
    o.goto(URL + '#practice'); o.click('#free .run'); o.wait_for_selector('#free .out', timeout=30000)
    o.wait_for_function("caches.open('kodpath-1').then(c => c.keys()).then(k => k.filter(r => r.url.includes('pyodide')).length >= 5)", timeout=30000)
    ctx.set_offline(True); srv.shutdown(); srv.server_close(); o.reload()
    o.fill('#free textarea', 'print(6 * 7)'); o.click('#free .run')
    o.wait_for_selector('#free .out pre', timeout=30000)
    check('works without internet after the first visit', o.inner_text('#free .out pre').strip() == '42')
print('\nAll good' if not bad else f'\n{len(bad)} failed'); sys.exit(bool(bad))
