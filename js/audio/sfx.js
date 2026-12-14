// 효과음 만들기 (Day 62 보완 2, 홍섬 님이 "소리 고르기" 페이지에서 고름). 파일 없이 Web Audio로 그 자리에서 만든다.
//  - clap: 키 소리 "손뼉 탁" (K5)
//  - sparkle: Perfect 때 "퍼펙트 반짝" (P1)
//  - angel: 곡 끝 빛기둥 "천사 화음 띵 없이" (B7)
// 메뉴 화면 소리(유리 버튼·빛의 회랑 배경음)는 menusound.js (메뉴는 모듈이 아닌 화면이 있어서 따로)
// 모든 함수: (ctx, t = 오디오 시각(초), vol = 크기 배율)

const verbs = new WeakMap();
const noises = new WeakMap();

// 신전 울림 (만든 잔향). 오디오마다 한 번만 만듦
function reverb(ctx) {
  let v = verbs.get(ctx);
  if (v) return v;
  const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  v = ctx.createConvolver();
  v.buffer = ir;
  const g = ctx.createGain();
  g.gain.value = 0.35;
  v.connect(g).connect(ctx.destination);
  verbs.set(ctx, v);
  return v;
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function osc(ctx, type, f, t, a, peak, d, wet = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  env(g, t, a, peak, d);
  o.connect(g).connect(ctx.destination);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(reverb(ctx)); }
  o.start(t);
  o.stop(t + a + d + 0.05);
  return o;
}

function noise(ctx, t, d, peak, type, f, q) {
  let buf = noises.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const x = buf.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    noises.set(ctx, buf);
  }
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf;
  fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  env(g, t, 0.002, peak, d);
  s.connect(fl).connect(g).connect(ctx.destination);
  s.start(t);
  s.stop(t + d + 0.05);
}

export function clap(ctx, t, vol = 1) {
  if (vol <= 0) return;
  noise(ctx, t, 0.06, 0.5 * vol, 'bandpass', 1400, 1.2);
  noise(ctx, t + 0.008, 0.04, 0.3 * vol, 'bandpass', 1100, 1.5);
}

export function sparkle(ctx, t, vol = 1) {
  if (vol <= 0) return;
  osc(ctx, 'sine', 3136, t, 0.001, 0.08 * vol, 0.12, 0.4);
  osc(ctx, 'sine', 4186, t + 0.03, 0.001, 0.05 * vol, 0.1, 0.4);
}

export function angel(ctx, t, vol = 1) {
  if (vol <= 0) return;
  for (const f of [392, 494, 587, 784]) {
    const o = osc(ctx, 'triangle', f, t, 0.9, 0.06 * vol, 1.8, 0.9);
    o.detune.value = Math.random() * 8 - 4;
  }
}
