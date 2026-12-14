// 메뉴 화면 소리 (Day 62 보완 2, 홍섬 님이 "소리 고르기" 페이지에서 고름)
//  - 버튼 소리: 유리 세트(가). 누를 수 있는 곳(손가락 모양 커서)을 누르면 "고르기", 뒤로 버튼은 "뒤로", 주 버튼(.main 등)은 "확인"
//  - 배경음: 구역마다 다른 곡(아래 TRACK), 떠날 때 페이드아웃, 다시 오면 흐른 시간만큼 이어서 (Day 62 보완 3)
//  - 폰은 화면을 한 번 눌러야 소리가 나서, 첫 터치 때 배경음이 스르륵 시작됨
//  - 크기는 설정의 음악 크기(배경음)·효과음 크기(버튼) (rhythm4.settings)
// 메뉴 화면(title·temple·hall·levels·select·settings·result)이 tb.js 다음에 읽음. 게임 화면 효과음은 js/audio/sfx.js
(() => {
  const CFG = { bgmVol: 0.55, uiVol: 1, fadeSec: 1.2, outSec: 0.45, lookSec: 1.5 };
  let ctx = null, verb = null, bgm = null, nbuf = null, timer = 0, nextT = 0, bar = 0, started = false;
  const vols = () => {
    try { const s = JSON.parse(localStorage.getItem('rhythm4.settings') || '{}'); return { m: (s.musicVolume ?? 100) / 100, s: (s.sfxVolume ?? 100) / 100 }; } catch (e) { return { m: 1, s: 1 }; }
  };
  let V = vols();

  function make() {
    if (ctx) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 지원 안 함 */ }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = new C();
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb = ctx.createConvolver(); verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg).connect(ctx.destination);
    bgm = ctx.createGain(); bgm.gain.value = 0.0001; bgm.connect(ctx.destination);
    const bw = ctx.createGain(); bw.gain.value = 0.6; bgm.connect(bw).connect(verb);
  }

  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function osc(type, f, t, a, peak, d, out, wet = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, a, peak, d);
    o.connect(g).connect(out);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
    o.start(t); o.stop(t + a + d + 0.05); return o;
  }
  function noise(t, d, peak, type, f, q, out, wet = 0) {
    if (!nbuf) { nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = nbuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nbuf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, 0.002, peak, d);
    s.connect(fl).connect(g).connect(out);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
    s.start(t); s.stop(t + d + 0.05); return fl;
  }

  // ---- 버튼 소리: 유리 (가) ----
  const UI = {
    select: (t, v) => osc('sine', 1760, t, 0.001, 0.12 * v, 0.08, ctx.destination, 0.3),
    confirm: (t, v) => { osc('sine', 1319, t, 0.001, 0.14 * v, 0.2, ctx.destination, 0.4); osc('sine', 1976, t + 0.06, 0.001, 0.12 * v, 0.3, ctx.destination, 0.4); },
    back: (t, v) => { osc('sine', 1319, t, 0.001, 0.12 * v, 0.15, ctx.destination, 0.3); osc('sine', 880, t + 0.06, 0.001, 0.1 * v, 0.2, ctx.destination, 0.3); },
    swipe: (t, v) => { const f = noise(t, 0.25, 0.12 * v, 'bandpass', 900, 2, ctx.destination, 0.3); f.frequency.exponentialRampToValueAtTime(3500, t + 0.22); },
  };
  function ui(kind) {
    if (!ctx || ctx.state !== 'running' || V.s <= 0) return;
    UI[kind]?.(ctx.currentTime + 0.005, CFG.uiVol * V.s);
  }

  // ---- 배경음: 구역마다 다른 곡 (Day 62 보완 3, 홍섬 님 결정) ----
  //  타이틀 = 밤의 신전(M1), 신전·설정 = 성가 숨결(M3), 회랑·난이도의 방 = 오르골(M2), 곡 선택·결과 = 빛의 회랑(M4)
  //  "안 보일 때도 조용히 흐르는 중": 곡마다 처음 시작한 시각을 폰에 적어 두고(tb.bgm.곡), 다시 오면 그동안 흐른 만큼 지난 자리부터 이어 틂
  //  화면을 떠날 때는 fadeOut()으로 스르륵 작아짐 (각 화면의 넘어가기 직전에 부름)
  const M = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // 지나간 짧은 소리(종·박자)는 건너뜀. 화음(pad)은 중간부터 이어서 들림
  const live = (t) => t >= ctx.currentTime - 0.03;
  function pad(notes, t, dur, type = 'sawtooth', vol = 0.03, cut = 900) {
    if (t + dur * 1.05 <= ctx.currentTime) return;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.connect(bgm);
    for (const n of notes) for (const dt of [-7, 7]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = M(n); o.detune.value = dt;
      // 이미 지나간 앞부분은 지금 크기부터 (중간부터 이어 듣기)
      const now = ctx.currentTime, up = t + dur * 0.35, end = t + dur * 1.05;
      if (t >= now) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, up); }
      else if (up > now) { g.gain.setValueAtTime(Math.max(0.0001, vol * (now - t) / (up - t)), now); g.gain.linearRampToValueAtTime(vol, up); }
      else g.gain.setValueAtTime(Math.max(0.0001, vol * (end - now) / (end - up)), now);
      g.gain.linearRampToValueAtTime(0.0001, end);
      o.connect(g).connect(lp); o.start(Math.max(t, now)); o.stop(t + dur * 1.1);
    }
  }
  function bell(f, t, peak, d) {
    if (!live(t)) return;
    [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]].forEach(([m, v], i) => osc('sine', f * m, t, 0.002, peak * v, d / (1 + i * 0.8), bgm));
  }
  // 무작위 종도 같은 마디면 같은 소리 (다시 와도 같은 곡처럼)
  const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const TRACKS = {
    M1: { bar: 4, step(i, t) { // 밤의 신전: 잔잔한 화음 + 가끔 종
      const ch = CH[i % 4];
      pad(ch, t, 4); pad([ch[0] - 12], t, 4, 'triangle', 0.05, 400);
      const pent = [69, 72, 74, 76, 79, 81];
      for (let k = 0; k < 2; k++) if (rnd(i, k) < 0.7) bell(M(pent[Math.floor(rnd(i, k + 5) * pent.length)]), t + k * 2 + rnd(i, k + 9) * 0.5, 0.05, 2.5);
    } },
    M2: { bar: 2.4, step(i, t) { // 오르골
      const mel = [[76, 79, 84, 79, 76, 79, 83, 79], [74, 77, 81, 77, 72, 76, 79, 76], [72, 76, 79, 76, 71, 74, 79, 74], [69, 72, 76, 72, 71, 74, 77, 79]][i % 4];
      mel.forEach((n, k) => bell(M(n), t + k * 0.3, 0.06, 1.4));
      bell(M([48, 45, 43, 41][i % 4] + 12), t, 0.07, 2.2);
    } },
    M3: { bar: 5, step(i, t) { // 성가 숨결
      const ch = [[62, 65, 69], [58, 62, 65], [53, 57, 60], [60, 64, 67]][i % 4];
      pad(ch, t, 5, 'triangle', 0.05, 1600); pad([ch[0] - 24], t, 5, 'sine', 0.08, 300);
    } },
    M4: { bar: 2.4, step(i, t) { // 빛의 회랑
      const ch = CH[i % 4];
      pad(ch, t, 2.4, 'sawtooth', 0.022, 1100);
      for (let k = 0; k < 4; k++) {
        const kt = t + k * 0.6;
        if (live(kt)) { const o = osc('sine', 110, kt, 0.002, 0.35, 0.18, bgm); o.frequency.exponentialRampToValueAtTime(45, kt + 0.15); }
        if (live(kt + 0.3)) noise(kt + 0.3, 0.04, 0.06, 'highpass', 7000, 1, bgm);
      }
      [0, 1, 2, 1, 0, 2, 1, 2].forEach((x, k) => { if (live(t + k * 0.3)) osc('triangle', M(ch[x] + 12), t + k * 0.3, 0.003, 0.05, 0.25, bgm, 0.4); });
    } },
  };
  const page = (location.pathname.match(/(\w+)\.html$/) || [])[1] || 'title';
  const TRACK = { title: 'M1', temple: 'M3', settings: 'M3', hall: 'M2', levels: 'M2', select: 'M4', result: 'M4' }[page] || 'M4';
  // 이 곡이 "조용히 흐르기 시작한" 시각 (ms). 없으면 지금부터
  function origin() {
    const k = 'tb.bgm.' + TRACK;
    try { let v = +localStorage.getItem(k); if (!v) { v = Date.now(); localStorage.setItem(k, String(v)); } return v; } catch (e) { return Date.now(); }
  }
  function startBgm() {
    if (started || !ctx || ctx.state !== 'running') return;
    started = true;
    const tr = TRACKS[TRACK], t0 = ctx.currentTime;
    bgm.gain.setValueAtTime(0.0001, t0);
    bgm.gain.exponentialRampToValueAtTime(Math.max(0.0002, CFG.bgmVol * V.m), t0 + CFG.fadeSec);
    // 그동안 흐른 시간 → 지금 몇 번째 마디의 어디쯤인지
    const el = (Date.now() - origin()) / 1000;
    bar = Math.floor(el / tr.bar);
    nextT = t0 - (el - bar * tr.bar);
    const tick = () => { while (nextT < ctx.currentTime + CFG.lookSec) { tr.step(bar++, nextT); nextT += tr.bar; } };
    tick(); timer = setInterval(tick, 300);
  }
  function fadeOut(delayMs = 0) {
    if (!ctx || !started) return;
    const t = ctx.currentTime + delayMs / 1000;
    bgm.gain.cancelScheduledValues(t);
    bgm.gain.setTargetAtTime(0.0001, t, CFG.outSec / 4);
  }
  // 설정 화면에서 크기를 바꾸면 따라감
  setInterval(() => {
    const n = vols();
    if (n.m !== V.m && bgm && started) bgm.gain.setTargetAtTime(Math.max(0.0002, CFG.bgmVol * n.m), ctx.currentTime, 0.1);
    V = n;
  }, 700);
  // 뒤로 가기로 이 화면이 그대로 돌아오면(페이드아웃된 채) 다시 스르륵 크게
  addEventListener('pageshow', (e) => {
    if (!e.persisted || !ctx || !started) return;
    ctx.resume?.();
    bgm.gain.cancelScheduledValues(ctx.currentTime);
    bgm.gain.setTargetAtTime(Math.max(0.0002, CFG.bgmVol * V.m), ctx.currentTime, CFG.fadeSec / 4);
  });
  // 다른 앱으로 나가면 멈추고, 돌아오면 다시
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend?.(); else ctx.resume?.();
  });

  // 어떤 소리를 낼지: 뒤로·확인·고르기. 누를 수 없는 곳이면 null
  function kindOf(el) {
    for (let e = el, d = 0; e && e !== document.body && d < 6; e = e.parentElement, d++) {
      const id = (e.id || '').toLowerCase(), cl = typeof e.className === 'string' ? e.className : '';
      if (/back/.test(id) || /\bback\b/.test(cl)) return 'back';
      if (/\bmain\b/.test(cl) || /^(start|retry|go|play)$/.test(id)) return 'confirm';
      if (e.tagName === 'BUTTON' || e.tagName === 'A' || getComputedStyle(e).cursor === 'pointer') return 'select';
    }
    return null;
  }

  const first = /title\.html/.test(location.pathname);
  addEventListener('pointerdown', (e) => {
    make();
    if (!ctx) return;
    const go = () => { startBgm(); const k = first && !window.__tbMenuTouched ? 'confirm' : kindOf(e.target); window.__tbMenuTouched = true; if (k) ui(k); };
    if (ctx.state !== 'running') ctx.resume().then(go).catch(() => {}); else go();
  }, true);
  // iPhone은 손을 뗄 때만 소리를 허용하는 경우가 있어 한 번 더
  addEventListener('touchend', () => { if (ctx && ctx.state !== 'running') ctx.resume().then(startBgm).catch(() => {}); }, true);

  // 화면이 넘기기 소리를 원하면 window.TB_SOUND.swipe() (회랑·난이도의 방)
  window.TB_SOUND = { fadeOut, swipe: () => ui('swipe'), select: () => ui('select'), confirm: () => ui('confirm'), back: () => ui('back') };
})();
