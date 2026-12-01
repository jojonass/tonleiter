import json, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
    pg = b.new_page()
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text))
    pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)))
    pg.goto('file:///home/claude/tower/test/probe2.html')
    pg.wait_for_function('document.title==="done"', timeout=10000)
    print(json.dumps(pg.evaluate('window.OUT'), indent=1)[:6000])
    print(logs)
    b.close()
