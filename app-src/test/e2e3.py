from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
errs=[]
SEED = "localStorage.setItem('tonleiter.v1', JSON.stringify({xp:0,onboarded:true,floors:{f01:{quiz:true,stars:0,best:{},review:null,bars:{}}},days:{},drills:{},custom:[],settings:{input:'keys'}}));"
FEED_WAIT = """async (wrong) => { const T=window.Tonleiter, s=T._sess; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  for (let k=0;k<s.steps.length;k++){ if(wrong && k===3){ T.Input.noteOn(61,'keys'); await sleep(30);} for(const n of s.steps[k].act){ T.Input.noteOn(n.midi,'keys'); } await sleep(70);} return s.steps.length; }"""
FEED_PLAY = """async (late) => { const T=window.Tonleiter, s=T._sess; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  await sleep(50); let k=0; while(k<s.steps.length){ const st=s.steps[k]; if(T.now()>=st.at+late){ for(const n of st.act) T.Input.noteOn(n.midi,'keys', st.at+late); k++; } else await sleep(3);} return k; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width':1280,'height':900})
    pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_timeout(400)
    # 1) wait mode with one wrong note
    pg.click('#pgo'); pg.wait_for_timeout(100)
    n = pg.evaluate(FEED_WAIT, True); pg.wait_for_timeout(400)
    print('wait steps', n, '| modal:', pg.inner_text('.modal .mbox')[:160].replace('\n',' '))
    pg.screenshot(path='test/shot-result.png')
    pg.click('.modal [data-a]'); pg.wait_for_timeout(300)
    st = pg.evaluate("JSON.stringify(window.Tonleiter.S.floors.f01)"); print('f01 state', st)
    print('floor2 unlocked?', pg.evaluate("location.hash"), )
    # 2) play-along at 120% with accurate timing
    pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_timeout(300)
    pg.click('#pmode button[data-v=play]'); pg.evaluate("document.getElementById('ptempo').value=1.2; document.getElementById('ptempo').dispatchEvent(new Event('input'))")
    pg.click('#pgo'); k = pg.evaluate(FEED_PLAY, 0.015); pg.wait_for_timeout(1500)
    print('play fed', k, '| modal:', pg.inner_text('.modal .mbox')[:200].replace('\n',' '))
    pg.click('.modal [data-a]'); pg.wait_for_timeout(200)
    print('f01 after play', pg.evaluate("JSON.stringify(window.Tonleiter.S.floors.f01)"), 'xp', pg.evaluate("window.Tonleiter.S.xp"))
    # 3) play-along late by 120 ms → should be 'good' not perfect, still matched
    pg.evaluate("location.hash='floor-1-practice'"); pg.wait_for_timeout(300)
    pg.click('#pmode button[data-v=play]'); pg.click('#pgo'); k = pg.evaluate(FEED_PLAY, 0.12); pg.wait_for_timeout(1500)
    print('late run | modal:', pg.inner_text('.modal .mbox')[:220].replace('\n',' '))
    pg.click('.modal [data-a]'); pg.wait_for_timeout(200)
    pg.evaluate("location.hash='tower'"); pg.wait_for_timeout(400); pg.screenshot(path='test/shot-tower2.png')
    print('ERRORS', errs[:8]); b.close()
