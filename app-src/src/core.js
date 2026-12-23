/* Tonleiter core: state, audio, input (mic / MIDI / keys), piano widget, score, practice engine */
(function () {
  'use strict';
  const T = window.Tonleiter;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  T.$ = $; T.$$ = $$; T.esc = esc;

  // ================= STATE =================
  const KEY = 'tonleiter.v1';
  const DEF = () => ({ xp: 0, floors: {}, days: {}, drills: {}, custom: [], log: { runs: [], notes: {} }, settings: { input: 'auto', gate: 0.0025, a4: 440, latency: 0.01, lenient: true, vol: 0.8, met: 0.5, accompany: true, labels: true } });
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.floors) { const d = DEF(); s.settings = Object.assign(d.settings, s.settings); return Object.assign(d, s); } } catch (e) { } return DEF(); }
  const S = T.S = load();
  T.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  T.today = (off = 0) => { const d = new Date(Date.now() + off * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  T.fs = id => S.floors[id] || (S.floors[id] = { quiz: false, stars: 0, best: {}, review: null, bars: {} });
  T.day = () => { const t = T.today(); return S.days[t] || (S.days[t] = { xp: 0, min: 0, runs: 0 }); };
  T.addXP = (n, why) => { S.xp += n; T.day().xp += n; T.save(); T.toast('+' + n + ' XP · ' + why); T.emit('xp'); };
  T.streak = () => { let n = 0, off = 0; if (!S.days[T.today()]) off = -1; while (S.days[T.today(off)]) { n++; off--; } return n; };
  // practice log for the stats page: runs and per-note first-try hits / misses
  T.log = () => { const L = S.log || (S.log = { runs: [], notes: {} }); L.runs = L.runs || []; L.notes = L.notes || {}; return L; };
  T.logRun = rec => { const L = T.log(); L.runs.push(Object.assign({ t: Date.now(), d: T.today() }, rec)); if (L.runs.length > 1500) L.runs.splice(0, L.runs.length - 1500); T.save(); T.emit('run', rec); };
  T.noteStat = (midi, ok) => { if (!(midi >= 21 && midi <= 108)) return; const a = T.log().notes[midi] || (T.log().notes[midi] = [0, 0]); a[ok ? 0 : 1]++; };
  const bus = new Map();
  T.on = (ev, fn) => { if (!bus.has(ev)) bus.set(ev, new Set()); bus.get(ev).add(fn); return () => bus.get(ev).delete(fn); };
  T.emit = (ev, d) => { (bus.get(ev) || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); };
  T.toast = msg => { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.classList.add('out'), 1800); setTimeout(() => el.remove(), 2300); };

  // ================= AUDIO =================
  let ctx = null, master = null, pianoWave = null;
  const volOK = v => (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1) ? v : 0.8;
  // Is something playing or listening right now? Then the sound engine must not be rebuilt.
  T.busy = () => !!((T._sess && T._sess.alive) || (T._game && T._game.alive) || (T._runner && T._runner.state && (st => st && !st.over)(T._runner.state())));
  let broken = false;
  // Another program can take the speaker (exclusive mode, headphones switching, a video call…). Chrome then keeps a
  // silent sound engine. Throw it away and build a fresh one. The microphone has its own engine and isn't touched.
  let lastReset = -1e9;
  T.resetAudio = (force) => {
    if (T.busy()) return false;
    if (!force && performance.now() - lastReset < 4000) return false;   // never in a loop: try again a bit later
    lastReset = performance.now();
    if (ctx) { const old = ctx; try { old.close().catch(() => { }); } catch (e) { } }
    ctx = null; master = null; broken = false;
    T.audio();
    return true;
  };
  T.audio = () => {
    if (ctx && (broken || ctx.state === 'closed') && !T.busy()) { T.resetAudio(); return ctx; }
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      ctx.addEventListener && ctx.addEventListener('error', () => { broken = true; });          // the speaker failed
      ctx.onstatechange = () => { if (ctx && ctx.state === 'interrupted') broken = true; };    // another app took the audio
      S.settings.vol = volOK(S.settings.vol);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      master = ctx.createGain(); master.connect(comp); comp.connect(ctx.destination);
      master.gain.value = S.settings.vol;
      const h = [0, 1, 0.6, 0.32, 0.24, 0.12, 0.09, 0.06, 0.035, 0.02, 0.015];
      pianoWave = ctx.createPeriodicWave(new Float32Array(h.length), Float32Array.from(h));
      if (S.settings.sink && ctx.setSinkId) ctx.setSinkId(S.settings.sink).catch(() => { });
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => { });
    return ctx;
  };
  // browsers only start sound after a tap or key press: wake the sound engine on every one
  ['pointerdown', 'keydown', 'touchend'].forEach(t => window.addEventListener(t, () => { if (!ctx) return; if (broken && !T.busy()) T.resetAudio(); else if (ctx.state !== 'running') ctx.resume().catch(() => { }); }, { capture: true }));
  // back from another app (music, video…): start the sound engine fresh
  let away = 0;
  window.addEventListener('blur', () => { away = performance.now(); });
  const back = () => { if (!ctx || T.busy()) return; if (broken || (away && performance.now() - away > 5000)) T.resetAudio(); away = 0; };
  window.addEventListener('focus', back);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') back(); else away = performance.now(); });
  T.speakers = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput'); } catch (e) { return []; } };
  T.setSpeaker = async id => { S.settings.sink = id; T.save(); const c = T.audio(); if (c.setSinkId) { try { await c.setSinkId(id || ''); return true; } catch (e) { return false; } } return false; };
  // plays C-E-G-C and says what the sound engine is doing
  T.testSound = async () => {
    T.resetAudio(true);
    const c = T.audio(); try { await c.resume(); } catch (e) { }
    if (S.settings.vol < 0.05) T.setVolume(0.8);
    [60, 64, 67, 72].forEach((m, i) => T.playNote(m, c.currentTime + 0.05 + i * 0.22, 0.5, 0.9));
    const out = (await T.speakers()).find(d => d.deviceId === (c.sinkId || 'default')) || null;
    return { state: c.state, vol: S.settings.vol, rate: c.sampleRate, speaker: out ? out.label : (c.sinkId ? 'chosen speaker' : 'Windows default speaker') };
  };
  T.now = () => (ctx ? ctx.currentTime : performance.now() / 1000);
  T.setVolume = v => { S.settings.vol = volOK(v); if (master) master.gain.value = S.settings.vol; };
  const selfPlayed = [];
  // every sound that is playing or still to come, so "Stop" can really stop it (a whole piece is scheduled ahead)
  const voices = new Set();
  const track = (osc, g, when, end) => { const v = { osc, g, when, end }; voices.add(v); osc[0].onended = () => { voices.delete(v); try { g.disconnect(); } catch (e) { } }; };
  T.soundLeft = () => { if (!ctx) return 0; const now = ctx.currentTime; let m = 0; voices.forEach(v => { m = Math.max(m, v.end - now); }); return m; };
  T.stopSound = () => {
    if (!ctx) return;
    const now = ctx.currentTime;
    voices.forEach(v => {
      try {
        if (v.when > now) v.g.disconnect();
        else { const x = v.g.gain.value; v.g.gain.cancelScheduledValues(0); v.g.gain.setValueAtTime(x, now); v.g.gain.linearRampToValueAtTime(0, now + 0.06); }
        v.osc.forEach(o => o.stop(now + 0.08));
      } catch (e) { }
    });
    voices.clear();
    for (let i = selfPlayed.length - 1; i >= 0; i--) if (selfPlayed[i].t > now) selfPlayed.splice(i, 1);   // these will never sound: the mic must not ignore them
  };
  // the big stop: ends a running Listen / Play-along and every other sound
  T.stopAll = () => { if (T._sess && T._sess.alive) T._sess.stop(); if (T._game && T._game.alive && T._game.halt) T._game.halt(); T.stopSound(); T.emit('stopped'); };
  T.playNote = (m, when, dur = 0.6, vel = 0.7) => {
    const c = T.audio(); when = Math.max(when || c.currentTime, c.currentTime);
    const f = 440 * Math.pow(2, (m - 69) / 12), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.setPeriodicWave(pianoWave); o2.setPeriodicWave(pianoWave); o.frequency.value = f; o2.frequency.value = f; o2.detune.value = 4;
    lp.type = 'lowpass'; lp.Q.value = 0.5;
    const bright = Math.min(12000, f * (6 + vel * 6));
    lp.frequency.setValueAtTime(bright, when); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 2, 300), when + 1.4);
    const peak = Math.max(1e-4, 0.22 * vel * (m < 48 ? 1.2 : 1)), decay = m < 48 ? 2.4 : m > 76 ? 0.9 : 1.6;
    const end = when + Math.max(0.12, dur);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(peak, when + 0.006);
    g.gain.setTargetAtTime(peak * 0.35, when + 0.01, decay * 0.18); g.gain.setTargetAtTime(0.0001, end, 0.08);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
    o.start(when); o2.start(when); o.stop(end + 0.6); o2.stop(end + 0.6); track([o, o2], g, when, end);
    selfPlayed.push({ m, t: when }); while (selfPlayed.length > 200) selfPlayed.shift();
  };
  T.click = (when, accent) => {
    const c = T.audio(), o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(1e-4, 0.16 * S.settings.met * (accent ? 1.3 : 1)), when + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g); g.connect(master); o.start(when); o.stop(when + 0.07); track([o], g, when, when + 0.07);
    selfPlayed.push({ m: -1, t: when });
  };

  // ================= INPUT =================
  const I = T.Input = { mode: 'keys', midi: null, midiNames: [], mic: null, listeners: new Set(), octave: 0, level: 0, expected: [] };
  I.on = fn => { I.listeners.add(fn); return () => I.listeners.delete(fn); };
  I.emit = ev => { T.emit('note', ev); [...I.listeners].forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); };
  I.noteOn = (midi, src, t) => { I.emit({ midi, src, t: t != null ? t : T.now(), on: true }); };
  I.expect = arr => { I.expected = arr || []; if (I.mic && I.mic.listener) I.mic.listener.setExpected(I.expected); };
  I.status = () => I.mic ? 'mic' : (I.midi && I.midiNames.length ? 'midi' : 'keys');
  // MIDI
  I.startMidi = async () => {
    if (!navigator.requestMIDIAccess) return false;
    try {
      const acc = await navigator.requestMIDIAccess({ sysex: false });
      I.midi = acc;
      const bind = () => {
        I.midiNames = [];
        acc.inputs.forEach(inp => {
          I.midiNames.push(inp.name);
          inp.onmidimessage = e => {
            const [st, n, v] = e.data, cmd = st & 0xf0;
            const t = T.now() - Math.max(0, (performance.now() - e.timeStamp) / 1000);
            if (cmd === 0x90 && v > 0) { T.audio(); I.noteOn(n, 'midi', t); }
          };
        });
        T.emit('input');
      };
      acc.onstatechange = bind; bind();
      return true;
    } catch (e) { return false; }
  };
  // Microphone
  I.startMic = () => I._micP || (I._micP = I._startMic().finally(() => { I._micP = null; }));
  // the microphone is read sample by sample (AudioWorklet; ScriptProcessor in older browsers) and fed to the Listener
  const TAP = `class Tap extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0}process(inp){const c=inp[0]&&inp[0][0];if(c){for(let i=0;i<c.length;i++){this.b[this.n++]=c[i];if(this.n===1024){this.port.postMessage({buf:this.b,t:currentTime+i/sampleRate},[this.b.buffer]);this.b=new Float32Array(1024);this.n=0}}}return true}}registerProcessor('tl-tap',Tap);`;
  I._startMic = async () => {
    if (I.mic) return true;
    T.audio();
    let c = null, stream = null;
    try {
      const want = id => ({ audio: Object.assign({ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, id ? { deviceId: { exact: id } } : {}) });
      stream = await navigator.mediaDevices.getUserMedia(want());
      // A Bluetooth headset's mic switches the headset to phone-call mode and kills its music sound: use another mic if there is one
      const BT = /bluetooth|hands-?free|headset|airpods|buds/i;
      if (BT.test(stream.getAudioTracks()[0].label)) {
        const alt = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'audioinput' && d.label && !BT.test(d.label) && !['default', 'communications'].includes(d.deviceId));
        if (alt) { stream.getTracks().forEach(t => t.stop()); stream = await navigator.mediaDevices.getUserMedia(want(alt.deviceId)); }
      }
      // the mic gets its OWN engine: nothing it does can stop or rebuild the one that plays the notes
      c = new (window.AudioContext || window.webkitAudioContext)();
      if (c.state !== 'running') c.resume().catch(() => { });
      let off = null;                       // mic clock -> sound clock (smoothed)
      const toMain = t => { const d = T.now() - c.currentTime; off = off == null || Math.abs(d - off) > 0.15 ? d : off + 0.05 * (d - off); return t + off; };
      const src = c.createMediaStreamSource(stream);
      const st = S.settings;
      const listener = new T.Listener(c.sampleRate, {
        a4: st.a4, gate: st.gate, lenient: st.lenient, latency: st.latency, tune: st.tune || 0,
        onNote: ev => {
          // drop our own speaker sound and metronome clicks
          if (selfPlayed.some(s => s.m === ev.midi && Math.abs(s.t - ev.t) < 0.25)) return;
          if (ev.kind === 'other' && selfPlayed.some(s => s.m === -1 && Math.abs(s.t - ev.t) < 0.06)) return;
          I.emit({ midi: ev.midi, src: 'mic', t: ev.t, on: true, s: ev.s, kind: ev.kind, peers: ev.peers });
        },
        onFrame: fr => { I.level = fr.rms; I.lastFrame = fr; }
      });
      listener.setExpected(I.expected);
      if (I.range) listener.setRange(I.range[0], I.range[1]);
      const sink = c.createGain(); sink.gain.value = 0; sink.connect(c.destination);
      const feed = (buf, t) => {
        listener.push(buf, t);
        if (I.rec) { I.rec.chunks.push(buf.slice ? buf.slice() : Float32Array.from(buf)); I.rec.n += buf.length; if (I.rec.n >= I.rec.max) { const r = I.rec; I.rec = null; r.done(); } }
        if (Math.abs(listener.tune - (st.tune || 0)) > 2 && performance.now() - (I._tuneSaved || 0) > 10000) { st.tune = Math.round(listener.tune); I._tuneSaved = performance.now(); T.save(); }
      };
      let node = null;
      try {
        if (!c.audioWorklet) throw new Error('no worklet');
        const url = URL.createObjectURL(new Blob([TAP], { type: 'application/javascript' }));
        await c.audioWorklet.addModule(url);
        node = new AudioWorkletNode(c, 'tl-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
        node.port.onmessage = e => feed(e.data.buf, toMain(e.data.t));
      } catch (err) {
        node = c.createScriptProcessor(1024, 1, 1);
        node.onaudioprocess = e => feed(e.inputBuffer.getChannelData(0).slice(), toMain(c.currentTime));
      }
      src.connect(node); node.connect(sink);
      I.mic = { ctx: c, stream, src, node, sink, listener, run: true, sr: c.sampleRate };
      T.emit('input'); return true;
    } catch (e) { if (stream) stream.getTracks().forEach(t => t.stop()); if (c) c.close().catch(() => { }); T.toast('Microphone unavailable: ' + (e.message || e.name)); return false; }
  };
  // record the raw microphone signal (for a test clip J can send)
  I.record = secs => new Promise(res => {
    if (!I.mic) return res(null);
    const rec = { chunks: [], n: 0, max: Math.round(secs * I.mic.sr), sr: I.mic.sr };
    rec.done = () => { const a = new Float32Array(rec.n); let o = 0; for (const ch of rec.chunks) { a.set(ch, o); o += ch.length; } res({ samples: a, sr: rec.sr }); };
    I.rec = rec;
  });
  T.wav = (samples, sr) => {   // 16-bit mono WAV
    const n = samples.length, buf = new ArrayBuffer(44 + 2 * n), v = new DataView(buf), w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + 2 * n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, 2 * n, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + 2 * i, Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), true);
    return new Blob([buf], { type: 'audio/wav' });
  };
  I.stopRecord = () => { if (I.rec) { const r = I.rec; I.rec = null; r.done(); } };
  I.stopMic = () => { if (!I.mic) return; I.mic.run = false; try { I.mic.src.disconnect(); I.mic.node.disconnect(); I.mic.sink.disconnect(); } catch (e) { } I.mic.stream.getTracks().forEach(t => t.stop()); I.mic.ctx.close().catch(() => { }); I.mic = null; T.emit('input'); };
  I.setGate = g => { S.settings.gate = g; if (I.mic) I.mic.listener.gate = g; };
  I.setA4 = a => { S.settings.a4 = a; if (I.mic) I.mic.listener.setA4(a); };
  I.resetTune = () => { S.settings.tune = 0; if (I.mic) { I.mic.listener.tune = 0; I.mic.listener.tuneHist = []; I.mic.listener.circ = []; } };
  I.setRange = (lo, hi) => { I.range = [lo, hi]; if (I.mic) I.mic.listener.setRange(lo, hi); };
  // Computer keyboard: a w s e d f t g y h u j k o l p ; '
  const KMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };
  window.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { I.octave = Math.max(-3, I.octave - 1); T.toast('Keys: octave ' + (4 + I.octave)); return; }
    if (k === 'x') { I.octave = Math.min(3, I.octave + 1); T.toast('Keys: octave ' + (4 + I.octave)); return; }
    if (k === ' ' && T.onSpace) { e.preventDefault(); T.onSpace(); return; }
    if (k in KMAP) { const m = 60 + KMAP[k] + 12 * I.octave; T.audio(); T.playNote(m, 0, 0.5); I.noteOn(m, 'keys'); e.preventDefault(); }
  });

  // ================= PIANO WIDGET =================
  class Piano {
    constructor(el, lo, hi, opt = {}) { this.el = el; this.opt = opt; this.hints = new Map(); this.setRange(lo, hi); }
    setRange(lo, hi) {
      while (T.isBlack(lo)) lo--; while (T.isBlack(hi)) hi++;
      this.lo = lo; this.hi = hi; this.render();
    }
    render() {
      const whites = []; for (let m = this.lo; m <= this.hi; m++) if (!T.isBlack(m)) whites.push(m);
      const w = 100 / whites.length; let h = '';
      whites.forEach((m, i) => { h += `<div class="wk" data-m="${m}" style="left:${i * w}%;width:${w}%"><span class="kl">${m % 12 === 0 ? 'C' + (m / 12 - 1) : ''}</span><b class="kf"></b></div>`; });
      for (let m = this.lo; m <= this.hi; m++) if (T.isBlack(m)) {
        const i = whites.indexOf(m - 1); h += `<div class="bk" data-m="${m}" style="left:${(i + 1) * w - w * 0.3}%;width:${w * 0.6}%"><b class="kf"></b></div>`;
      }
      this.el.innerHTML = h; this.el.classList.add('piano'); this.el.style.minWidth = Math.max(240, whites.length * 26) + 'px';
      this.el.onpointerdown = e => {
        const k = e.target.closest('[data-m]'); if (!k) return;
        e.preventDefault(); const m = +k.dataset.m; T.audio(); T.playNote(m, 0, 0.6);
        if (this.opt.onPress) this.opt.onPress(m); else I.noteOn(m, 'touch');
      };
      this.applyHints();
    }
    key(m) { return this.el.querySelector(`[data-m="${m}"]`); }
    setHints(map, cls = 'hint') { // map: midi -> label
      this.hints = new Map(map); this.hintCls = cls; this.applyHints();
    }
    applyHints() {
      $$('.hint,.hint2', this.el).forEach(k => { k.classList.remove('hint', 'hint2'); const f = k.querySelector('.kf'); if (f) f.textContent = ''; });
      for (const [m, lab] of this.hints) { const k = this.key(m); if (!k) continue; k.classList.add(this.hintCls || 'hint'); const f = k.querySelector('.kf'); if (f) f.textContent = lab == null ? '' : lab; }
    }
    // keys that are down right now: [{m, hand, lab, soon}] (soon = pale, comes next)
    setDown(list) {
      const sig = list.map(x => x.m + x.hand + (x.soon ? 's' : '')).join(); if (sig === this.downSig) return; this.downSig = sig;
      $$('.dn', this.el).forEach(k => { k.classList.remove('dn', 'dnR', 'dnL', 'soon'); const f = k.querySelector('.kf'); if (f) f.textContent = ''; });
      for (const x of list) { const k = this.key(x.m); if (!k) continue; k.classList.remove('dnR', 'dnL', 'soon'); k.classList.add('dn', 'dn' + x.hand); if (x.soon) k.classList.add('soon'); const f = k.querySelector('.kf'); if (f) f.textContent = x.lab || ''; }
    }
    flash(m, cls) { const k = this.key(m); if (!k) return; k.classList.remove('ok', 'bad', 'heard'); void k.offsetWidth; k.classList.add(cls); setTimeout(() => k.classList.remove(cls), 450); }
  }
  T.Piano = Piano;

  // ================= SCORE =================
  class Score {
    constructor(el, piece) { this.el = el; this.piece = piece; this.marks = new Set(); }
    render() {
      const w = Math.max(320, this.el.clientWidth - 24);
      const { abc, ranges } = T.buildAbc(this.piece, { title: false });
      this.abc = abc; this.ranges = ranges;
      const L = this.piece.L, dense = L === '1/16' ? 2 : 4;
      const per = w > 900 ? dense + (dense === 4 ? 0 : 1) : w > 620 ? Math.max(2, dense - 1) : 2;
      const vo = ABCJS.renderAbc(this.el, abc, { add_classes: true, staffwidth: w - 10, scale: w < 520 ? 0.85 : 1, wrap: { minSpacing: 1.6, maxSpacing: 2.8, preferredMeasuresPerLine: per }, paddingtop: 6, paddingbottom: 6, paddingleft: 4, paddingright: 4, foregroundColor: '#1b1814', clickListener: (el) => this.onClick && this.onClick(el) })[0];
      this.vo = vo; this.svg = this.el.querySelector('svg');
      // abcjs counts an upbeat as bar 1. On paper it isn't: shift the printed numbers so they match the text.
      if (vo.getPickupLength && vo.getPickupLength() > 0) $$('.abcjs-bar-number', this.el).forEach(e => { const t = e.querySelector('tspan') || e; if (/^\d+$/.test(t.textContent.trim())) t.textContent = +t.textContent - 1; });
      const seq = vo.setUpAudio({});
      const notes = [];
      seq.tracks.forEach(tr => tr.forEach(e => {
        if (e.cmd !== 'note') return;
        const r = T.handAt(ranges, e.startChar), el = vo.getElementFromChar(e.startChar);
        const els = el && el.abselem ? el.abselem.elemset : [];
        let mm = 0; const cls = els[0] && els[0].getAttribute('class'); const mt = cls && cls.match(/abcjs-mm(\d+)/); if (mt) mm = +mt[1];
        const lt = cls && cls.match(/abcjs-l(\d+)/);
        const fgs = (el && el.decoration || []).filter(d => /^[1-5]$/.test(d)).map(Number), deco = fgs[0];
        // the name as written on the page (E♭ and D♯ are the same key, but not the same note)
        const wr = (el && el.pitches || []).map(p => ({ l: ((p.pitch % 7) + 7) % 7, o: Math.floor(p.pitch / 7) + 4 })).map(x => Object.assign(x, { acc: e.pitch - ((x.o + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][x.l]) })).sort((a, b) => Math.abs(a.acc) - Math.abs(b.acc))[0];
        const nm = wr && Math.abs(wr.acc) <= 2 ? 'CDEFGAB'[wr.l] + ['𝄫', '♭', '', '♯', '𝄪'][wr.acc + 2] + wr.o : T.name(e.pitch);
        notes.push({ midi: e.pitch, start: e.start, dur: e.duration, hand: r.hand, voice: r.voice, els, mm, line: lt ? +lt[1] : 0, finger: deco || null, fingers: fgs, nm, ch: e.startChar });
      }));
      notes.sort((a, b) => a.start - b.start || a.midi - b.midi);
      const steps = [];
      for (const n of notes) {
        let s = steps[steps.length - 1];
        if (!s || Math.abs(s.start - n.start) > 1e-4) { s = { start: n.start, notes: [], mm: n.mm, line: n.line }; steps.push(s); }
        if (!s.notes.some(x => x.midi === n.midi && x.hand === n.hand)) s.notes.push(n);
        s.mm = Math.min(s.mm, n.mm);
      }
      steps.forEach((s, i) => s.i = i);
      this.notes = notes; this.steps = steps;
      this.bars = Math.max(0, ...notes.map(n => n.mm), ...$$('.abcjs-note', this.el).map(e => +((e.getAttribute('class') || '').match(/abcjs-mm(\d+)/) || [0, 0])[1])) + 1;   // a last bar that only holds a tied note counts too
      this.secPerWhole = 240 / this.piece.tempo;
      this.fingerMap();
      this.boxes = new Map(); this.marks.clear();
      return this;
    }
    // finger numbers and hand positions: printed fingers kept, the rest worked out (fingering.js)
    fingerMap() { T.fingerNotes(this.notes, this.abc); }
    stepsFor(hands, fromBar = 0, toBar = 1e9) {
      return this.steps.map(s => Object.assign({}, s, { act: s.notes.filter(n => hands.includes(n.hand)) }))
        .filter(s => s.act.length && s.mm >= fromBar && s.mm <= toBar);
    }
    mark(notes, cls) { for (const n of notes) for (const e of n.els) { e.classList.add(cls); this.marks.add(e); } }
    unmark(cls) { for (const e of this.marks) e.classList.remove(cls); }
    clearMarks() { for (const e of this.marks) e.classList.remove('n-cur', 'n-ok', 'n-bad', 'n-miss', 'n-next'); this.marks.clear(); this.box(-1); }
    box(mm) {
      if (!this.svg) return;
      let r = this.svg.querySelector('rect.mhl');
      if (mm < 0) { if (r) r.style.display = 'none'; return; }
      if (!this.boxes.has(mm)) {
        const els = $$(`.abcjs-mm${mm}`, this.svg).filter(e => e.getBBox);
        if (!els.length) return;
        let x0 = 1e9, x1 = -1e9, line = 0;
        for (const e of els) { const b = e.getBBox(); if (b.width === 0 && b.height === 0) continue; x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.width); const lt = (e.getAttribute('class') || '').match(/abcjs-l(\d+)/); if (lt) line = +lt[1]; }
        let y0 = 1e9, y1 = -1e9;
        for (const e of $$(`.abcjs-l${line}`, this.svg)) { if (!e.getBBox || !/abcjs-(note|rest|bar|staff|clef)\b/.test(e.getAttribute('class') || '')) continue; const b = e.getBBox(); if (!b.height) continue; y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y + b.height); }
        this.boxes.set(mm, { x: x0 - 6, y: y0 - 8, w: x1 - x0 + 12, h: y1 - y0 + 16, line });
      }
      const b = this.boxes.get(mm);
      if (!r) { r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'mhl'); r.setAttribute('rx', '6'); this.svg.insertBefore(r, this.svg.firstChild); }
      r.style.display = ''; r.setAttribute('x', b.x); r.setAttribute('y', b.y); r.setAttribute('width', Math.max(10, b.w)); r.setAttribute('height', b.h);
      // keep the current line in view inside the scroll box
      const box = this.el.closest('.scorebox');
      if (box && this.svg.viewBox && this.svg.viewBox.baseVal && this.svg.viewBox.baseVal.height) {
        const sc = this.svg.getBoundingClientRect().height / this.svg.viewBox.baseVal.height;
        const top = b.y * sc - 30; if (Math.abs(box.scrollTop - top) > box.clientHeight * 0.45) box.scrollTo({ top, behavior: 'smooth' });
      } else if (box) {
        const top = b.y - 30; if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - b.h - 20) box.scrollTo({ top, behavior: 'smooth' });
      }
    }
  }
  T.Score = Score;

  // ================= PRACTICE ENGINE =================
  // opts: {mode: 'listen'|'wait'|'play', hands: ['R','L'], from, to, tempoPct, metronome, piano, onStep, onEnd}
  class Session {
    constructor(score, o) { this.sc = score; this.o = o; this.res = { correct: 0, wrong: 0, missed: 0, total: 0, bars: {}, deltas: [], perfect: 0, good: 0 }; this.alive = true; }
    stop(silent) { this.alive = false; if (!this.finished) T.stopSound(); I.setRange(36, 100); if (this.off) this.off(); if (this.raf) cancelAnimationFrame(this.raf); T.onSpace = null; I.expect([]); this.sc.box(-1); if (this.o.piano) this.o.piano.setDown([]); if (!silent && this.o.onEnd) this.o.onEnd(this.res, this); }
    barMiss(mm) { this.res.bars[mm] = (this.res.bars[mm] || 0) + 1; }
    hint(step) {
      const p = this.o.piano; if (!p) return;
      if (!step) { p.setHints([]); return; }
      p.setHints(step.act.map(n => [n.midi, S.settings.labels ? (n.fing || '') : '']));
    }
    start() {
      const o = this.o, sc = this.sc;
      this.steps = sc.stepsFor(o.hands, o.from, o.to);
      if (!this.steps.length) { T.toast('Nothing to play for this hand in these bars.'); return this.stop(true); }
      const lo = Math.min(...this.steps.flatMap(s => s.act.map(n => n.midi))), hi = Math.max(...this.steps.flatMap(s => s.act.map(n => n.midi)));
      I.setRange(lo - 3, hi + 3);
      this.res.total = this.steps.reduce((a, s) => a + s.act.length, 0);
      T.audio();
      if (o.mode === 'wait') this.startWait(); else this.startTimed();
    }
    // ---- wait mode: the cursor waits for the right notes ----
    startWait() {
      const sc = this.sc; let i = 0, got = new Set(), prev = new Set();
      this.res.skipped = 0;
      const next = () => {
        const s = this.steps[i];
        sc.unmark('n-cur'); sc.mark(s.act, 'n-ok'); prev = new Set(s.act.map(n => n.midi)); i++;
        setTimeout(() => this.alive && show(), 40);
      };
      const show = () => {
        sc.unmark('n-cur'); const s = this.steps[i];
        if (!s) { this.finished = true; return this.stop(); }
        sc.mark(s.act, 'n-cur'); sc.box(s.mm); this.hint(s);
        got = new Set(); this.stepBad = false; I.expect(s.act.map(n => n.midi)); this.stepT = T.now(); this.stepDone = false;
        if (this.o.playEach) { s.act.forEach(n => T.playNote(n.midi, 0, 0.6, 0.6)); this.quietUntil = T.now() + 0.9; }   // hear it, then play it
        if (this.o.onStep) this.o.onStep(i, this.steps.length);
      };
      // move on: the step was played (or J presses → / Next). Notes not heard count as skipped, so stars stay honest.
      this.skip = () => {
        const s = this.steps[i]; if (!this.alive || !s) return;
        const left = s.act.filter(n => !got.has(n.midi)).length;
        this.res.correct += left; this.res.skipped += left;
        if (left && !this.o.playEach && !this.o.manual) s.act.forEach(n => T.playNote(n.midi, 0, 0.5, 0.6));   // hear the note it moved past
        if (!left) s.act.forEach(n => T.noteStat(n.midi, !this.stepBad));
        next();
      };
      this.off = I.on(ev => {
        if (!this.alive) return;
        const s = this.steps[i]; if (!s) return;
        if (ev.src === 'mic' && this.quietUntil && T.now() < this.quietUntil) return;   // that's the app's own note
        const exp = s.act.map(n => n.midi);
        let m = ev.midi;
        if (ev.src === 'mic' && ev.kind !== 'other' && !exp.includes(m) && S.settings.lenient) { const alt = exp.find(x => !got.has(x) && (x - m) % 12 === 0); if (alt != null) m = alt; }
        if (exp.includes(m) && !(ev.src === 'mic' && ev.kind === 'other')) {
          if (got.has(m)) return;
          got.add(m); this.res.correct++; if (this.o.piano) this.o.piano.flash(ev.midi, 'ok');
          if (exp.every(x => got.has(x))) {
            // manual: show it's right, then wait for → / Next
            if (this.o.manual) { this.stepDone = true; sc.mark(s.act, 'n-ok'); if (this.o.onStepDone) this.o.onStepDone(i); return; }
            s.act.forEach(n => T.noteStat(n.midi, !this.stepBad)); next();
          }
        } else {
          if (this.stepDone) return;                              // already right; playing ahead isn't a mistake
          if (s.notes.some(n => n.midi === ev.midi)) return;   // other-hand notes never count as mistakes
          T.judgeWrong(ev, { exp, prev }, () => {
            this.res.wrong++; this.barMiss(s.mm); this.stepBad = true;
            if (this.o.piano) this.o.piano.flash(ev.midi, 'bad');
            sc.mark(s.act, 'n-bad'); setTimeout(() => sc.unmark('n-bad'), 350);
            if (this.o.onWrong) this.o.onWrong(ev.midi, s);
          });
        }
      });
      show();
    }
    // ---- listen + play-along (timed) ----
    startTimed() {
      const o = this.o, sc = this.sc, c = T.audio();
      const qpm = sc.piece.tempo * (o.tempoPct || 1), spw = 240 / qpm;
      const meter = sc.piece.M.split('/').map(Number), beatW = meter[1] === 8 && meter[0] % 3 === 0 && meter[0] > 3 ? 3 / 8 : 1 / meter[1];
      const beatsPerBar = Math.round((meter[0] / meter[1]) / beatW);
      const t0Whole = this.steps[0].start;
      // start on the bar line before the first step
      const vo = sc.vo, pick = vo.getPickupLength ? vo.getPickupLength() : 0, barW = meter[0] / meter[1];
      const fromBarStart = o.from > 0 ? t0Whole - (((t0Whole - pick) % barW) + barW) % barW : 0;
      const T0 = c.currentTime + 0.2 + beatsPerBar * beatW * spw;
      // count-in
      for (let b = 0; b < beatsPerBar; b++) T.click(c.currentTime + 0.2 + b * beatW * spw, b === 0);
      const endWhole = Math.max(...this.steps.map(s => s.start + Math.max(...s.act.map(n => n.dur))));
      const endT = T0 + (endWhole - fromBarStart) * spw;
      if (o.metronome) for (let t = fromBarStart, b = 0; t < endWhole - 1e-6; t += beatW, b++) T.click(T0 + (t - fromBarStart) * spw, Math.abs(((t - pick) / barW) - Math.round((t - pick) / barW)) < 1e-6);
      const exp = [];
      this.steps.forEach(s => s.at = T0 + (s.start - fromBarStart) * spw);
      // synth: listen = everything selected; play-along = the other hand as accompaniment
      // listen = everything selected; play-along = the other hand, plus your own notes when "Play my notes too" is on
      const other = ['R', 'L'].filter(h => !o.hands.includes(h));
      const hearHands = o.mode === 'listen' ? o.hands : o.guide ? ['R', 'L'] : (S.settings.accompany !== false ? other : []);
      this.unscored = o.mode === 'play' && o.guide && I.status() === 'mic';
      if (hearHands.length) for (const n of sc.notes) if (hearHands.includes(n.hand) && n.mm >= o.from && n.mm <= o.to) T.playNote(n.midi, T0 + (n.start - fromBarStart) * spw, n.dur * spw * 0.95, 0.6);
      if (o.mode === 'play') {
        this.steps.forEach(s => s.act.forEach(n => exp.push({ n, s, t: s.at, hit: false })));
        I.expect(this.steps[0].act.map(n => n.midi));
        const win = Math.max(0.16, 0.35 * beatW * spw);
        this.off = I.on(ev => {
          if (!this.alive) return;
          let best = null, bd = 1e9;
          for (const e of exp) {
            if (e.hit) continue;
            const same = e.n.midi === ev.midi || (ev.src === 'mic' && S.settings.lenient && (e.n.midi - ev.midi) % 12 === 0);
            const d = Math.abs(ev.t - e.t); if (same && d < win && d < bd) { best = e; bd = d; }
          }
          if (best) { best.hit = true; T.noteStat(best.n.midi, true); best.d = ev.t - best.t; this.res.deltas.push(best.d); this.res.correct += bd < 0.09 ? 1 : 0.7; if (bd < 0.09) this.res.perfect++; else this.res.good++; sc.mark([best.n], 'n-ok'); if (o.piano) o.piano.flash(ev.midi, 'ok'); }
          else if (ev.t > T0 - 0.2) {
            const near = exp.find(e => Math.abs(ev.t - e.t) < win * 1.5 && e.n.midi === ev.midi);
            if (near) return;
            const around = exp.filter(e => Math.abs(ev.t - e.t) < 1.2).map(e => e.n.midi);
            T.judgeWrong(ev, { exp: around, prev: [] }, () => {
              this.res.wrong++; if (o.piano) o.piano.flash(ev.midi, 'bad');
              const cur = this.steps.find(s => s.at > ev.t - win) || this.steps[this.steps.length - 1]; this.barMiss(cur.mm);
            });
          }
        });
        this.exp = exp; this.win = win;
      }
      // what the keyboard shows. Listen: exactly the keys that are sounding. Play-along: the next keys pale, solid when it's time to press.
      const at = n => T0 + (n.start - fromBarStart) * spw, lab = n => S.settings.labels ? (n.fing || '') : '';
      const vis = sc.notes.filter(n => o.hands.includes(n.hand) && n.mm >= o.from && n.mm <= o.to).map(n => ({ n, a: at(n), b: at(n) + Math.max(0.12, n.dur * spw * 0.9) }));
      const keys = now => {
        if (!o.piano) return;
        const l = [];
        if (o.mode === 'play') { const nx = this.steps[k + 1]; if (nx) nx.act.forEach(n => l.push({ m: n.midi, hand: n.hand, lab: lab(n), soon: true })); }
        for (const v of vis) if (v.a <= now + 0.02 && now < v.b) l.push({ m: v.n.midi, hand: v.n.hand, lab: lab(v.n) });
        o.piano.setDown(l);
      };
      if (o.piano) o.piano.setHints([]);
      let k = -1, cd = -1;
      const tick = () => {
        if (!this.alive) return;
        const now = c.currentTime;
        while (k + 1 < this.steps.length && this.steps[k + 1].at <= now + 0.02) {
          k++; const s = this.steps[k];
          sc.unmark('n-cur'); sc.mark(s.act, 'n-cur'); sc.box(s.mm);
          const nx = this.steps[k + 1];
          if (o.mode === 'play' && nx) I.expect(nx.act.map(n => n.midi).concat(s.act.map(n => n.midi)));
          if (o.onStep) o.onStep(k, this.steps.length);
        }
        keys(now);
        if (k < 0 && o.onCount) { const left = Math.ceil((T0 - now) / (beatW * spw)); if (left !== cd && left > 0) { cd = left; o.onCount(left); } }
        if (o.mode === 'play') for (const e of this.exp) if (!e.hit && !e.missed && now > e.t + this.win) { e.missed = true; if (I.status() !== 'keys' || this.res.correct || this.res.wrong) T.noteStat(e.n.midi, false); this.res.missed++; this.barMiss(e.s.mm); sc.mark([e.n], 'n-miss'); }
        if (now > endT + 0.4) { this.res.done = this.finished = true; return this.stop(); }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  // Decide whether an unexpected note is a real mistake. ctx: {exp:[midi], prev:Set|[], sounding:[midi], alive:()=>bool}
  // Decide whether an unexpected note is a real mistake. The listener only reports clear notes that weren't
  // expected ('other'); ringing notes, overtones and side-peaks are already filtered there.
  T.judgeWrong = (ev, ctx, flag) => {
    if (ev.src !== 'mic') return flag();
    if (ev.kind !== 'other') return;
    const prev = [...(ctx.prev || [])];
    if (prev.includes(ev.midi) || (S.settings.lenient && ctx.exp.some(q => (q - ev.midi) % 12 === 0))) return;
    flag();
  };
  T.Session = Session;
  T.scoreOf = res => res.total ? Math.max(0, Math.round(100 * (res.correct - 0.5 * res.wrong) / res.total)) : 0;
  T.waitAcc = res => (res.correct + res.wrong) ? Math.round(100 * res.correct / (res.correct + res.wrong)) : 0;
})();
