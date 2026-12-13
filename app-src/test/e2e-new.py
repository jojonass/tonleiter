"""E2E for the music rooms, Staff Runner and Stats. Serves site/ and drives it with keyboard-equivalent input."""
import json, random, subprocess, time, sys, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'test' / 'shots'; OUT.mkdir(exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd=ROOT / 'site', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
URL = 'http://localhost:8765/'


def seed(history):
    random.seed(4)
    days, runs, notes = {}, [], {}
    import datetime
    today = datetime.date.today()
    floors = {}
    if history:
        for i in range(26):
            d = today - datetime.timedelta(days=i)
            if random.random() < 0.78:
                days[d.isoformat()] = {'xp': random.randint(20, 90), 'min': round(random.uniform(6, 24), 1), 'runs': random.randint(1, 6)}
        ids = ['f1', 'f2', 'f3', 'f4', 'f5']
        for i in range(30):
            d = (today - datetime.timedelta(days=29 - i)).isoformat()
            k = 'wait' if i % 3 else 'play'
            acc = min(100, int(62 + i * 1.1 + random.randint(-6, 6))) if k == 'wait' else min(100, int(55 + i * 1.2 + random.randint(-8, 8)))
            runs.append({'t': 0, 'd': d, 'k': k, 'id': 'x', 'n': 1, 'lib': False, 'acc': acc, 'tempo': 0.7 if k == 'play' else 1, 'full': True, 'stars': 1, 'earn': 0})
        for m in range(48, 80):
            if m % 12 in (1, 3, 6, 8, 10) and random.random() < 0.5: continue
            t = random.randint(3, 30); miss = int(t * random.choice([0, 0, 0.05, 0.1, 0.2, 0.35, 0.5]))
            notes[str(m)] = [t - miss, miss]
        for n in range(1, 9):
            floors['w1f%d' % n] = {}
    return {'xp': 640 if history else 0, 'onboarded': True, 'floors': {}, 'days': days, 'drills': {}, 'custom': [], 'log': {'runs': runs, 'notes': notes},
            'settings': {'input': 'keys', 'gate': 0.0025, 'a4': 440, 'latency': 0.01, 'lenient': True, 'vol': 0.0, 'met': 0.0, 'accompany': False, 'labels': True}}


errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto(URL)
    pg.evaluate('s => localStorage.setItem("tonleiter.v1", JSON.stringify(s))', seed(False))
    pg.goto(URL + '#tower'); pg.reload(); pg.wait_for_timeout(600)
    print('tower rooms:', pg.locator('.room').count(), 'open rooms:', pg.locator('.room:not(.locked)').count())
    pg.screenshot(path=str(OUT / 'n-tower.png'))
    pg.goto(URL + '#pieces'); pg.wait_for_timeout(500)
    print('pieces:', pg.locator('.card.piece').count(), 'open:', pg.locator('.card.piece:not(.locked)').count())
    pg.screenshot(path=str(OUT / 'n-pieces.png'), full_page=True)
    # play Mary Had a Little Lamb in wait mode, both hands
    pg.goto(URL + '#floor-200-practice'); pg.wait_for_timeout(900)
    pg.click('#pgo'); pg.wait_for_timeout(300)
    n = pg.evaluate('''async () => { const T = window.Tonleiter, s = T._sess; let k = 0;
        for (const st of s.steps) { for (const nn of st.act) { T.Input.noteOn(nn.midi, 'keys'); k++; } await new Promise(r => setTimeout(r, 70)); }
        return k; }''')
    pg.wait_for_timeout(700)
    modal = pg.locator('.modal').inner_text() if pg.locator('.modal').count() else 'NO MODAL'
    print('mary notes sent', n, '| result:', modal.replace('\n', ' ')[:160])
    pg.screenshot(path=str(OUT / 'n-mary-result.png'))
    if pg.locator('.modal [data-a]').count(): pg.locator('.modal [data-a=close], .modal [data-a=room]').first.click()
    # breakdown of a converted piece (open everything first)
    pg.evaluate('() => { window.Tonleiter.S.settings.allPieces = true; window.Tonleiter.save(); }')
    pid = pg.evaluate('() => window.Tonleiter.LIBRARY.find(p => p.id === "lib-mel").n')
    pg.goto(URL + f'#floor-{pid}-breakdown'); pg.wait_for_timeout(1200)
    pg.screenshot(path=str(OUT / 'n-melody-breakdown.png'))
    pg.goto(URL + f'#floor-{pid}-practice'); pg.wait_for_timeout(1200)
    pg.screenshot(path=str(OUT / 'n-melody-practice.png'))
    # games hub + runner
    pg.goto(URL + '#drills'); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / 'n-games.png'))
    pg.goto(URL + '#runner'); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / 'n-runner-menu.png'), full_page=True)
    for lvl in ['c-treble', 'keys-sharp']:
        pg.goto(URL + '#runner-' + lvl); pg.wait_for_timeout(700)
        pg.click('#rgo'); pg.wait_for_timeout(2600 + 5200)
        pg.screenshot(path=str(OUT / f'n-runner-{lvl}-flow.png'))
        shot = False; played = 0; wrong = 0
        for i in range(400):
            if pg.locator('.modal').count(): break
            m = pg.evaluate('() => window.Tonleiter._runner.target()')
            if m:
                if played == 3 and wrong == 0:
                    pg.evaluate('m => window.Tonleiter.Input.noteOn(m + 1, "keys")', m); wrong += 1
                    if not shot: pg.wait_for_timeout(120); pg.screenshot(path=str(OUT / f'n-runner-{lvl}.png')); shot = True
                else:
                    pg.evaluate('m => window.Tonleiter.Input.noteOn(m, "keys")', m); played += 1
            pg.wait_for_timeout(260 if lvl == 'c-treble' else 160)
        res = pg.locator('.modal').inner_text().replace('\n', ' ') if pg.locator('.modal').count() else 'NO RESULT'
        print('runner', lvl, 'played', played, '|', res[:200])
        pg.screenshot(path=str(OUT / f'n-runner-{lvl}-result.png'))
        if pg.locator('.modal [data-a=levels]').count(): pg.locator('.modal [data-a=levels]').click()
    # stats: real data from the runs above
    pg.goto(URL + '#stats'); pg.wait_for_timeout(700)
    pg.screenshot(path=str(OUT / 'n-stats-fresh.png'), full_page=True)
    # stats with a month of history (synthetic, for the screenshot only)
    pg.evaluate('s => localStorage.setItem("tonleiter.v1", JSON.stringify(s))', seed(True))
    pg.goto(URL + '#stats'); pg.reload(); pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / 'n-stats.png'), full_page=True)
    # hover a bar and the accuracy chart
    bars = pg.locator('#cmin .hit')
    bars.nth(27).hover(); pg.wait_for_timeout(150); pg.screenshot(path=str(OUT / 'n-stats-tip.png'), clip={'x': 0, 'y': 300, 'width': 1280, 'height': 400})
    print('tip:', pg.locator('.ttip').inner_text().replace('\n', ' | '))
    pg.locator('#cacc .hit').hover(position={'x': 300, 'y': 80}); pg.wait_for_timeout(150)
    print('acc tip:', pg.locator('.ttip').inner_text().replace('\n', ' | '))
    pg.emulate_media(color_scheme='dark'); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / 'n-stats-dark.png'), full_page=True)
    pg.emulate_media(color_scheme='light')
    # mobile
    mob = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page()
    mob.on('pageerror', lambda e: errors.append('MOBILE PAGEERROR ' + str(e)))
    mob.goto(URL); mob.evaluate('s => localStorage.setItem("tonleiter.v1", JSON.stringify(s))', seed(True)); mob.goto(URL + '#runner-c-treble'); mob.reload(); mob.wait_for_timeout(800)
    mob.click('#rgo'); mob.wait_for_timeout(4200); mob.screenshot(path=str(OUT / 'n-mobile-runner.png'))
    mob.goto(URL + '#stats'); mob.wait_for_timeout(700); mob.screenshot(path=str(OUT / 'n-mobile-stats.png'), full_page=True)
    mob.goto(URL + '#pieces'); mob.wait_for_timeout(500); mob.screenshot(path=str(OUT / 'n-mobile-pieces.png'))
    b.close()
srv.terminate()
print('errors:', [e for e in errors if 'favicon' not in e][:10])
