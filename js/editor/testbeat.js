// 시험 비트 (Day 29 에디터): 박자선 맞추기 연습용으로 코드로 직접 만든 짧은 비트.
// 정답 BPM·오프셋(config.editor.testBeat)을 일부러 기본값(120, 0)과 다르게 해서, 맞추는 연습과 확인을 할 수 있다.
// 박마다 킥(둥), 2·4박 스네어(탁), 8분음표마다 하이햇(츠), 마디 첫 박에 높은 벨.

export function makeTestBeat(ctx, { bpm, offsetSec, lengthSec }) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.round(rate * lengthSec), rate);
  const d = buf.getChannelData(0);
  const spb = 60 / bpm;
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const add = (startSec, durSec, fn) => {
    const s0 = Math.round(startSec * rate);
    const n = Math.round(durSec * rate);
    for (let i = 0; i < n && s0 + i < d.length; i++) if (s0 + i >= 0) d[s0 + i] += fn(i / rate);
  };
  for (let k = 0; offsetSec + k * spb < lengthSec; k++) {
    const t = offsetSec + k * spb;
    // 킥: 높은 음에서 낮은 음으로 빠르게 내려가는 둥
    let ph = 0;
    add(t, 0.2, (x) => {
      ph += (2 * Math.PI * (50 + 120 * Math.exp(-x * 30))) / rate;
      return Math.sin(ph) * Math.exp(-x * 22) * 0.9;
    });
    if (k % 2 === 1) add(t, 0.15, (x) => noise() * Math.exp(-x * 25) * 0.45); // 스네어
    if (k % 4 === 0) add(t, 0.3, (x) => Math.sin(2 * Math.PI * 1320 * x) * Math.exp(-x * 10) * 0.25); // 벨
    for (const h of [0, 0.5]) add(t + h * spb, 0.04, (x) => noise() * Math.exp(-x * 120) * 0.18); // 하이햇
  }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i]));
  return buf;
}
