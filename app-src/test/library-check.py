from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page(); logs = []
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.goto('file:///home/claude/tonleiter-repo/app-src/test/library-check.html'); pg.wait_for_function('document.title==="done"', timeout=120000)
    bad = 0
    for r in pg.evaluate('window.OUT'):
        ok = not r['problems']
        bad += not ok
        tag = 'OK ' if ok else 'BAD'
        ver = ' verified' if r.get('verified') else ''
        print(f"{tag} W{r['w']} {r['id']:18s} bars={r.get('bars')} notes={r.get('notes')} R={r.get('range',{}).get('R')} L={r.get('range',{}).get('L')}{ver} | {r.get('first','')}")
        for pr in r['problems']: print('     !', pr)
        for w in r['warn'][:6]: print('     ~', w)
    print('bad:', bad, 'logs:', logs[:5])
    b.close()
    sys.exit(1 if bad else 0)
