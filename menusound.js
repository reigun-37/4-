// 메뉴 화면 소리 (Day 62 보완 2·3, Day 64 틀 하나 방식)
//  - 버튼 소리: 유리 세트(가). 누를 수 있는 곳(손가락 모양 커서)을 누르면 "고르기", 뒤로 버튼은 "뒤로", 주 버튼(.main 등)은 "확인", 회랑·난이도의 방 넘기기는 "넘기기"
//  - 배경음: 구역마다 다른 곡. 타이틀 = 밤의 신전(M1), 신전·설정 = 성가 숨결(M3), 회랑·난이도의 방 = 오르골(M2), 곡 선택·결과 = 빛의 회랑(M4). 게임 화면은 없음
//    곡은 안 들릴 때도 "조용히 흐르는 중"으로 쳐서(곡마다 처음 시작 시각 tb.bgm.M1~M4), 다시 들으면 그동안 흐른 만큼 지난 자리부터
//  - 크기는 설정의 음악 크기(배경음)·효과음 크기(버튼) (rhythm4.settings)
//
// 세 가지로 동작한다 (Day 64):
//  1) 틀(app.html, window.TB_HOST): 소리를 실제로 내는 곳. 틀은 계속 켜져 있고 안쪽 화면(iframe)만 바뀌므로 음악이 안 끊김.
//     같은 곡 구역으로 넘어가면 살짝 작아졌다 다시 커지고(duck), 다른 곡이면 페이드아웃 → 페이드인.
//     폰은 한 번 눌러야 소리가 나는데, 틀 안에서는 앱을 켜고 처음 한 번만 누르면 됨 (게임 화면도 틀의 소리를 같이 씀)
//  2) 틀 안의 메뉴 화면: 소리는 틀에 맡김 (window.parent.TB_SHELL)
//  3) 틀 없이 메뉴 화면을 바로 연 경우(예전 방식): 그 화면이 직접 소리를 냄. 넘어갈 때 페이드아웃, 다음 화면은 첫 터치 때 시작
// 메뉴 화면(title·temple·hall·levels·select·settings·result)이 tb.js 다음에, 틀(app.html)이 맨 처음에 읽음. 게임 화면 효과음은 js/audio/sfx.js
(() => {
  const CFG = { bgmVol: 0.55, uiVol: 1, fadeIn: 1.2, fadeOut: 0.9, duck: 0.35, duckSec: 0.25, unduckSec: 0.7, lookSec: 1.5 };
  const TRACK_OF = { title: 'M1', temple: 'M3', settings: 'M3', hall: 'M2', levels: 'M2', select: 'M4', result: 'M4' };
  const pageOf = (path) => ((path || '').match(/(\w+)\.html$/) || [])[1] || 'index';

  // 이 화면이 틀 안에 있으면 틀의 소리를 씀
  let SHELL = null;
  try { if (window.parent !== window && window.parent.TB_SHELL) SHELL = window.parent.TB_SHELL; } catch (e) { /* 다른 주소면 못 씀 */ }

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

  // ---------- 2) 틀 안의 메뉴 화면 ----------
  if (SHELL) {
    const page = pageOf(location.pathname);
    SHELL.enter(page);
    // 노치·홈 막대 자리: 틀 안 화면은 직접 모르므로 틀이 알려 준 값을 CSS 변수로 (--sa-top 등, 화면 CSS가 env() 대신 씀)
    const applySafe = () => { const s = SHELL.safe(); for (const k of ['top', 'right', 'bottom', 'left']) document.documentElement.style.setProperty('--sa-' + k, s[k] + 'px'); };
    applySafe(); addEventListener('resize', () => setTimeout(applySafe, 50));
    addEventListener('pointerdown', (e) => {
      const firstTouch = SHELL.touch(); // 처음 한 번은 소리 켜기 (누른 순간 안에서 불러야 함)
      const k = page === 'title' && firstTouch ? 'confirm' : kindOf(e.target);
      if (k) SHELL.ui(k);
    }, true);
    addEventListener('touchend', () => SHELL.touch(), true);
    window.TB_SOUND = { fadeOut: () => SHELL.leave(), swipe: () => SHELL.ui('swipe'), select: () => SHELL.ui('select'), confirm: () => SHELL.ui('confirm'), back: () => SHELL.ui('back'),
      preview: (url, start, len) => SHELL.preview?.(url, start, len), stopPreview: () => SHELL.stopPreview?.() };
    return;
  }

  // ---------- 소리 엔진 (1·3 공통) ----------
  let ctx = null, verb = null, nbuf = null, cur = null, want = null;
  const vols = () => {
    try { const s = JSON.parse(localStorage.getItem('rhythm4.settings') || '{}'); return { m: (s.musicVolume ?? 100) / 100, s: (s.sfxVolume ?? 100) / 100 }; } catch (e) { return { m: 1, s: 1 }; }
  };
  let V = vols();
  const bgmLevel = () => Math.max(0.0002, CFG.bgmVol * V.m);

  function make() {
    if (ctx) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 지원 안 함 */ }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = window.__tbAudioCtx = new C(); // 게임 화면(js/audio/audio.js)도 이 소리를 같이 씀
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb = ctx.createConvolver(); verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg).connect(ctx.destination);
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

  // 버튼 소리: 유리 (가)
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

  // 배경음 곡들. step(마디 번호, 시작 시각, 내보낼 곳)
  const M = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const live = (t) => t >= ctx.currentTime - 0.03; // 지나간 짧은 소리(종·박자)는 건너뜀. 화음은 중간부터 이어서
  function pad(out, notes, t, dur, type = 'sawtooth', vol = 0.03, cut = 900) {
    if (t + dur * 1.05 <= ctx.currentTime) return;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.connect(out);
    for (const n of notes) for (const dt of [-7, 7]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = M(n); o.detune.value = dt;
      const now = ctx.currentTime, up = t + dur * 0.35, end = t + dur * 1.05;
      if (t >= now) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, up); }
      else if (up > now) { g.gain.setValueAtTime(Math.max(0.0001, vol * (now - t) / (up - t)), now); g.gain.linearRampToValueAtTime(vol, up); }
      else g.gain.setValueAtTime(Math.max(0.0001, vol * (end - now) / (end - up)), now);
      g.gain.linearRampToValueAtTime(0.0001, end);
      o.connect(g).connect(lp); o.start(Math.max(t, now)); o.stop(t + dur * 1.1);
    }
  }
  function bell(out, f, t, peak, d) {
    if (!live(t)) return;
    [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]].forEach(([m, v], i) => osc('sine', f * m, t, 0.002, peak * v, d / (1 + i * 0.8), out));
  }
  const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; // 같은 마디면 같은 종소리
  const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const TRACKS = {
    M1: { bar: 4, step(i, t, out) { // 밤의 신전: 잔잔한 화음 + 가끔 종
      const ch = CH[i % 4];
      pad(out, ch, t, 4); pad(out, [ch[0] - 12], t, 4, 'triangle', 0.05, 400);
      const pent = [69, 72, 74, 76, 79, 81];
      for (let k = 0; k < 2; k++) if (rnd(i, k) < 0.7) bell(out, M(pent[Math.floor(rnd(i, k + 5) * pent.length)]), t + k * 2 + rnd(i, k + 9) * 0.5, 0.05, 2.5);
    } },
    M2: { bar: 2.4, step(i, t, out) { // 오르골
      const mel = [[76, 79, 84, 79, 76, 79, 83, 79], [74, 77, 81, 77, 72, 76, 79, 76], [72, 76, 79, 76, 71, 74, 79, 74], [69, 72, 76, 72, 71, 74, 77, 79]][i % 4];
      mel.forEach((n, k) => bell(out, M(n), t + k * 0.3, 0.06, 1.4));
      bell(out, M([48, 45, 43, 41][i % 4] + 12), t, 0.07, 2.2);
    } },
    M3: { bar: 5, step(i, t, out) { // 성가 숨결
      const ch = [[62, 65, 69], [58, 62, 65], [53, 57, 60], [60, 64, 67]][i % 4];
      pad(out, ch, t, 5, 'triangle', 0.05, 1600); pad(out, [ch[0] - 24], t, 5, 'sine', 0.08, 300);
    } },
    M4: { bar: 2.4, step(i, t, out) { // 빛의 회랑
      const ch = CH[i % 4];
      pad(out, ch, t, 2.4, 'sawtooth', 0.022, 1100);
      for (let k = 0; k < 4; k++) {
        const kt = t + k * 0.6;
        if (live(kt)) { const o = osc('sine', 110, kt, 0.002, 0.35, 0.18, out); o.frequency.exponentialRampToValueAtTime(45, kt + 0.15); }
        if (live(kt + 0.3)) noise(kt + 0.3, 0.04, 0.06, 'highpass', 7000, 1, out);
      }
      [0, 1, 2, 1, 0, 2, 1, 2].forEach((x, k) => { if (live(t + k * 0.3)) osc('triangle', M(ch[x] + 12), t + k * 0.3, 0.003, 0.05, 0.25, out, 0.4); });
    } },
  };
  // 곡이 "조용히 흐르기 시작한" 시각 (ms)
  function origin(id) {
    const k = 'tb.bgm.' + id;
    try { let v = +localStorage.getItem(k); if (!v) { v = Date.now(); localStorage.setItem(k, String(v)); } return v; } catch (e) { return Date.now(); }
  }
  // 곡 하나 틀기 (그동안 흐른 시간만큼 지난 자리부터, 스르륵 커짐)
  function startTrack(id) {
    const tr = TRACKS[id], t0 = ctx.currentTime;
    const bus = ctx.createGain(); bus.gain.value = 0.0001; bus.connect(ctx.destination);
    const bw = ctx.createGain(); bw.gain.value = 0.6; bus.connect(bw).connect(verb);
    bus.gain.setValueAtTime(0.0001, t0); bus.gain.exponentialRampToValueAtTime(bgmLevel(), t0 + CFG.fadeIn);
    const el = (Date.now() - origin(id)) / 1000;
    const p = { id, bus, bar: Math.floor(el / tr.bar), nextT: 0, timer: 0 };
    p.nextT = t0 - (el - p.bar * tr.bar);
    const tick = () => { while (p.nextT < ctx.currentTime + CFG.lookSec) { tr.step(p.bar++, p.nextT, bus); p.nextT += tr.bar; } };
    tick(); p.timer = setInterval(tick, 300);
    return p;
  }
  function stopTrack(p, sec = CFG.fadeOut) {
    if (!p) return;
    const t = ctx.currentTime;
    p.bus.gain.cancelScheduledValues(t); p.bus.gain.setTargetAtTime(0.0001, t, sec / 4);
    setTimeout(() => { clearInterval(p.timer); try { p.bus.disconnect(); } catch (e) { /* 이미 끊김 */ } }, sec * 1000 + 1500);
  }
  // 이 구역의 곡으로: 같은 곡이면 다시 커지고, 다른 곡이면 페이드아웃 → 페이드인. id 없음 = 음악 없음(게임 화면)
  function setTrack(id) {
    want = id;
    if (!ctx || ctx.state !== 'running') return;
    if (cur && cur.id === id) { const t = ctx.currentTime; cur.bus.gain.cancelScheduledValues(t); cur.bus.gain.setTargetAtTime(bgmLevel(), t, CFG.unduckSec / 4); return; }
    stopTrack(cur); cur = id ? startTrack(id) : null;
  }
  // 화면을 떠나는 중: 살짝 작아짐 (다음 화면이 같은 곡이면 다시 커지고, 다르면 마저 꺼짐)
  function duck() {
    if (!cur) return;
    const t = ctx.currentTime;
    cur.bus.gain.cancelScheduledValues(t); cur.bus.gain.setTargetAtTime(Math.max(0.0002, bgmLevel() * CFG.duck), t, CFG.duckSec / 4);
  }
  // 곡 미리듣기 (Day 69): 곡 선택에서 고른 곡의 start초부터 len초. 앞뒤는 스르륵, 끝나면 잠깐 쉬고 다시.
  //  그동안 메뉴 배경음은 꺼질 듯 작아졌다가, 미리듣기가 멈추면 다시 커짐. 풀어 둔 곡은 하나만 들고 있음 (폰 메모리)
  const PV = { url: null, buf: null, tok: 0, src: null, g: null, timer: 0, vol: 0.9, fadeIn: 0.8, fadeOut: 1.5, rest: 0.6 };
  function pvPlay(start, len) {
    const t = ctx.currentTime + 0.05, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = PV.buf; src.connect(g).connect(ctx.destination);
    const v = Math.max(0.0002, PV.vol * V.m), end = Math.min(len, PV.buf.duration - start);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + PV.fadeIn);
    g.gain.setValueAtTime(v, t + end - PV.fadeOut); g.gain.linearRampToValueAtTime(0.0001, t + end);
    src.start(t, start, end); PV.src = src; PV.g = g;
    PV.timer = setTimeout(() => pvPlay(start, len), (end + PV.rest) * 1000);
  }
  function stopPreview(sec = 0.5) {
    PV.tok++; clearTimeout(PV.timer);
    if (PV.src && ctx) { const t = ctx.currentTime; PV.g.gain.cancelScheduledValues(t); PV.g.gain.setValueAtTime(PV.g.gain.value, t); PV.g.gain.linearRampToValueAtTime(0.0001, t + sec); try { PV.src.stop(t + sec + 0.05); } catch (e) { /* 끝남 */ } }
    const was = !!PV.src || PV.url; PV.src = null; PV.url = null; PV.buf = null;
    if (was && cur && ctx) { const t = ctx.currentTime; cur.bus.gain.cancelScheduledValues(t); cur.bus.gain.setTargetAtTime(bgmLevel(), t, CFG.unduckSec / 4); }
  }
  async function preview(url, start, len) {
    if (!ctx || PV.url === url) return;
    stopPreview(0.4);
    const tok = PV.tok; PV.url = url;
    if (cur) { const t = ctx.currentTime; cur.bus.gain.cancelScheduledValues(t); cur.bus.gain.setTargetAtTime(0.0002, t, 0.15); }
    try {
      const ab = await (await fetch(url)).arrayBuffer();
      if (tok !== PV.tok) return;
      const buf = await new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no));
      if (tok !== PV.tok) return;
      PV.buf = buf; pvPlay(start, len);
    } catch (e) { if (tok === PV.tok) stopPreview(0.2); }
  }

  // 소리 켜기 (누른 순간 안에서). 처음 켜지는 터치면 true
  let unlocked = false;
  function touch() {
    make();
    if (!ctx) return false;
    const was = unlocked;
    unlocked = true;
    if (ctx.state !== 'running') ctx.resume().then(() => setTrack(want)).catch(() => {});
    else if (!was) setTrack(want);
    return !was;
  }
  // 설정 화면에서 크기를 바꾸면 따라감
  setInterval(() => {
    const n = vols();
    const changed = n.m !== V.m;
    V = n;
    if (changed && cur && ctx) cur.bus.gain.setTargetAtTime(bgmLevel(), ctx.currentTime, 0.1);
  }, 700);
  // 다른 앱으로 나가면 멈추고, 돌아오면 다시
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend?.(); else ctx.resume?.();
  });

  // ---------- 1) 틀 ----------
  if (window.TB_HOST) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    const addProbe = () => document.body.appendChild(probe);
    if (document.body) addProbe(); else document.addEventListener('DOMContentLoaded', addProbe);
    window.TB_SHELL = {
      enter: (page) => { stopPreview(0.3); setTrack(TRACK_OF[page] || null); },
      leave: () => { stopPreview(0.4); duck(); },
      preview, stopPreview,
      ui, touch,
      track: () => cur?.id ?? null, // 지금 틀고 있는 곡 (확인용)
      safe: () => {
        if (!probe.isConnected) return { top: 0, right: 0, bottom: 0, left: 0 };
        const cs = getComputedStyle(probe), px = (v) => Math.round(parseFloat(v) || 0);
        return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
      },
    };
    addEventListener('pointerdown', touch, true);
    addEventListener('touchend', touch, true);
    return;
  }

  // ---------- 3) 틀 없이 바로 연 메뉴 화면 (예전 방식) ----------
  const page = pageOf(location.pathname);
  want = TRACK_OF[page] || null;
  addEventListener('pointerdown', (e) => {
    const first = touch();
    const k = page === 'title' && first ? 'confirm' : kindOf(e.target);
    if (!ctx || !k) return;
    if (ctx.state === 'running') ui(k); else ctx.resume().then(() => ui(k)).catch(() => {});
  }, true);
  addEventListener('touchend', () => touch(), true);
  addEventListener('pageshow', (e) => { if (e.persisted && ctx) { ctx.resume?.(); cur = null; setTrack(want); } });
  window.TB_SOUND = { fadeOut: () => { stopPreview(0.4); if (cur) { stopTrack(cur, 0.45); cur = null; } }, swipe: () => ui('swipe'), select: () => ui('select'), confirm: () => ui('confirm'), back: () => ui('back'), preview, stopPreview };
})();
