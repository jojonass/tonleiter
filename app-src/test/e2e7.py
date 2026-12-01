from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:44},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:2,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'keys'}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_timeout(400)
    pg.click('#pmode button[data-v=listen]'); pg.evaluate("document.getElementById('ptempo').value=1.2; document.getElementById('ptempo').dispatchEvent(new Event('input'))")
    pg.click('#pgo'); pg.wait_for_timeout(3000); print('listen status:', pg.inner_text('#pmsg'))
    pg.click('#pgo'); pg.wait_for_timeout(200)
    # chord drill: play the shown chord
    pg.evaluate("location.hash='drill-chord'"); pg.wait_for_timeout(300); pg.click('#cgo'); pg.wait_for_timeout(200)
    name = pg.inner_text('#cn'); exp = pg.evaluate("window.Tonleiter.Input.expected")
    pg.evaluate(f"{exp}.forEach(m=>window.Tonleiter.Input.noteOn(m,'keys'))"); pg.wait_for_timeout(900)
    print('chord drill:', name, '->', pg.inner_text('#cwhy'), '|', pg.inner_text('#cs'))
    # rhythm drill
    pg.evaluate("location.hash='drill-rhythm'"); pg.wait_for_timeout(300); pg.click('#tnew'); pg.click('#tgo'); pg.wait_for_timeout(3300)
    for i in range(4): pg.keyboard.press('Space'); pg.wait_for_timeout(740)
    pg.wait_for_timeout(1500); print('rhythm:', pg.inner_text('#twhy'))
    # ear drill
    pg.evaluate("location.hash='drill-ear'"); pg.wait_for_timeout(300); pg.click('#eplay'); pg.wait_for_timeout(300); pg.click('#eo .opt'); pg.wait_for_timeout(200); print('ear:', pg.inner_text('#ewhy')[:60], '|', pg.inner_text('#es'))
    print('ERRORS', errs[:5]); b.close()
