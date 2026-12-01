from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:{f01:{quiz:true,stars:1,best:{},review:null,bars:{}}},days:{},drills:{},custom:[],settings:{input:'mic',met:0}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/tower/test/floor1play.wav%noloop'])
    ctx = b.new_context(viewport={'width':1280,'height':900}); ctx.grant_permissions(['microphone']); pg = ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_timeout(400)
    pg.click('#pmode button[data-v=play]'); pg.evaluate("document.getElementById('ptempo').value=1; document.getElementById('ptempo').dispatchEvent(new Event('input'))")
    pg.evaluate("document.getElementById('pmet').checked=false; document.getElementById('pmet').dispatchEvent(new Event('change'))")
    pg.evaluate("window.Tonleiter.audio()")
    pg.evaluate("window.Tonleiter.Input.startMic()"); M = pg.evaluate("window.Tonleiter.now()"); print("mic?", pg.evaluate("!!window.Tonleiter.Input.mic"))
    pg.evaluate(f"new Promise(r=>{{const w=()=>window.Tonleiter.now()>={M}+0.8?r():setTimeout(w,2); w();}})")
    pg.click('#pgo')
    pg.wait_for_timeout(100); print("errs", errs, pg.evaluate("JSON.stringify(Object.keys(window.Tonleiter._sess||{}))")); T0 = pg.evaluate("window.Tonleiter._sess.steps[0].at"); print('mic start', round(M,3), 'first step at', round(T0,3), 'file note at', round(M+4.0,3))
    pg.wait_for_timeout(27000)
    m = pg.query_selector('.modal .mbox'); print('RESULT:', m.inner_text().replace('\n',' ')[:260] if m else 'none')
    print('deltas ms:', [round(d*1000) for d in pg.evaluate("window.Tonleiter._sess.res.deltas")][:26])
    b.close()
