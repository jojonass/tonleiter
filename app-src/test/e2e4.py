from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
errs=[]
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:420,onboarded:true,floors:Object.fromEntries(Array.from({length:18},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:i<17?2:0,best:{},review:i==3?{due:'2026-11-30',ivl:2}:null,bars:{}}])),days:{'2026-11-30':{xp:20,min:12,runs:3},'2026-12-01':{xp:40,min:6,runs:2}},drills:{rush:23},custom:[],settings:{input:'keys'}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    for vp,tag in [({'width':1280,'height':900},'d'),({'width':390,'height':844},'m')]:
        pg = b.new_page(viewport=vp); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(500)
        pg.screenshot(path=f'test/v-{tag}-tower.png')
        for h in ['drills','drill-rush','drill-ear','drill-chord','drill-rhythm','syllabus','settings','floor-18','floor-18-check','floor-42-practice' if tag=='d' else 'floor-17-practice']:
            pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(350)
            if h in ('syllabus','settings','floor-18-check') or (tag=='m' and h.startswith('floor')): pg.screenshot(path=f'test/v-{tag}-{h}.png', full_page=(h!='floor-17-practice'))
        # note rush quick run with keys
        if tag=='d':
            pg.evaluate("location.hash='drill-rush'"); pg.wait_for_timeout(300); pg.click('#rgo'); pg.wait_for_timeout(300)
            pg.screenshot(path='test/v-d-rush.png')
        pg.close()
    print('ERRORS', errs[:10]); b.close()
