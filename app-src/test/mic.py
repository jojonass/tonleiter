import sys
from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
wav, floor, secs, hands = sys.argv[1], sys.argv[2], float(sys.argv[3]), (sys.argv[4] if len(sys.argv)>4 else 'both')
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:44},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:1,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'mic'}}));"
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-audio-capture=/home/claude/tower/{wav}%noloop'])
    ctx = b.new_context(viewport={'width':1280,'height':900}); ctx.grant_permissions(['microphone'])
    pg = ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate(f"location.hash='floor-{floor}-practice'"); pg.wait_for_timeout(500)
    pg.evaluate("window.HEARD=[]; window.BAD=[]; (()=>{const P=window.Tonleiter.Piano.prototype, f0=P.flash; P.flash=function(m,c){ if(c==='bad') window.BAD.push(window.Tonleiter.name(m)+'@'+window.Tonleiter.now().toFixed(2)); return f0.call(this,m,c);};})(); (()=>{const I=window.Tonleiter.Input, e0=I.emit; I.emit=ev=>{ const s=window.Tonleiter._sess; const st=s&&s.steps; window.HEARD.push(window.Tonleiter.name(ev.midi)+'@'+ev.t.toFixed(2)); e0(ev);} })()")
    if hands!='both': pg.click(f'#phand button[data-v={hands}]')
    pg.click('#pgo')   # user gesture → audio
    ok = pg.evaluate("window.Tonleiter.Input.startMic()")
    pg.wait_for_timeout(200)
    print('mic started:', ok, 'secure:', pg.evaluate('isSecureContext'), 'sr:', pg.evaluate('window.Tonleiter.audio().sampleRate'))
    pg.wait_for_timeout(int(secs*1000))
    modal = pg.query_selector('.modal .mbox')
    print('RESULT:', modal.inner_text().replace('\n',' ')[:200] if modal else 'no result yet — status: '+pg.inner_text('#pmsg'))
    print('heard:', ' '.join(pg.evaluate('window.HEARD'))[:900]); print('BAD:', pg.evaluate('window.BAD'))
    if not modal: print('session res', pg.evaluate('JSON.stringify(window.Tonleiter._sess && window.Tonleiter._sess.res)'))
    print('ERRORS', errs[:5]); b.close()
