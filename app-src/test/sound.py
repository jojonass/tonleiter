"""Measures the sound that really reaches the speaker output, click after click, mic off and on."""
import subprocess, sys, time, pathlib, wave, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
sil='/tmp/sil.wav'
with wave.open(sil,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(b'\0\0'*48000*5)
srv = subprocess.Popen([sys.executable,'-m','http.server','8791'],cwd=os.environ.get('SITE',str(ROOT/'site')),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
TAP = """(() => { const con = AudioNode.prototype.connect, seen = new Map(); window.PK = () => { let m = 0; for (const [c, a] of seen) { if (c.state !== 'running') continue; const b = new Float32Array(a.fftSize); a.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); } return m; };
 AudioNode.prototype.connect = function (d) { if (d === this.context.destination) { let a = seen.get(this.context); if (!a) { a = this.context.createAnalyser(); a.fftSize = 8192; seen.set(this.context, a); con.call(a, d); } return con.call(this, a); } return con.apply(this, arguments); }; 
 const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.GUM = 0; navigator.mediaDevices.getUserMedia = c => { window.GUM++; return g(c); }; })()"""
SEED = "if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:{f01:{quiz:true,stars:0,best:{}}},custom:[],settings:{input:'mic',vol:0.8,met:0.5}}))}"
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); c or bad.append(m)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+sil])
    c=b.new_context(viewport={'width':1280,'height':1000}); c.grant_permissions(['microphone']); pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(TAP); pg.add_init_script(SEED)
    pg.goto('http://localhost:8791/#floor-1-learn'); pg.wait_for_selector('[data-m]'); pg.wait_for_timeout(500)
    def clicks(tag,n=8):
        ks=pg.locator('[data-m]:visible'); v=[]
        for i in range(n):
            ks.nth(i%5).click(position={'x':4,'y':60},force=True); pg.wait_for_timeout(150); v.append(round(pg.evaluate('PK()'),3)); pg.wait_for_timeout(1300)
        ok(min(v)>0.02,f'{tag}: output level per click {v}')
    clicks('mic off'); print('     mic opened by itself:',pg.evaluate('GUM'),'times'); ok(pg.evaluate('GUM')==0,'first click does not open the mic')
    if pg.evaluate("document.querySelector('#inpchip').textContent")=='Mic off':
        pg.evaluate("window.C=Tonleiter.audio()"); pg.click('#inpchip'); pg.wait_for_timeout(1000)
        ok(pg.evaluate("!!Tonleiter.Input.mic && Tonleiter.Input.mic.ctx!==Tonleiter.audio()"),'mic on, in its own engine'); clicks('mic on')
        pg.evaluate("navigator.mediaDevices.dispatchEvent(new Event('devicechange'))"); pg.click('#inpchip'); pg.wait_for_timeout(400); clicks('mic off again',4)
        ok(pg.evaluate("window.C===Tonleiter.audio()"),'sound engine never replaced')
        pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_selector('#pgo'); pg.click('#pmode button[data-v=wait]'); pg.check('#pplay'); pg.click('#pgo'); v=[]
        for i in range(8): pg.wait_for_timeout(150); v.append(round(pg.evaluate('PK()'),3)); pg.wait_for_timeout(900); pg.keyboard.press('ArrowRight')
        ok(min(v)>0.02,f'wait mode, 8 steps: {v}')
        pg.click('#pgo'); pg.click('#pmode button[data-v=play]'); pg.check('#pguide'); pg.click('#pgo'); pg.wait_for_timeout(3000); v=[]
        for i in range(20): pg.wait_for_timeout(250); v.append(pg.evaluate('PK()'))
        gap=max(len(g) for g in ''.join('x' if x>0.02 else '.' for x in v).split('x'))
        ok(gap<=4 and max(v[-6:])>0.1,f'play-along keeps sounding to the end; longest quiet gap {gap*0.25:.2f} s, levels {[round(x,2) for x in v]}')
    ok(not errs,f'no errors {errs[:2]}'); b.close()
finally: srv.terminate()
print('ALL OK' if not bad else 'FAILED'); sys.exit(bool(bad))
