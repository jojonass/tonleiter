"""Browser end-to-end: Chrome's fake microphone plays a rendered piano WAV into wait mode.
Usage: python3 test/micwait.py <wav> <floor> <seconds>"""
import sys, json
from playwright.sync_api import sync_playwright
import os
URL = os.environ.get('URL', 'file:///home/claude/tonleiter-repo/app-src/dist/tonleiter.html')
wav, floor, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:48},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:3,best:{}}])),custom:[],settings:{input:'mic',vol:0,gate:0.0025,a4:440,latency:0.01,lenient:true,met:0}}))"
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={wav}%noloop'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); ctx.grant_permissions(['microphone'])
    pg = ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '403' not in m.text else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate(f"location.hash='floor-{floor}-practice'"); pg.wait_for_timeout(600)
    pg.evaluate("window.EV=[]; window.BAD=[]; window.Tonleiter.Input.on(e => window.EV.push([e.kind, e.midi, +e.t.toFixed(3)])); (()=>{const P=window.Tonleiter.Piano.prototype, f0=P.flash; P.flash=function(m,c){ if(c==='bad') window.BAD.push(m); return f0.call(this,m,c); };})()")
    pg.click('#pmode button[data-v=wait]')
    pg.uncheck('#pmanual'); pg.uncheck('#pplay')
    ok = pg.evaluate("window.Tonleiter.Input.startMic()")
    pg.click('#pgo')
    print('mic:', ok, 'worklet:', pg.evaluate("!!(window.Tonleiter.Input.mic && window.Tonleiter.Input.mic.node && window.Tonleiter.Input.mic.node.port)"), 'sr:', pg.evaluate('window.Tonleiter.audio().sampleRate'))
    pg.wait_for_timeout(int(secs * 1000))
    modal = pg.query_selector('.modal .mbox')
    res = pg.evaluate('JSON.stringify(window.Tonleiter._sess && window.Tonleiter._sess.res)')
    print('RESULT:', modal.inner_text().replace('\n', ' ')[:160] if modal else 'no result — ' + pg.inner_text('#pmsg'))
    print('res:', res)
    ev = pg.evaluate('window.EV'); print('events:', len(ev), 'kinds:', {k: sum(1 for e in ev if e[0] == k) for k in set(e[0] for e in ev)})
    print('wrong flashes:', pg.evaluate('window.BAD'), '| heard chip:', pg.inner_text('#pheard') if pg.query_selector('#pheard') else '')
    print('tune learnt:', pg.evaluate('window.Tonleiter.Input.mic && window.Tonleiter.Input.mic.listener.tune'))
    print('ERRORS', errs[:5]); b.close()
