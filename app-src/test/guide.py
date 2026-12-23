"""Skip floors, stop the music, and the "what to practise" guide on every piece."""
import subprocess, sys, time, pathlib, json
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent; SHOT=sys.argv[1] if len(sys.argv)>1 else None
srv=subprocess.Popen([sys.executable,'-m','http.server','8796'],cwd=ROOT/'site',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U='http://localhost:8796/'
SEED="localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:{},custom:[],settings:{input:'keys',vol:0.8,met:0.5,labels:true}}))"
bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); c or bad.append(m)
METER="""()=>{const T=Tonleiter,c=T.audio();const an=c.createAnalyser();an.fftSize=2048;const oc=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(d,...a){if(this instanceof DynamicsCompressorNode||(d===c.destination))oc.call(this,an);return oc.call(this,d,...a)};
 // tap every note's own gain
 const pn=T.playNote;window.RMS=()=>{const f=new Float32Array(2048);an.getFloatTimeDomainData(f);return Math.sqrt(f.reduce((a,x)=>a+x*x,0)/2048)};
 AudioNode.prototype.connect=function(d,...a){if(this instanceof GainNode&&d instanceof GainNode)oc.call(this,an);return oc.call(this,d,...a)};
 window.PEAK=async ms=>{let m=0;const e=performance.now()+ms;while(performance.now()<e){m=Math.max(m,RMS());await new Promise(r=>setTimeout(r,20))}return m}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required']); pg=b.new_page(viewport={'width':1280,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.route('**/fonts.g*/**',lambda r:r.abort())
    shot=lambda n,full=False: SHOT and pg.screenshot(path=f'{SHOT}/{n}.png',full_page=full)
    pg.goto(U); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('.floor')
    # ---- skipping ----
    ok(pg.locator('.floor').count()==48 and pg.locator('.floor[href]').count()==48,'every floor in the tower can be clicked')
    shot('tower')
    pg.evaluate("location.hash='floor-20'"); pg.wait_for_selector('.skipbar'); ok('Skip to Floor 20' in pg.inner_text('.skipbar') and pg.locator('#lnext').count()==1,'a floor far ahead opens and offers the skip')
    ok(pg.evaluate("Object.values(Tonleiter.S.floors).filter(x=>x.skipped).length")==0,'just looking does not skip anything'); shot('ahead')
    pg.click('.skipbar [data-skip]'); pg.wait_for_timeout(200); ok(pg.evaluate("Object.values(Tonleiter.S.floors).filter(x=>x.skipped).length")==19 and 'Undo' in pg.inner_text('.skipbar'),'skip to 20 marks floors 1-19')
    pg.evaluate("location.hash='tower'"); pg.wait_for_selector('.hero'); ok('Floor 20' in pg.inner_text('.hero h1') and pg.locator('.floor.skipped').count()==19 and '0\nof 48' in pg.inner_text('.hero .kpis'),'tower: on floor 20, 19 skipped, 0 counted as cleared'); shot('tower-skipped')
    pg.click('.hero [data-undo]'); pg.wait_for_timeout(200); ok('Floor 1:' in pg.inner_text('.hero h1'),'undo goes back to floor 1')
    pg.click('.hero [data-skip]'); pg.wait_for_timeout(200); ok(pg.evaluate('location.hash')=='#floor-2','"Skip this floor" goes to floor 2')
    pg.evaluate("location.hash='floor-1'"); pg.wait_for_selector('#unskip'); pg.click('#unskip'); pg.evaluate("location.hash='tower'"); pg.wait_for_selector('.hero'); ok('Floor 1:' in pg.inner_text('.hero h1'),'a skipped floor can be put back')
    pg.reload(); pg.wait_for_selector('.hero'); pg.select_option('#jump','30'); pg.wait_for_selector('.skipbar'); ok(pg.evaluate('location.hash')=='#floor-30','floor picker opens floor 30')
    # ---- stopping ----
    for mode in ('listen','play'):
        for how in ('#pgo','#stopchip','Escape','leave'):
            pg.evaluate("location.hash='floor-42-practice'"); pg.wait_for_selector('#pgo'); pg.evaluate("window.RMS||("+METER+")()")
            pg.click(f'#pmode button[data-v={mode}]')
            if mode=='play' and not pg.is_checked('#pguide'): pg.check('#pguide')
            pg.click('#pgo'); pg.wait_for_timeout(2600); a=pg.evaluate('PEAK(700)'); vis=pg.is_visible('#stopchip')
            if how=='#stopchip' and mode=='listen': shot('playing')
            if how=='Escape': pg.keyboard.press('Escape')
            elif how=='leave': pg.evaluate("location.hash='tower'")
            else: pg.click(how)
            pg.wait_for_timeout(200); z=pg.evaluate('PEAK(1500)')
            ok(a>0.01 and z<1e-4 and vis,f'{mode}: stop with {how}: level {a:.3f} -> {z:.6f}')
            if how!='leave': ok(pg.inner_text('#pgo')=='Start','   button back to Start')
    pg.wait_for_timeout(300); ok(not pg.is_visible('#stopchip'),'stop button hides when it is quiet')
    pg.evaluate("location.hash='floor-3-learn'"); pg.wait_for_selector('#lplay'); pg.click('#lplay'); pg.wait_for_timeout(700); t=pg.inner_text('#lplay'); a=pg.evaluate('PEAK(300)'); pg.click('#lplay'); pg.wait_for_timeout(250); z=pg.evaluate('PEAK(1200)'); ok(t=='Stop' and a>0.01 and z<1e-4,f'"Hear it" becomes Stop and stops ({a:.3f} -> {z:.6f})')
    # ---- the guide, every piece ----
    R=pg.evaluate("""()=>{const T=Tonleiter,out=[],d=document.createElement('div');d.style.width='900px';document.body.append(d);
      for(const [n,p] of T.FLOORS.map(f=>[f.n,f.piece]).concat(T.LIBRARY.map(p=>[p.n,p]))){const sc=new T.Score(d,p).render(),g=T.guide(sc,p),e=[];
        // sections cover every bar once
        let nx=0;g.secs.forEach(s=>{if(s.a!==nx)e.push('gap at '+s.a);nx=s.b+1;if(s.b-s.a>5)e.push('long '+s.label)});if(nx!==sc.bars)e.push('end '+nx+' of '+sc.bars);
        for(const s of g.secs){if(!(s.start>=.39&&s.start<=.78))e.push('tempo '+s.start);
          for(const h of s.hands){const rows=s.pos[h];if(!rows.length)e.push('no position '+s.label+h);
            // every fingered note of the section is in a row of its bar
            const all=new Set(rows.flatMap(r=>r.items.flatMap(i=>i.keys.map(k=>k.f+':'+k.m))));
            sc.notes.filter(n=>n.hand===h&&n.mm>=s.a&&n.mm<=s.b&&n.fing).forEach(n=>{if(!all.has(n.fing+':'+n.midi))e.push('missing '+n.nm+' bar '+g.bl(n.mm))})}}
        // inside a position one finger never needs two keys more than a half step apart; no finger twice in one chord
        for(const h of g.hands)for(const q of g.pos[h]){const m={};q.notes.forEach(n=>{if(!n.fing)return;(m[n.fing]=m[n.fing]||[]).push(n.midi)});for(const f in m)if(Math.max(...m[f])-Math.min(...m[f])>2)e.push(h+' finger '+f+' on two keys, bar '+g.bl(q.mm));if(q.move&&(!q.move.txt||/undefined|null|NaN/.test(q.move.txt)))e.push('text '+q.move.txt)}
        const by={};sc.notes.forEach(n=>{const k=n.hand+Math.round(n.start*1e4);(by[k]=by[k]||[]).push(n)});for(const k in by){const u=[...new Map(by[k].map(n=>[n.midi,n.fing])).values()].filter(Boolean);if(new Set(u).size!==u.length)e.push('same finger twice '+k)}
        // printed fingers kept
        sc.notes.forEach(n=>{if(n.fingers.length===1&&by[n.hand+Math.round(n.start*1e4)].length===1&&n.fing!==n.fingers[0])e.push('printed finger changed '+n.nm)});
        // written note names match the pitch
        sc.notes.forEach(n=>{const x=n.nm.match(/^([A-G])(𝄫|♭|♯|𝄪)?(-?\\d+)$/);if(!x||12*(+x[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[x[1]]+({'𝄫':-2,'♭':-1,'♯':1,'𝄪':2}[x[2]]||0)!==n.midi)e.push('name '+n.nm+' vs '+n.midi)});
        out.push({n,t:p.title,goal:T.bpmTxt(p),start:T.bpm(p,g.start),secs:g.secs.map(s=>s.label.replace(/Bars? /,'')+':'+s.level[0]+(s.same!=null?'=':'')+T.bpm(p,s.start)).join(' '),moves:g.hands.map(h=>h+(g.pos[h].length-1)).join(' '),e:[...new Set(e)]})}
      d.remove();return out}""")
    for r in R:
        if SHOT: print('   ',r['n'],r['t'][:30],'|',r['goal'],'from',r['start'],'|',r['moves'],'|',r['secs'][:150])
        if r['e']: ok(False,f"{r['n']} {r['t']}: {r['e'][:5]} ({len(r['e'])})")
    ok(len(R)==73,f'guide built for {len(R)} pieces')
    # the bar numbers printed on the sheet are the ones the text uses
    x=pg.evaluate("""()=>{const T=Tonleiter,d=document.createElement('div');d.style.width='900px';document.body.append(d);const o=[];
      for(const p of T.FLOORS.map(f=>f.piece).concat(T.LIBRARY)){const sc=new T.Score(d,p).render(),g=T.guide(sc,p);const nums=[...d.querySelectorAll('.abcjs-bar-number')].map(e=>[+e.textContent.trim(),+((e.getAttribute('class')||'').match(/abcjs-mm(\\d+)/)||[])[1]]);
        const last=Math.max(...nums.map(x=>x[0]));if(last!==g.bl(sc.bars-1))o.push([p.title,last,g.bl(sc.bars-1)])}d.remove();return o}""")
    ok(not x,f'printed bar numbers match the text {x[:4]}')
    # every breakdown page opens, and every section opens
    pg.evaluate("Tonleiter.route")
    n=0
    for r in R:
        pg.evaluate(f"location.hash='floor-{r['n']}-breakdown'"); pg.wait_for_selector('.tempos'); pg.evaluate("document.querySelectorAll('details.sec').forEach(d=>d.open=true)"); pg.wait_for_timeout(30)
        x=pg.evaluate("({s:document.querySelectorAll('details.sec').length,k:document.querySelectorAll('.seckb .dn').length,bad:/undefined|NaN|null/.test(document.querySelector('#bd').innerText)})"); n+=x['s']>0 and x['k']>0 and not x['bad']
        if x['bad'] or not x['k']: ok(False,f"breakdown {r['n']} {x}")
    ok(n==73,f'breakdown page with tempo, bars and hand positions: {n}/73')
    # ---- a section, step by step ----
    pg.evaluate("location.hash='floor-42-breakdown'"); pg.wait_for_selector('#bnext'); pg.wait_for_timeout(200); shot('breakdown',True)
    lab=pg.inner_text('#bnext'); pg.click('#bnext'); pg.wait_for_selector('#pgo'); st=pg.evaluate("({h:document.querySelector('#phand .on').textContent,m:document.querySelector('#pmode .on').textContent,s:document.querySelector('#psec').selectedOptions[0].textContent})"); ok(st['h']=='Right' and st['m']=='Wait mode' and st['s'].split(' ·')[0] in lab,f'{lab} -> {st}')
    PLAY="async()=>{const s=Tonleiter._sess;for(let i=0;i<s.steps.length;i++){s.steps[i].act.forEach(n=>Tonleiter.Input.noteOn(n.midi,'touch'));await new Promise(r=>setTimeout(r,60))}}"
    seen=[]
    for want in ('left hand alone','together','in time'):
        pg.click('#pgo'); pg.wait_for_timeout(120); pg.wait_for_timeout(150) or (len(seen)==0 and shot('wait')); pg.evaluate(PLAY); pg.wait_for_selector('.modal [data-a=step]'); m=pg.inner_text('.modal'); nxt=pg.inner_text('.modal [data-a=step]'); ok('learned' in m and want in nxt,f'after a clean run: {nxt}'); 
        if want=='together': shot('result')
        pg.click('.modal [data-a=step]'); pg.wait_for_timeout(200)
    T0=pg.inner_text('#ptv'); AUTO="(()=>{const s=Tonleiter._sess;let i=0;const t=setInterval(()=>{if(!s.alive)return clearInterval(t);while(i<s.steps.length&&s.steps[i].at<=Tonleiter.now()){s.steps[i].act.forEach(n=>Tonleiter.Input.noteOn(n.midi,'touch'));i++}},5)})()"
    if pg.is_checked('#pguide'): pg.uncheck('#pguide')
    for i in range(3):
        pg.click('#pgo') if i==0 else pg.click('.modal [data-a=again]'); pg.wait_for_timeout(150); pg.evaluate(AUTO); pg.wait_for_selector('.modal [data-a]',timeout=60000); m=pg.inner_text('.modal .secmsg'); print('     ',m)
    ok('New tempo' in m,f'3 clean runs raise the tempo from {T0}')
    pg.click('.modal [data-a=step]'); pg.wait_for_timeout(200); ok(pg.inner_text('#ptv')!=T0,'practice now at '+pg.inner_text('#ptv')); shot('practice')
    ok(not errs,f'no page errors {errs[:3]}'); b.close()
finally: srv.terminate()
print('ALL OK' if not bad else f'FAILED {len(bad)}'); sys.exit(1 if bad else 0)
