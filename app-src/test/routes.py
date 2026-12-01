from playwright.sync_api import sync_playwright
URL='file:///home/claude/tower/dist/tonleiter.html'
JS = r"""() => {
 const T = window.Tonleiter; T.S.settings.allClimbs = true;
 const cat = T.climbCatalogue(), out = {n: cat.length, bad: [], types: {}};
 const IV = {maj:[2,2,1,2,2,2,1], harm:[2,1,2,2,1,3,1], nat:[2,1,2,2,1,2,2]};
 const div = document.createElement('div'); div.style.cssText='position:absolute;left:-9999px;width:900px'; document.body.appendChild(div);
 for (const r of cat) {
   out.types[r.type] = (out.types[r.type]||0)+1;
   const rt = T.makeRoute(r.type, r.key, r.qual, r.hands, r.oct);
   let sc; try { sc = new T.Score(div, rt.piece).render(); } catch(e) { out.bad.push(r.id+' render '+e); continue; }
   if (sc.vo.warnings && sc.vo.warnings.length) out.bad.push(r.id+' WARN '+sc.vo.warnings[0].replace(/<[^>]+>/g,''));
   const st = sc.steps;
   if (st.length !== rt.fing.length) { out.bad.push(r.id+` steps ${st.length} vs fing ${rt.fing.length}`); continue; }
   st.forEach((s,i)=>{ for (const h of ['R','L']) { const a=s.notes.filter(n=>n.hand===h).length, b=rt.fing[i].filter(z=>z.h===h).length; if(a!==b) out.bad.push(r.id+` step ${i} hand ${h}: ${a} notes vs ${b} fingers`);} });
   const line = h => st.map(s => { const ns = s.notes.filter(n=>n.hand===h).map(n=>n.midi); return ns.length ? Math.max(...ns) : null; });
   const hand0 = r.hands==='L' ? 'L' : 'R', seq = line(hand0);
   const pcKey = (['C','','D','','E','F','','G','','A','','B'].indexOf(r.key[0]) + (r.key[1]==='#'?1:r.key[1]==='b'?-1:0) + 12) % 12;
   if (r.type !== 'chrom' && r.type!=='prog' && r.type!=='inv' && ((seq[0]%12)+12)%12 !== pcKey) out.bad.push(r.id+' starts on wrong tonic '+T.name(seq[0]));
   const d = seq.slice(1).map((x,i)=>x-seq[i]);
   if (r.type==='scale') { const pat = IV[r.qual], n = 7*r.oct, up = d.slice(0,n); const exp = Array.from({length:n},(_,i)=>pat[i%7]); if (up.join()!==exp.join()) out.bad.push(r.id+' intervals '+up.join(',')); if (d.slice(n).join() !== exp.slice().reverse().map(x=>-x).join()) out.bad.push(r.id+' descent wrong'); }
   if (r.type==='penta') { const exp = r.qual==='maj'?[2,2,1,2]:[2,1,2,2]; if (d.slice(0,4).join()!==exp.join()) out.bad.push(r.id+' penta '+d.join(',')); }
   if (r.type==='arp') { const exp = r.qual==='maj'?[4,3,5,4,3,5]:[3,4,5,3,4,5]; if (d.slice(0,6).join()!==exp.join()) out.bad.push(r.id+' arp '+d.join(',')); }
   if (r.type==='chrom') { if (d.some((x,i)=> Math.abs(x)!==1)) out.bad.push(r.id+' chrom '+d.join(',')); }
   if (r.type==='inv' || r.type==='prog') { st.forEach((s,i)=>{ const ns = s.notes.filter(n=>n.hand===hand0).map(n=>n.midi).sort((a,b)=>a-b); if (r.type==='inv') { const pcs = new Set(ns.map(x=>x%12)); const third = r.qual==='maj'?4:3; const want = new Set([pcKey,(pcKey+third)%12,(pcKey+7)%12]); if ([...want].some(x=>!pcs.has(x))) out.bad.push(r.id+` inv step ${i} `+ns.map(T.name)); } }); }
   if (r.type==='prog') { const chords = st.map(s=>s.notes.filter(n=>n.hand==='R').map(n=>n.midi%12).sort((a,b)=>a-b).join('.')); const k=pcKey, m=r.qual!=='maj'; const I=[k,(k+(m?3:4))%12,(k+7)%12], IV=[(k+5)%12,(k+(m?8:9))%12,k], V7=[(k+11)%12,(k+5)%12,(k+7)%12]; const want=[I,IV,V7,I].map(c=>c.slice().sort((a,b)=>a-b).join('.')); if (chords.join('|')!==want.join('|')) out.bad.push(r.id+' prog '+chords.join('|')+' want '+want.join('|')); const bass = st.map(s=>s.notes.filter(n=>n.hand==='L').map(n=>n.midi%12)[0]); if (bass.join()!==[k,(k+5)%12,(k+7)%12,k].join()) out.bad.push(r.id+' bass '+bass.join(',')); }
   if (r.hands==='B' && r.type!=='prog') { const R=line('R'), L=line('L'); if (R.some((x,i)=>x-L[i]!==12)) out.bad.push(r.id+' hands not an octave apart'); }
   const rr = st.flatMap(s=>s.notes.filter(n=>n.hand==='R').map(n=>n.midi)), ll = st.flatMap(s=>s.notes.filter(n=>n.hand==='L').map(n=>n.midi));
   if (rr.length && (Math.min(...rr)<48 || Math.max(...rr)>91)) out.bad.push(r.id+' RH range '+T.name(Math.min(...rr))+'-'+T.name(Math.max(...rr)));
   if (ll.length && (Math.min(...ll)<33 || Math.max(...ll)>72)) out.bad.push(r.id+' LH range '+T.name(Math.min(...ll))+'-'+T.name(Math.max(...ll)));
 }
 div.remove(); return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.evaluate("localStorage.setItem('tonleiter.v1', JSON.stringify({onboarded:true,floors:{},days:{},drills:{},custom:[],settings:{input:'keys'},xp:0}))"); pg.reload(); pg.wait_for_timeout(300)
    out = pg.evaluate(JS); print('routes:', out['n'], out['types']); print('problems:', len(out['bad'])); print('\n'.join(out['bad'][:30])); print('errs', errs[:3]); b.close()
