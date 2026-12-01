import json, sys, time
from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':900})
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.screenshot(path='test/shot-onboard.png')
    pg.click('.modal .choice button[data-v="keys"]'); pg.wait_for_timeout(300)
    pg.screenshot(path='test/shot-tower.png')
    pg.goto(URL+'#floor-1'); pg.wait_for_timeout(500); pg.screenshot(path='test/shot-learn.png')
    pg.click('.tabs button[data-t="check"]'); pg.wait_for_timeout(300); pg.screenshot(path='test/shot-check.png')
    pg.click('.tabs button[data-t="breakdown"]'); pg.wait_for_timeout(500); pg.screenshot(path='test/shot-breakdown.png', full_page=True)
    pg.click('.tabs button[data-t="practice"]'); pg.wait_for_timeout(600); pg.screenshot(path='test/shot-practice.png')
    print('\n'.join(errs[:20]) or 'no console errors')
    b.close()
