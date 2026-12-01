from playwright.sync_api import sync_playwright
URL='http://localhost:8765/'
SEED = """localStorage.setItem('tonleiter.v1', JSON.stringify({xp:1840,onboarded:true,floors:Object.fromEntries(Array.from({length:44},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:i<18,stars:i<17?(i%4===0?3:2):0,best:{},review:null,bars:{}}])),days:{'2026-11-28':{xp:1,min:14,runs:3},'2026-11-29':{xp:1,min:12,runs:3},'2026-11-30':{xp:1,min:16,runs:4},'2026-12-01':{xp:1,min:9,runs:2}},drills:{rush:31},custom:[],settings:{input:'mic',allClimbs:true},
 climb:{best:{'scale-C-maj-R-1':{score:5310,medal:3},'scale-G-maj-R-1':{score:4100,medal:2},'penta-D-maj-R-1':{score:2300,medal:3},'penta-F-maj-R-1':{score:2000,medal:1},'scale-A-harm-R-1':{score:3500,medal:2},'penta-E-min-R-1':{score:1500,medal:1}},daily:{'2026-11-30':true},badges:['first','clean','combo','gold'],last:null,bpm:{}}}));"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':860}, device_scale_factor=1)
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(700)
    pg.screenshot(path='docs/tower.png')
    pg.evaluate("location.hash='floor-24-breakdown'"); pg.wait_for_timeout(700); pg.screenshot(path='docs/breakdown.png')
    pg.evaluate("location.hash='floor-18-practice'"); pg.wait_for_timeout(700)
    pg.click('#pgo'); pg.wait_for_timeout(100)
    pg.evaluate("(async()=>{const T=window.Tonleiter,s=T._sess; for(let i=0;i<22;i++){ for(const n of s.steps[i].act) T.Input.noteOn(n.midi,'keys'); await new Promise(r=>setTimeout(r,50)); }})()"); pg.wait_for_timeout(1200)
    pg.evaluate("window.scrollTo(0,170)"); pg.wait_for_timeout(200); pg.screenshot(path='docs/practice.png'); pg.click('#pgo')
    # scale climb GIF frames: G major, right hand
    pg.evaluate("location.hash='climb'"); pg.wait_for_timeout(600)
    pg.click('#gtype button[data-v=scale]'); pg.wait_for_timeout(300)
    pg.click('#gkeys .kchip[data-k=G][data-q=maj]'); pg.wait_for_timeout(400)
    box = pg.query_selector('#game'); pg.evaluate("document.getElementById('game').scrollIntoView({block:'start'}); window.scrollBy(0,-70)"); pg.wait_for_timeout(300)
    pg.click('#ggo'); pg.wait_for_timeout(150)
    clip = box.bounding_box(); clip = {'x':clip['x'],'y':max(0,clip['y']),'width':clip['width'],'height':min(560, clip['height'])}
    f=0
    for k in range(15):
        exp = pg.evaluate("window.Tonleiter.Input.expected.slice()")
        if not exp: break
        if k == 9: pg.evaluate("window.Tonleiter.Input.noteOn(%d,'keys')" % (exp[0]+1)); pg.wait_for_timeout(120); pg.screenshot(path=f'/tmp/frames/f{f:03d}.png', clip=clip); f+=1; pg.wait_for_timeout(150)
        pg.evaluate(f"{exp}.forEach(m=>window.Tonleiter.Input.noteOn(m,'keys'))")
        for t in (90, 160):
            pg.wait_for_timeout(t); pg.screenshot(path=f'/tmp/frames/f{f:03d}.png', clip=clip); f+=1
        if k == 6: pg.screenshot(path='docs/climb.png', clip={'x':clip['x'],'y':clip['y'],'width':clip['width'],'height':clip['height']})
    for t in range(8):
        pg.wait_for_timeout(110); pg.screenshot(path=f'/tmp/frames/f{f:03d}.png', clip=clip); f+=1
    pg.screenshot(path='docs/climb-result.png')
    pg.click('.modal [data-a=close]'); pg.wait_for_timeout(200)
    pg.evaluate("window.scrollTo(0,0)"); pg.wait_for_timeout(200); pg.screenshot(path='docs/climb-page.png', full_page=False)
    m = b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); m.goto(URL); m.wait_for_timeout(600); m.screenshot(path='docs/mobile.png')
    print('frames', f); b.close()
