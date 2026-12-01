import json
from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
errs=[]
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:44},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:2,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'keys'}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':900})
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(400)
    # every floor: breakdown + practice render
    summary=[]
    for n in range(1,45):
        pg.evaluate(f"location.hash='floor-{n}-breakdown'"); pg.wait_for_timeout(120)
        hard = pg.evaluate("[...document.querySelectorAll('.hard li b')].map(x=>x.textContent).join(',')")
        pos = pg.evaluate("[...document.querySelectorAll('.hand p')].map(x=>x.textContent).join(' | ')")
        pg.evaluate(f"location.hash='floor-{n}-practice'"); pg.wait_for_timeout(150)
        info = pg.evaluate("(()=>{const svg=document.querySelector('#pscore svg'); return {svg:!!svg, notes: document.querySelectorAll('#pscore .abcjs-note').length}})()")
        summary.append((n, info['notes'], hard, pos[:90]))
    for s in summary: print(s)
    print('ERRORS:', errs[:10])
    b.close()
