from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:120,onboarded:true,floors:Object.fromEntries(Array.from({length:23},(_,i)=>['f'+String(i+1).padStart(2,'0'),{quiz:true,stars:2,best:{},review:null,bars:{}}])),days:{},drills:{},custom:[],settings:{input:'keys'}}));"
CLIMB = """async (wrongAt) => { const T=window.Tonleiter; const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let k=0;
  while(!document.querySelector('.modal') && k<200){ const e=T.Input.expected.slice(); if(k===wrongAt){ T.Input.noteOn(e[0]+1,'keys'); await sleep(60);} if(k===6){ window.__mid=true; await sleep(400);} e.forEach(m=>T.Input.noteOn(m,'keys')); k++; await sleep(150);} return k; }"""
TEMPO = """async () => { const T=window.Tonleiter, s=T._climb.steps; const sleep=ms=>new Promise(r=>setTimeout(r,ms)); await sleep(30); let i=0; while(i<s.length){ if(T.now()>=s[i].at+0.01){ s[i].notes.forEach(n=>T.Input.noteOn(n.midi,'keys',s[i].at+0.01)); i++; } else await sleep(3);} return i; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':950}); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='climb'"); pg.wait_for_timeout(600); pg.screenshot(path='test/g-climb.png', full_page=True)
    # 1) C major scale RH, climb mode, one wrong note
    pg.click('#gtype button[data-v=scale]'); pg.wait_for_timeout(300)
    print('route:', pg.inner_text('.ghead h2'))
    pg.click('#ggo'); pg.wait_for_timeout(100)
    pg.evaluate("setTimeout(()=>{},0)")
    import threading
    k = pg.evaluate(CLIMB, 3); pg.wait_for_timeout(600)
    print('climb steps fed', k, '| modal:', pg.inner_text('.modal .mbox').replace('\n',' ')[:220])
    pg.screenshot(path='test/g-result.png')
    pg.click('.modal [data-a=close]'); pg.wait_for_timeout(200)
    # mid-game screenshot: start again and stop after a few notes
    pg.click('#ggo'); pg.wait_for_timeout(100)
    pg.evaluate("(async()=>{const T=window.Tonleiter; for(let k=0;k<5;k++){ T.Input.expected.slice().forEach(m=>T.Input.noteOn(m,'keys')); await new Promise(r=>setTimeout(r,120)); } T.Input.noteOn(61,'keys'); })()"); pg.wait_for_timeout(900)
    pg.screenshot(path='test/g-mid.png'); pg.click('#ggo'); pg.wait_for_timeout(200)
    # 2) tempo mode at 100 bpm, perfect timing
    pg.click('#gmode button[data-v=tempo]'); pg.wait_for_timeout(300)
    pg.evaluate("const r=document.getElementById('gbpm'); r.value=100; r.dispatchEvent(new Event('input'))")
    pg.click('#ggo'); n = pg.evaluate(TEMPO); pg.wait_for_timeout(1200)
    m = pg.query_selector('.modal .mbox'); print('tempo fed', n, '| modal:', m.inner_text().replace('\n',' ')[:260] if m else None)
    if m: pg.click('.modal [data-a=close]')
    # 3) daily + wheel + badges state
    pg.wait_for_timeout(300)
    print('state:', pg.evaluate("JSON.stringify(window.Tonleiter.S.climb)")[:400])
    pg.evaluate("location.hash='tower'"); pg.wait_for_timeout(300); pg.evaluate("location.hash='climb'"); pg.wait_for_timeout(500)
    pg.screenshot(path='test/g-climb2.png', full_page=True)
    print('ERRORS', errs[:5]); b.close()
