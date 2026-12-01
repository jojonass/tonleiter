/* Builds ABC text from a piece object and remembers where each voice's music sits,
   so note events can be mapped back to the hand that plays them. */
(function (G) {
  'use strict';
  const T = G.Tonleiter = G.Tonleiter || {};
  function buildAbc(p, opt = {}) {
    const vs = p.voices, lines = ['X:1'];
    if (opt.title !== false) lines.push('T:' + p.title);
    if (p.by && opt.title !== false) lines.push('C:' + p.by);
    lines.push('M:' + p.M, 'L:' + p.L, 'Q:' + (p.Q || '1/4=' + p.tempo));
    lines.push('%%barnumbers 1');
    if (vs.length > 1) {
      const groups = [];
      vs.forEach((v, i) => { if (v.staffWith != null && groups.length) groups[groups.length - 1].push(i + 1); else groups.push([i + 1]); });
      lines.push('%%score {' + groups.map(g => g.length > 1 ? '(' + g.join(' ') + ')' : String(g[0])).join(' | ') + '}');
    }
    lines.push('K:' + p.K);
    vs.forEach((v, i) => lines.push('V:' + (i + 1) + ' clef=' + v.clef + (v.stem ? ' stem=' + v.stem : '')));
    let abc = lines.join('\n') + '\n';
    const ranges = [];
    vs.forEach((v, i) => {
      const head = '[V:' + (i + 1) + '] ';
      const start = abc.length;
      abc += head + v.m + '\n';
      ranges.push({ start, end: abc.length, hand: v.h, voice: i });
    });
    return { abc, ranges };
  }
  function handAt(ranges, ch) { for (const r of ranges) if (ch >= r.start && ch < r.end) return r; let best = ranges[0]; for (const r of ranges) if (ch >= r.start) best = r; return best; }
  T.buildAbc = buildAbc; T.handAt = handAt;
})(typeof window !== 'undefined' ? window : globalThis);
