from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
errs=[]
PACK = '{"title":"Minuet test pack","tips":["Bar 4: big jump"],"abc":"X:1\\nT:Minuet test\\nM:3/4\\nL:1/8\\nQ:1/4=90\\nK:G\\nV:1 clef=treble\\nV:2 clef=bass\\n[V:1] !5!d2 !1!G A B c | d2 G2 G2 | e2 c d e f | g2 G2 G2 |]\\n[V:2] G,,6 | B,,6 | C,6 | B,,6 |]"}'
RAW = "X:1\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nV:1\nC D E F | G4 |]\nV:2 clef=bass\nC,4 | G,4 |]"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = b.new_page(viewport={'width':1200,'height':900}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.evaluate("localStorage.setItem('tonleiter.v1', JSON.stringify({onboarded:true,floors:{},days:{},drills:{},custom:[],settings:{input:'keys'},xp:0}))"); pg.reload(); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='settings'"); pg.wait_for_timeout(300)
    pg.fill('#cabc', PACK); pg.click('#cadd'); pg.wait_for_timeout(300)
    pg.fill('#ctitle', 'Raw test'); pg.fill('#cabc', RAW); pg.click('#cadd'); pg.wait_for_timeout(300)
    print('custom:', pg.evaluate("JSON.stringify(window.Tonleiter.S.custom.map(c=>[c.title,c.piece.voices.map(v=>v.h+':'+v.clef), c.piece.tempo, c.tips]))"))
    pg.evaluate("location.hash='floor-100'"); pg.wait_for_timeout(400); pg.screenshot(path='test/v-custom-bd.png', full_page=True)
    pg.evaluate("location.hash='floor-101-practice'"); pg.wait_for_timeout(400)
    pg.click('#pgo'); pg.wait_for_timeout(100)
    pg.evaluate("""(async()=>{const T=window.Tonleiter,s=T._sess; for(const st of s.steps){ for(const n of st.act) T.Input.noteOn(n.midi,'keys'); await new Promise(r=>setTimeout(r,70)); }})()"""); pg.wait_for_timeout(600)
    m = pg.query_selector('.modal .mbox'); print('custom result:', m.inner_text().replace('\n',' ')[:120] if m else None)
    pg.evaluate("location.hash='tower'"); pg.wait_for_timeout(300); print('tower has your floors:', pg.evaluate("document.body.innerText.includes('Your Floors')"))
    print('ERRORS', errs[:5]); b.close()
