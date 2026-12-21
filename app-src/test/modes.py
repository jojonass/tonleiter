"""The three practice modes: Listen lights exactly the sounding keys; Wait stays until the right key; Play-along must be matched."""
import subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent
srv=subprocess.Popen([sys.executable,'-m','http.server','8792'],cwd=ROOT/'site',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
SEED="localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:Object.fromEntries(Array.from({length:48},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:3,best:{}}])),custom:[],settings:{input:'keys',vol:0.8,met:0.5,labels:true}}))"
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); c or bad.append(m)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':1280,'height':1000}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8792/'); pg.evaluate(SEED)
    for fl in (1,42):
        pg.goto(f'http://localhost:8792/#floor-{fl}-practice'); pg.reload(); pg.wait_for_selector('#pgo')
        pg.evaluate("window.P=[];const T=Tonleiter,f=T.playNote;T.playNote=function(m,w,d){P.push([m,Math.max(w||0,T.now()),d]);return f.apply(this,arguments)}")
        pg.click('#pmode button[data-v=listen]'); pg.click('#pgo')
        r=pg.evaluate("""async()=>{let n=0,bad=[];const e=performance.now()+13000;while(performance.now()<e){await new Promise(requestAnimationFrame);const t=Tonleiter.now();
          const lit=[...document.querySelectorAll('#pkb .dn')].map(k=>+k.dataset.m).sort().join();
          const edge=P.some(x=>Math.abs(x[1]-t)<.07||Math.abs(x[1]+x[2]-t)<.12); if(edge)continue;
          const snd=[...new Set(P.filter(x=>x[1]<=t&&t<x[1]+x[2]).map(x=>x[0]))].sort().join(); n++; if(lit!==snd)bad.push([lit,snd]);}return [n,bad.length,bad.slice(0,3)]}""")
        ok(r[0]>100 and r[1]==0,f'floor {fl} listen: lit keys = sounding keys in {r[0]-r[1]}/{r[0]} frames {r[2]}')
        if fl==42: pg.screenshot(path='/tmp/listen.png')
        pg.click('#pgo')
    pg.goto('http://localhost:8792/#floor-1-practice'); pg.reload(); pg.wait_for_selector('#pgo')
    pg.click('#pmode button[data-v=wait]'); pg.click('#pgo'); pg.wait_for_timeout(2500); ok('step 1 ' in pg.inner_text('#pmsg'),'wait: stays on note 1')
    note="Tonleiter._sess.steps[%d].act.forEach(n=>Tonleiter.Input.noteOn(n.midi%s,'touch'))"
    pg.evaluate(note%(0,'+1')); pg.wait_for_timeout(300); ok('step 1 ' in pg.inner_text('#pmsg'),'wait: wrong note does not advance')
    for i in range(3): pg.evaluate(note%(i,'')); pg.wait_for_timeout(200)
    ok('step 4 ' in pg.inner_text('#pmsg'),'wait: right notes advance by themselves')
    pg.click('#pmode button[data-v=play]'); ok(pg.inner_text('#pgo')=='Start','switching mode stops the old one')
    pg.evaluate("document.querySelector('#ptempo').value=1.2;document.querySelector('#ptempo').dispatchEvent(new Event('input'))")
    def play(match):
        pg.click('#pgo'); pg.wait_for_timeout(100)
        if match: pg.evaluate("(()=>{const s=Tonleiter._sess;let i=0;const t=setInterval(()=>{if(!s.alive)return clearInterval(t);while(i<s.steps.length&&s.steps[i].at<=Tonleiter.now()){s.steps[i].act.forEach(n=>Tonleiter.Input.noteOn(n.midi,'touch'));i++}},5)})()")
        pg.wait_for_timeout(9000); pg.screenshot(path='/tmp/play.png'); pg.wait_for_function("!Tonleiter._sess.alive",timeout=90000); pg.wait_for_timeout(300)
        return pg.evaluate("Tonleiter._sess.res")
    r=play(False); ok(r['missed']==r['total'] and r['correct']==0,f"play-along, nothing played: {r['missed']}/{r['total']} missed · {pg.inner_text('#pmsg')}")
    r=play(True); ok(r['missed']==0 and r['correct']>.95*r['total'],f"play-along, matched: {r['correct']}/{r['total']}, missed {r['missed']}"); print('     ',pg.inner_text('.modal .mbox').replace('\n',' ')[:120] if pg.query_selector('.modal .mbox') else 'no result box')
    ok(not errs,f'no errors {errs[:2]}'); b.close()
finally: srv.terminate()
print('ALL OK' if not bad else 'FAILED')
