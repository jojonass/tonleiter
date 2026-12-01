import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page(); logs=[]
    pg.on('console', lambda m: logs.append(m.text)); pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)))
    pg.goto('file:///home/claude/tower/test/abccheck.html'); pg.wait_for_function('document.title==="done"', timeout=60000)
    rep = pg.evaluate('window.OUT'); bad=0
    for r in rep:
        flag = 'OK ' if not r['problems'] else 'BAD'
        if r['problems']: bad+=1
        print(f"{flag} F{r['n']:02d} {r['title'][:38]:38s} bars={r.get('bars')} notes={r.get('notes')} RH={r.get('firstRH','')} | LH={r.get('firstLH','')}")
        for pr in r['problems']: print('      ', pr)
    print('bad:', bad, 'logs:', logs[:5]); b.close()
