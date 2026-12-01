from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:900,onboarded:true,floors:Object.fromEntries(Array.from({length:44},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:2,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'keys'}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':1000}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    for n, k in [(42, 14), (44, 40)]:
        pg.evaluate(f"location.hash='floor-{n}-practice'"); pg.wait_for_timeout(500)
        pg.click('#pgo'); pg.wait_for_timeout(100)
        pg.evaluate(f"""(async()=>{{const T=window.Tonleiter,s=T._sess; for(let i=0;i<{k};i++){{ for(const n of s.steps[i].act) T.Input.noteOn(n.midi,'keys'); await new Promise(r=>setTimeout(r,60)); }} T.Input.noteOn(30,'keys'); }})()"""); pg.wait_for_timeout(500)
        pg.screenshot(path=f'test/v-play-{n}.png')
        pg.click('#pgo'); pg.wait_for_timeout(200)
    print(errs); b.close()
