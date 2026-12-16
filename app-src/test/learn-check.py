"""Every Learn tab: the example staff renders without abcjs warnings, the piece's notes are shown, tapping a note plays it."""
import subprocess, sys, time, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'test' / 'shots'; OUT.mkdir(exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8771'], cwd=ROOT / 'site', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.6)
URL = 'http://localhost:8771/'
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '403' not in m.text else None)
    pg.goto(URL)
    ids = pg.evaluate('() => window.Tonleiter.FLOORS.map(f => f.id)')
    st = {'xp': 0, 'onboarded': True, 'floors': {i: {'quiz': True, 'stars': 0, 'best': {}, 'review': None, 'bars': {}} for i in ids}, 'days': {}, 'drills': {}, 'custom': [], 'settings': {'input': 'keys', 'vol': 0, 'met': 0, 'labels': True}}
    pg.evaluate('s => localStorage.setItem("tonleiter.v1", JSON.stringify(s))', st); pg.reload(); pg.wait_for_timeout(400)
    warn = pg.evaluate('''() => { const T = window.Tonleiter, out = []; const d = document.createElement('div'); document.body.appendChild(d);
        for (const f of T.FLOORS) { if (!f.concept.staff) continue; const vo = ABCJS.renderAbc(d, f.concept.staff, {})[0]; if (vo.warnings) out.push('F' + f.n + ': ' + vo.warnings.map(w => w.replace(/<[^>]+>/g, '')).join(' | ')); }
        d.remove(); return out; }''')
    print('abcjs warnings in example staffs:', warn or 'none')
    bad = []
    for n in range(1, 49):
        pg.goto(URL + f'#floor-{n}-learn'); pg.wait_for_timeout(250)
        r = pg.evaluate('''() => ({ ex: !!document.querySelector('#lstaff svg'), exNotes: document.querySelectorAll('#lstaff .abcjs-note').length,
            lyr: document.querySelectorAll('#lstaff .abcjs-lyric').length, rh: document.querySelectorAll('#lnr .abcjs-note').length, lh: document.querySelectorAll('#lnl .abcjs-note').length,
            kb: document.querySelectorAll('#lkb .hint').length })''')
        if not r['ex'] and n not in (24, 28, 48): bad.append((n, 'no example staff'))
        if r['rh'] + r['lh'] == 0: bad.append((n, 'no piece notes'))
        if n in (1, 2, 13, 25, 38):
            pg.screenshot(path=str(OUT / f'learn-{n}.png'), full_page=True)
        if n <= 3: print('F%d' % n, r)
    print('problems:', bad or 'none')
    # tap the first note of floor 1's example staff
    pg.goto(URL + '#floor-1-learn'); pg.wait_for_timeout(400)
    pg.locator('#lstaff .abcjs-note').nth(2).click(); pg.wait_for_timeout(150)
    print('after tapping 3rd note:', pg.locator('#lheard').inner_text())
    b.close()
srv.terminate()
print('errors:', errs[:6])
