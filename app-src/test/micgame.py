from playwright.sync_api import sync_playwright
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:23},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:2,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'mic'}}));"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/tower/test/cscale.wav%noloop'])
    ctx = b.new_context(viewport={'width':1280,'height':900}); ctx.grant_permissions(['microphone']); pg = ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file:///home/claude/tower/dist/tonleiter.html'); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='climb'"); pg.wait_for_timeout(500); pg.click('#gtype button[data-v=scale]'); pg.wait_for_timeout(300)
    pg.click('#ggo'); pg.evaluate("window.Tonleiter.Input.startMic()"); pg.wait_for_timeout(9500)
    m = pg.query_selector('.modal .mbox'); print('RESULT:', m.inner_text().replace('\n',' ')[:200] if m else 'no result', '| heard expected now:', pg.evaluate('window.Tonleiter.Input.expected'))
    pg.screenshot(path='test/g-mic.png'); print('ERRORS', errs); b.close()
