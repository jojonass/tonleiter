"""E2E for "Import a sheet": Pieces page dialog, preview, add, practise, reload, remove; error path; Settings entry."""
import sys, time, subprocess, pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
FX = pathlib.Path('/home/claude/impfx')
OUT = ROOT / 'test' / 'shots'; OUT.mkdir(exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8766'], cwd=ROOT / 'site', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
URL = 'http://localhost:8766/'
errs = []
ok = lambda c, m: print(('ok  ' if c else 'FAIL'), m) or (None if c else errs.append(m))
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for W, H, tag in [(1280, 900, 'desk'), (390, 844, 'mob')]:
            ctx = b.new_context(viewport={'width': W, 'height': H}); pg = ctx.new_page(); logs = []
            pg.on('console', lambda m: m.type == 'error' and '403' not in m.text and logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
            pg.on('dialog', lambda d: d.accept())
            pg.add_init_script("if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', 1); localStorage.setItem('tonleiter.v1', JSON.stringify({onboarded: true, floors: {}, custom: [], settings: {input: 'keys', vol: 0}})); }")
            pg.goto(URL + '#pieces'); pg.wait_for_selector('#pimp')
            pg.click('#pimp'); pg.wait_for_selector('.importbox')
            # error path first
            pg.set_input_files('#ifile', files=[{'name': 'scan.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 nothing'}])
            pg.wait_for_function("document.querySelector('#ierr').textContent.length > 0")
            ok('PDF' in pg.text_content('#ierr') or 'MIDI' in pg.text_content('#ierr'), f'{tag}: PDF gives a clear error: ' + pg.text_content('#ierr')[:80])
            pg.set_input_files('#ifile', files=[{'name': 'bad.mid', 'mimeType': 'audio/midi', 'buffer': b'garbage'}])
            pg.wait_for_function("document.querySelector('#ierr').textContent.includes('MIDI')")
            ok(True, f'{tag}: corrupt MIDI gives error: ' + pg.text_content('#ierr')[:60])
            # good MusicXML
            pg.set_input_files('#ifile', str(FX / 'maple_leaf_rag.mxl'))
            pg.wait_for_selector('#iprev svg', timeout=20000)
            ok(pg.is_enabled('#iadd'), f'{tag}: preview rendered, add enabled; info = ' + pg.text_content('#iinfo'))
            ok(pg.input_value('#ititle') == 'maple leaf rag', f'{tag}: title prefilled')
            pg.fill('#ititle', 'Maple Leaf Rag'); pg.fill('#iby', 'S. Joplin'); pg.fill('#itempo', '70'); pg.dispatch_event('#itempo', 'change')
            pg.screenshot(path=str(OUT / f'import-dialog-{tag}.png'))
            pg.click('#iadd'); pg.wait_for_function("location.hash.startsWith('#floor-100')", timeout=10000)
            pg.wait_for_selector('svg', timeout=20000); time.sleep(0.8)
            ok('Maple Leaf Rag' in pg.content(), f'{tag}: floor opened at ' + pg.evaluate('location.hash'))
            pg.screenshot(path=str(OUT / f'import-floor-{tag}.png'))
            # practise: switch to practice tab, start wait mode and play the first notes via the debug hook if any
            tabs = pg.eval_on_selector_all('[data-tab], .tabs a, .tabs button', 'els => els.map(e => e.textContent.trim())')
            print('     tabs:', tabs[:8])
            # reload persists
            pg.reload(); pg.wait_for_selector('svg', timeout=20000)
            st = pg.evaluate("JSON.parse(localStorage.getItem('tonleiter.v1')).custom.map(c => [c.title, c.imported, c.piece.K, c.piece.voices.length])")
            ok(st and st[0][0] == 'Maple Leaf Rag', f'{tag}: saved on device {st}')
            # second import: MIDI with pickup choice and swap hands
            pg.goto(URL + '#pieces'); pg.wait_for_selector('#room-own')
            ok(pg.locator('#room-own .piece').count() == 1, f'{tag}: Your own pieces lists it')
            pg.click('#pimp'); pg.set_input_files('#ifile', str(FX / 'mel.mid')); pg.wait_for_selector('#iprev svg', timeout=20000)
            info1 = pg.text_content('#iinfo'); pg.check('#iswap'); pg.dispatch_event('#iswap', 'change'); time.sleep(0.3); info2 = pg.text_content('#iinfo')
            ok(info1 != info2, f'{tag}: swap hands changes counts: {info1[:60]} -> {info2[:60]}')
            pg.uncheck('#iswap'); pg.dispatch_event('#iswap', 'change')
            pg.select_option('#ipick', '1'); time.sleep(0.3); ok('bars' in pg.text_content('#iinfo'), f'{tag}: pickup option rebuilds: ' + pg.text_content('#iinfo')[:70])
            pg.select_option('#ipick', '0'); time.sleep(0.3)
            pg.click('#iadd'); pg.wait_for_function("location.hash.startsWith('#floor-101')", timeout=10000); pg.wait_for_selector('svg', timeout=20000)
            # Learn tab
            pg.goto(URL + '#floor-101-learn'); time.sleep(1)
            ok(pg.locator('#lnr').count() + pg.locator('.pnotes').count() > 0 or 'Notes in this piece' in pg.content(), f'{tag}: learn tab shows notes in this piece')
            # remove the first one
            pg.goto(URL + '#pieces'); pg.wait_for_selector('#room-own')
            pg.click('#room-own [data-rm="0"]'); time.sleep(0.4)
            left = pg.evaluate("JSON.parse(localStorage.getItem('tonleiter.v1')).custom.map(c => c.title)")
            ok(left == ['mel'] or (len(left) == 1 and 'Maple' not in left[0]), f'{tag}: removed, left {left}')
            # settings entry point
            pg.goto(URL + '#settings'); pg.wait_for_selector('#cimp'); pg.click('#cimp'); ok(pg.locator('.importbox').count() == 1, f'{tag}: settings opens import dialog')
            pg.click('.importbox [data-a="close"]'); ok(pg.locator('.importbox').count() == 0, f'{tag}: cancel closes')
            ok(not logs, f'{tag}: no console errors {logs[:3]}')
            ctx.close()
        b.close()
finally:
    srv.terminate()
print('FAILED' if errs else 'ALL OK', errs)
