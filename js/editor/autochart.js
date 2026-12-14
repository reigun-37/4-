// 자동 채보 (Day 47): 연 음악을 폰 안에서 분석해 노트 초안을 만든다. 인터넷·AI 서버 없이 계산만으로.
//  1) analyze: 음악을 작은 칸(약 12ms)으로 나눠 소리가 "새로 튀어나오는" 세기(북·스네어·하이햇 같은 박)를 구함
//     낮은 소리(킥)·중간·높은 소리(하이햇)를 따로 재서 합침. 칸마다 소리 크기(RMS)도 같이 (조용한 곳·센 곳 구분)
//  2) detectOffset: 사용자가 넣은 BPM으로 박자선을 밀어 보며 박이 가장 잘 맞는 자리(오프셋)와 마디 첫 박을 찾음
//  3) makeAutoChart: 난이도(1~100)로 노트 수·간격·동시 노트·롱노트·면 전환 간격을 정하고,
//     마디마다 소리가 센 박자 칸부터 골라 노트를 놓음. 두 엄지 기준(왼손 칸·오른손 칸 나눔), 동시 노트는 최대 2개
//  난이도 느낌 (홍섬 님): 1~30 저렙, ~40 중저렙, ~50 중렙, ~60 중고렙, ~70 고렙, ~85 초고렙, ~95 사람인가?,
//   ~98 전세계 깰 수 있는 사람 50명 이내, ~100 클리어자 10명 이내. 숫자 표는 config.editor.auto

const N = 512;           // 한 번에 보는 소리 길이 (약 23ms, 22kHz 기준)
const HOP = 128;          // 칸 간격 (약 5.8ms)
const TARGET_RATE = 22050;
const LAG = 0.018;       // 소리 변화는 실제 소리보다 조금 일찍 잡혀서 그만큼 뒤로 (시험 비트로 맞춤)

// ---- FFT (소리를 높낮이별로 나누기) ----
function makeFFT(n) {
  const rev = new Uint32Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = -Math.sin((2 * Math.PI * i) / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let s = 0; s < n; s += size) {
        for (let k = 0; k < half; k++) {
          const wr = cos[k * step], wi = sin[k * step];
          const a = s + k, b = a + half;
          const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
        }
      }
    }
  };
}

// 큰 값 순서로 p(0~1) 위치의 값
function quantile(arr, p) {
  const a = Array.from(arr).sort((x, y) => x - y);
  if (!a.length) return 0;
  return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))];
}

// ---- 1) 음악 분석 ----
// buffer: AudioBuffer (또는 같은 모양: sampleRate, length, numberOfChannels, getChannelData)
export function analyze(buffer) {
  const r = Math.max(1, Math.round(buffer.sampleRate / TARGET_RATE));
  const sr = buffer.sampleRate / r;
  const len = Math.floor(buffer.length / r);
  const mono = new Float32Array(len);
  const chs = buffer.numberOfChannels;
  for (let c = 0; c < chs; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (let j = 0; j < r; j++) s += d[i * r + j];
      mono[i] += s / r / chs;
    }
  }
  const frames = Math.max(0, Math.floor((len - N) / HOP) + 1);
  const fft = makeFFT(N);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const binHz = sr / N;
  const bandOf = new Uint8Array(N / 2); // 0 낮음(킥) 1 중간 2 높음(하이햇) 3 안 씀
  for (let k = 0; k < N / 2; k++) {
    const hz = k * binHz;
    bandOf[k] = hz < 30 ? 3 : hz < 150 ? 0 : hz < 2500 ? 1 : 2;
  }
  const bandN = [0, 0, 0];
  for (let k = 0; k < N / 2; k++) if (bandOf[k] < 3) bandN[bandOf[k]]++;
  const flux = [new Float32Array(frames), new Float32Array(frames), new Float32Array(frames)];
  const rms = new Float32Array(frames);
  const re = new Float32Array(N), im = new Float32Array(N);
  let prev = new Float32Array(N / 2), cur = new Float32Array(N / 2);
  for (let f = 0; f < frames; f++) {
    const o = f * HOP;
    let sq = 0;
    for (let i = 0; i < N; i++) { const v = mono[o + i]; sq += v * v; re[i] = v * win[i]; im[i] = 0; }
    rms[f] = Math.sqrt(sq / N);
    fft(re, im);
    for (let k = 0; k < N / 2; k++) {
      const m = Math.log1p(100 * Math.hypot(re[k], im[k]));
      cur[k] = m;
      const b = bandOf[k];
      if (b < 3 && f > 0) { const d = m - prev[k]; if (d > 0) flux[b][f] += d; }
    }
    const t = prev; prev = cur; cur = t;
  }
  // 높낮이별로 크기를 맞추고, 주변 평균을 빼서 "튀어나온" 부분만 남김
  const avgWin = Math.round(0.25 * sr / HOP);
  const clean = (x, n) => {
    for (let f = 0; f < frames; f++) x[f] /= n;
    const top = quantile(x, 0.99) || 1;
    const out = new Float32Array(frames);
    let sum = 0;
    const pre = new Float64Array(frames + 1);
    for (let f = 0; f < frames; f++) { sum += x[f]; pre[f + 1] = sum; }
    for (let f = 0; f < frames; f++) {
      const a = Math.max(0, f - avgWin), b = Math.min(frames, f + avgWin + 1);
      const mean = (pre[b] - pre[a]) / (b - a);
      out[f] = Math.max(0, (x[f] - mean) / top);
    }
    return out;
  };
  const low = clean(flux[0], bandN[0]), mid = clean(flux[1], bandN[1]), high = clean(flux[2], bandN[2]);
  const env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) env[f] = low[f] + mid[f] + 0.8 * high[f];
  const top = quantile(env, 0.98) || 1;
  for (let f = 0; f < frames; f++) env[f] = Math.min(1.5, env[f] / top);
  const loud = quantile(rms, 0.9) || 1;
  return { frames, hopSec: HOP / sr, t0: N / 2 / sr + LAG, env, low, high, rms, loud, duration: buffer.length / buffer.sampleRate };
}

// t초 근처(±w초)에서 가장 센 값
function at(an, arr, t, w = 0.025) {
  const a = Math.max(0, Math.floor((t - w - an.t0) / an.hopSec)), b = Math.min(an.frames - 1, Math.ceil((t + w - an.t0) / an.hopSec));
  let m = 0;
  for (let f = a; f <= b; f++) if (arr[f] > m) m = arr[f];
  return m;
}
// t0~t1초 평균 소리 크기 (곡에서 큰 편 소리 = 1)
function loudness(an, t0, t1) {
  const a = Math.max(0, Math.floor((t0 - an.t0) / an.hopSec)), b = Math.min(an.frames, Math.ceil((t1 - an.t0) / an.hopSec));
  if (b <= a) return 0;
  let s = 0;
  for (let f = a; f < b; f++) s += an.rms[f];
  return s / (b - a) / an.loud;
}

// ---- 2) 오프셋 찾기 ----
// BPM이 정해졌을 때 0박이 몇 초인지. 박마다 센 소리(특히 킥)가 오는 자리를 찾고, 그중 마디 첫 박을 고름
export function detectOffset(an, bpm) {
  const beat = 60 / bpm;
  let best = 0, bestS = -1;
  for (let ph = 0; ph < beat; ph += 0.004) {
    let s = 0;
    for (let t = ph; t < an.duration; t += beat) s += at(an, an.env, t, 0.012) + at(an, an.low, t, 0.012);
    if (s > bestS) { bestS = s; best = ph; }
  }
  let down = 0, downS = -1;
  for (let d = 0; d < 4; d++) {
    let s = 0;
    for (let t = best + d * beat; t < an.duration; t += 4 * beat) s += at(an, an.low, t, 0.012) + 0.5 * at(an, an.env, t, 0.012);
    if (s > downS) { downS = s; down = d; }
  }
  return Math.round((best + down * beat) * 1000) / 1000;
}

// 난이도 표 사이를 곧게 이어서 값 구하기
function lerpTable(levels, vals, L) {
  if (L <= levels[0]) return vals[0];
  for (let i = 1; i < levels.length; i++) {
    if (L <= levels[i]) {
      const k = (L - levels[i - 1]) / (levels[i] - levels[i - 1]);
      return vals[i - 1] + (vals[i] - vals[i - 1]) * k;
    }
  }
  return vals[vals.length - 1];
}
export function levelParams(cfg, L) {
  const p = {};
  for (const [k, vals] of Object.entries(cfg.table)) if (k !== 'level') p[k] = lerpTable(cfg.table.level, vals, L);
  p.faceBars = (cfg.faceBars.find((f) => L <= f[0]) ?? cfg.faceBars[cfg.faceBars.length - 1])[1];
  p.jacks = L >= cfg.jackLevel;
  p.opposite = L >= cfg.oppositeLevel;
  return p;
}

function gimParams(g, L) {
  const p = {};
  for (const [k, vals] of Object.entries(g.table)) if (k !== 'level') p[k] = lerpTable(g.table.level, vals, L);
  return p;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 3) 채보 만들기 ----
//  an: analyze 결과, tempo: 박자↔초 (Tempo), level 1~100, mode 4 | 6
//  faceCols(face): 그 면을 아래로 돌렸을 때 왼쪽→오른쪽 칸 목록 [{ side, lane }] (4면), sixCols: 6키 칸 목록
//  cfg: config.editor.auto
// maxSpeed: 변속 기믹의 가장 빠른 배속 (없으면 4배). 채보마다 따로 줄 때만 (Day 69 보완 3: Vol.1 다시 짤 때 1.5배)
export function makeAutoChart(an, tempo, { level, mode, faceCols, sixCols, seed = 1, cfg, withGimmicks = true, maxSpeed = 4 }) {
  const L = Math.min(100, Math.max(1, Math.round(level)));
  const P = levelParams(cfg, L);
  const G = gimParams(cfg.gim, L);
  const strength = new Map(); // 노트 → 박 세기 (레이저 고를 때)
  const hold = new Map(); // 노트 → { hand(0 왼손·1 오른손), t, face, chord } 롱노트 늘리기용 (Day 69 보완 2)
  const rand = rng(seed * 7919 + L * 104729 + Math.round(an.duration * 10));
  const bpmAt = (b) => tempo.points[tempo.indexAtBeat(b)].bpm;
  const firstBeat = Math.max(0, Math.ceil(tempo.secToBeat(Math.max(cfg.startSec, firstSound(an)))));
  const lastBeat = Math.floor(tempo.secToBeat(an.duration - cfg.endSec));
  const minGap = P.gap;

  // 박자 칸 단위: 노트 사이가 넓은 난이도는 4분·8분음표 자리에만
  const unitOf = (b) => {
    const beatSec = 60 / bpmAt(b);
    return minGap >= beatSec * 0.9 ? 1 : minGap >= beatSec * 0.45 ? 0.5 : 0.25;
  };

  // 마디마다 소리 센 자리부터 고르기
  const picked = []; // { beat, t, s }
  const near = (t) => picked.some((p) => Math.abs(p.t - t) < minGap - 1e-6);
  for (let bar = Math.floor(firstBeat / 4) * 4; bar < lastBeat; bar += 4) {
    const t0 = tempo.beatToSec(bar), t1 = tempo.beatToSec(bar + 4);
    const q = loudness(an, t0, t1);
    if (q < cfg.quietBar) continue; // 거의 조용한 마디는 비움
    const target = Math.round(P.nps * (t1 - t0) * Math.min(1.15, Math.max(0.3, 0.35 + 0.75 * q)));
    const unit = unitOf(bar);
    const cands = [];
    for (let b = bar; b < bar + 4 - 1e-9; b += unit) {
      if (b < firstBeat || b > lastBeat) continue;
      const t = tempo.beatToSec(b);
      const s = at(an, an.env, t);
      if (s < cfg.minStrength) continue;
      const onBeat = Math.abs(b - Math.round(b)) < 1e-9;
      const score = s + (onBeat ? 0.12 : 0) + (b === bar ? 0.2 : 0) + rand() * 0.05;
      cands.push({ beat: b, t, s, score });
    }
    cands.sort((a, b) => b.score - a.score);
    let n = 0;
    for (const c of cands) {
      if (n >= target) break;
      if (near(c.t)) continue;
      picked.push(c);
      n++;
    }
  }
  picked.sort((a, b) => a.t - b.t);

  // 면 전환 (4면): faceBars마디마다 다른 면으로. 전환 앞뒤 safe초는 비움 (폰 돌리는 시간)
  const switches = []; // { beat, t, face }
  let faces = ['left']; // 첫 면은 왼쪽 (Day 57 보완, 4면도 가로로 들고 시작)
  if (mode === 4 && picked.length) {
    let face = 'left';
    const startBar = Math.floor(picked[0].beat / 4) * 4;
    for (let b = startBar + P.faceBars * 4; b < lastBeat - 4; b += P.faceBars * 4) {
      const opts = ['bottom', 'top', 'left', 'right'].filter((f) => f !== face && (P.opposite || f !== OPP[face]));
      face = opts[Math.floor(rand() * opts.length)];
      switches.push({ beat: b, t: tempo.beatToSec(b), face });
    }
    for (const s of switches) {
      for (let i = picked.length - 1; i >= 0; i--) {
        if (picked[i].t >= s.t - P.safe / 2 && picked[i].t < s.t + P.safe / 2) picked.splice(i, 1);
      }
    }
    faces = switches.map((s) => s.face);
  }
  const faceAt = (t) => {
    let f = 'left';
    for (const s of switches) if (t >= s.t - P.safe / 2) f = s.face;
    return f;
  };
  const nextSwitch = (t) => switches.find((s) => s.t - P.safe / 2 > t);

  // 칸 고르기: 왼손 칸(왼쪽 절반)·오른손 칸(오른쪽 절반). 빠르면 손을 번갈아, 아니면 낮은 소리는 왼손·높은 소리는 오른손 쪽으로
  const notes = [];
  let lastHand = 1, lastT = -9;
  const lastCol = [null, null], lastHandT = [-9, -9];
  const pickCol = (list, hand, t) => {
    const ok = list.filter((c) => P.jacks || !(lastCol[hand] && same(c, lastCol[hand]) && t - lastHandT[hand] < cfg.jackSec));
    const from = ok.length ? ok : list;
    return from[Math.floor(rand() * from.length)];
  };
  for (let i = 0; i < picked.length; i++) {
    const p = picked[i];
    const cols = mode === 6 ? sixCols : faceCols(faceAt(p.t));
    const half = Math.floor(cols.length / 2);
    const hands = [cols.slice(0, half), cols.slice(cols.length - half)];
    const gap = p.t - lastT;
    let hand;
    if (gap < cfg.alternateSec) hand = 1 - lastHand;
    else {
      const lo = at(an, an.low, p.t), hi = at(an, an.high, p.t);
      hand = lo > hi * 1.2 ? 0 : hi > lo * 1.2 ? 1 : (rand() < 0.5 ? 0 : 1);
      if (rand() < 0.3) hand = 1 - hand;
    }
    const col = pickCol(hands[hand], hand, p.t);
    const note = { beat: rnd(p.beat), side: col.side, lane: col.lane, type: 'tap' };
    hold.set(note, { hand, t: p.t, face: mode === 6 ? 'six' : faceAt(p.t) });
    notes.push(note);
    lastCol[hand] = col; lastHandT[hand] = p.t; lastHand = hand; lastT = p.t;
    const prevT = i > 0 ? picked[i - 1].t : -9, nextT = i + 1 < picked.length ? picked[i + 1].t : Infinity;
    // 동시 노트: 센 소리이고 앞뒤가 너무 붙어 있지 않을 때, 다른 손 칸에
    if (rand() < P.chord && p.s >= cfg.chordStrength && p.t - prevT >= minGap * 1.5 && nextT - p.t >= minGap * 1.5) {
      const other = 1 - hand;
      const c2 = pickCol(hands[other].filter((c) => !same(c, col)), other, p.t);
      if (c2) { const n2 = { beat: rnd(p.beat), side: c2.side, lane: c2.lane, type: 'tap' }; notes.push(n2); hold.set(n2, { hand: other, t: p.t, face: mode === 6 ? 'six' : faceAt(p.t), chord: true }); lastCol[other] = c2; lastHandT[other] = p.t; }
      continue;
    }
    // 롱노트: 다음 노트까지 1박 넘게 비어 있고 소리가 이어질 때. 다음 노트 반 박 전(또는 면 전환 전)에 끝남
    const bpmHere = bpmAt(p.beat);
    const nextBeat = i + 1 < picked.length ? picked[i + 1].beat : lastBeat;
    let endBeat = Math.floor((nextBeat - 0.5) / unitOf(p.beat)) * unitOf(p.beat);
    const sw = nextSwitch(p.t);
    if (sw) endBeat = Math.min(endBeat, Math.floor(tempo.secToBeat(sw.t - P.safe / 2) - 0.5));
    const lenSec = (endBeat - p.beat) * 60 / bpmHere;
    if (endBeat - p.beat >= 1 && lenSec >= cfg.longMinSec) {
      if (rand() < P.long && loudness(an, p.t, tempo.beatToSec(endBeat)) >= cfg.longLoud) {
        Object.assign(note, { type: 'long', end: rnd(endBeat) });
        // 탭→롱 (Day 48): 탭처럼 보이다가 누르면 롱노트
        if (withGimmicks && L >= cfg.gim.unlock.convert && rand() < G.t2l) note.attr = 'tapToLong';
      } else if (withGimmicks && L >= cfg.gim.unlock.convert && rand() < G.fake) {
        // 롱→탭 (Day 48): 롱노트처럼 보이지만 누르는 순간 끝
        Object.assign(note, { type: 'long', end: rnd(endBeat), attr: 'longToTap' });
      }
    }
    strength.set(note, p.s);
  }
  moreLongs();
  const gimmicks = withGimmicks ? decorate() : [];
  notes.sort((a, b) => a.beat - b.beat);
  return { notes, gimmicks, switches: switches.length, faces, offsetUsed: tempo.offset, params: P };

  // ---- 롱노트 늘리기 (Day 69 보완 2, 홍섬 님: 채보마다 10~15%) ----
  //  위에서 놓은 롱노트가 모자라면, 센 박의 탭을 골라 한 손으로 누르고 있게 바꿈 (다른 손은 계속 칠 수 있음).
  //  같은 손 쪽(같은 면의 같은 절반) 다음 노트 반 박 전까지, 1~4박, 면 전환 전에 끝남. 동시 노트·속성 노트는 안 바꿈
  //  비율은 cfg.longShare (난이도 낮으면 15%, 높으면 10%). 따로 굴리는 주사위를 써서 다른 노트·기믹 모양은 그대로
  function moreLongs() {
    const S = cfg.longShare;
    if (!S) return;
    const share = lerpTable(S.level, S.share, L);
    const real = notes.filter((n) => n.attr !== 'trap');
    const want = Math.round(real.length * share) - real.filter((n) => n.type === 'long' && n.attr !== 'longToTap').length;
    if (want <= 0) return;
    const r2 = rng(seed * 31337 + L * 7 + 11);
    const cands = notes.filter((n) => n.type === 'tap' && !n.attr && hold.get(n) && !hold.get(n).chord)
      .map((n) => ({ n, k: (strength.get(n) ?? 0) + r2() * 0.6 })).sort((a, b) => b.k - a.k).map((c) => c.n);
    let made = 0;
    for (const n of cands) {
      if (made >= want) break;
      const h = hold.get(n);
      const unit = unitOf(n.beat);
      // 같은 손 쪽 다음 노트 (같은 면·같은 절반), 같은 칸 노트
      let limit = lastBeat;
      for (const m of notes) {
        if (m === n || m.beat <= n.beat + 1e-9) continue;
        const hm = hold.get(m);
        if ((hm && hm.face === h.face && hm.hand === h.hand) || same(m, n)) { limit = Math.min(limit, m.beat); }
        if (m.type === 'long' && same(m, n)) limit = Math.min(limit, m.beat);
      }
      // 이미 그 손이 누르고 있는 롱노트와 겹치지 않게
      if (notes.some((m) => m !== n && m.type === 'long' && m.beat < n.beat && m.end > n.beat - 0.5 && hold.get(m)?.face === h.face && hold.get(m)?.hand === h.hand)) continue;
      let end = Math.min(n.beat + S.maxBeats, limit - S.gapBeats);
      const sw = nextSwitch(h.t);
      if (sw) end = Math.min(end, tempo.secToBeat(sw.t - P.safe / 2) - 0.5);
      end = Math.floor(end / unit + 1e-9) * unit;
      if (end - n.beat < 1 - 1e-9) continue;
      // 1~4박 중 고르기 (2박쯤이 많게)
      const opts = [1, 1.5, 2, 2, 3, 4].filter((d) => n.beat + d <= end + 1e-9);
      const d = opts[Math.floor(r2() * opts.length)];
      if ((d * 60) / bpmAt(n.beat) < S.minSec) continue;
      n.type = 'long'; n.end = rnd(n.beat + d);
      if (withGimmicks && L >= cfg.gim.unlock.convert && r2() < G.t2l) n.attr = 'tapToLong';
      made++;
    }
    // 촘촘한 채보: 그래도 모자라면 같은 손 쪽 탭을 2개(난이도 8.0 이상은 4개)까지 빼고 롱노트로 (그 손은 누르고 있고 다른 손이 침)
    for (const n of cands) {
      if (made >= want) break;
      if (n.type !== 'tap' || !notes.includes(n)) continue;
      const h = hold.get(n);
      const d = [1, 1.5, 2][Math.floor(r2() * 3)];
      const end = n.beat + d;
      const sw = nextSwitch(h.t);
      if (sw && tempo.beatToSec(end + 0.5) > sw.t - P.safe / 2) continue;
      if (end > lastBeat) continue;
      const inSpan = notes.filter((m) => m !== n && m.beat > n.beat + 1e-9 && m.beat <= end + S.gapBeats + 1e-9 && ((hold.get(m)?.face === h.face && hold.get(m)?.hand === h.hand) || same(m, n)));
      if (inSpan.length > (L >= 80 ? 4 : 2) || inSpan.some((m) => m.type !== 'tap' || m.attr)) continue;
      if (notes.some((m) => m !== n && m.type === 'long' && m.beat < n.beat && m.end > n.beat - 0.5 && hold.get(m)?.face === h.face && hold.get(m)?.hand === h.hand)) continue;
      for (const m of inSpan) notes.splice(notes.indexOf(m), 1);
      n.type = 'long'; n.end = rnd(end);
      if (withGimmicks && L >= cfg.gim.unlock.convert && r2() < G.t2l) n.attr = 'tapToLong';
      made++;
    }
  }

  // ---- 기믹·속성 (Day 48) ----
  //  4마디(16박)씩 끊어 보며: 앞 구간보다 소리가 확 세지면(후렴 시작) 빠른 변속 + 첫 노트 레이저,
  //  조용하면 느린 변속이나 원근 변화, 나머지는 난이도에 따라 고른 확률로 아무 기믹. 95부터 두 개 겹침
  //  함정은 노트 사이 빈 박, 지금 면의 칸에. 레이저는 센 박 노트에 조금씩
  function decorate() {
    const out = [];
    if (L < cfg.gim.unlock.basic || !notes.length) return out;
    const U = cfg.gim.unlock;
    const k = (L - U.basic) / (100 - U.basic);           // 0~1: 기믹 세기
    const k2 = Math.max(0, (L - U.sight) / (100 - U.sight));
    const pool = ['speed', 'perspective'];
    if (L >= U.sight) pool.push('vanish', 'appear');
    if (L >= U.hard) pool.push('warp', 'swap');
    const r10 = (v) => Math.round(v * 10) / 10;
    const snap = (v, step, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v / step) * step));
    const pickOne = (arr) => arr[Math.floor(rand() * arr.length)];
    const longs = notes.filter((n) => n.type === 'long');
    const crossesLong = (b0, b1) => longs.some((n) => (n.beat < b0 + 0.5 && n.end > b0 - 0.5) || (n.beat < b1 + 0.5 && n.end > b1 - 0.5));
    const make = (type, b0, b1, mood) => {
      const g = { type, beat: b0, end: b1 };
      if (type === 'speed') {
        if (mood === 'slow') g.x = r10(Math.max(0.5, 0.8 - k * 0.3));
        else g.x = r10(Math.min(maxSpeed, 1.2 + k * 2.3 + (rand() - 0.5) * 0.4));
        if (g.x === 1) g.x = 1.1;
      } else if (type === 'perspective') g.tilt = (rand() < 0.5 ? -1 : 1) * snap(20 + k * 60, 10, 10, 100);
      else if (type === 'vanish') g.at = snap(90 - k2 * 50, 10, 10, 90);
      else if (type === 'appear') g.at = snap(20 + k2 * 45, 5, 5, 95);
      else if (type === 'warp') { g.grid = L >= 90 ? pickOne([8, 4, 12]) : pickOne([16, 8]); g.hold = snap(30 + Math.max(0, (L - U.hard) / (100 - U.hard)) * 60, 10, 10, 100); }
      else if (type === 'swap') {
        if (crossesLong(b0, b1)) return null; // 롱노트를 누르는 동안 칸이 움직이면 손가락이 빠지므로
        g.side = 'all';
        g.how = mode === 4 && L >= U.random && rand() < 0.5 ? 'random' : 'flip';
      }
      return g;
    };
    const first = Math.floor(notes[0].beat / 16) * 16;
    const last = notes[notes.length - 1].beat;
    let prevQ = null;
    for (let b = first; b < last; b += 16) {
      const q = loudness(an, tempo.beatToSec(b), tempo.beatToSec(b + 16));
      const inside = notes.filter((n) => n.beat >= b && n.beat < b + 16);
      const rise = prevQ != null && q - prevQ > cfg.gim.riseBy && q > 0.5;
      const quiet = q < cfg.gim.quiet;
      prevQ = q;
      if (!inside.length) continue;
      if (!rise && rand() >= G.rate) continue;
      const half = rand() < 0.5;
      const b0 = half && !rise ? b + 8 : b, b1 = b + 16;
      let type = rise ? 'speed' : quiet ? pickOne(['speed', 'perspective']) : pickOne(pool);
      let g = make(type, b0, b1, quiet && !rise ? 'slow' : 'fast');
      if (!g) g = make('perspective', b0, b1);
      out.push(g);
      // 첫 노트 레이저 (센 곳 시작)
      if (rise) for (const n of inside.filter((n) => n.beat === inside[0].beat)) if (n.type === 'tap' && n.side !== 'corner' && !n.attr) n.attr = 'laser';
      // 겹치기 (95부터): 배니시+어페어처럼 노트가 안 보이게 되는 짝은 피함
      if (L >= U.overlap && rand() < 0.5) {
        const bad = { vanish: 'appear', appear: 'vanish' };
        const t2 = pickOne(pool.filter((t) => t !== g.type && t !== bad[g.type]));
        const g2 = make(t2, b0, b1, 'fast');
        if (g2) out.push(g2);
      }
    }
    // 레이저: 센 박 노트에 조금씩
    for (const n of notes) {
      if (n.type !== 'tap' || n.side === 'corner' || n.attr) continue;
      if ((strength.get(n) ?? 0) >= cfg.chordStrength && rand() < G.laser) n.attr = 'laser';
    }
    // 함정: 4마디마다 trap개 정도, 빈 박에
    if (L >= U.convert && G.trap > 0) {
      const unit = minGap >= 0.2 ? 0.5 : 0.25;
      const real = notes.slice();
      for (let b = first; b < last; b += 16) {
        let n = Math.floor(G.trap + rand());
        for (let tries = 0; n > 0 && tries < 20; tries++) {
          const beat = b + Math.floor(rand() * (16 / unit)) * unit;
          const t = tempo.beatToSec(beat);
          if (beat > last || real.some((x) => Math.abs(tempo.beatToSec(x.beat) - t) < cfg.gim.trapClear)) continue;
          if (switches.some((s) => t >= s.t - P.safe / 2 - 0.2 && t < s.t + P.safe / 2 + 0.2)) continue;
          const cols = mode === 6 ? sixCols : faceCols(faceAt(t));
          const col = cols[Math.floor(rand() * cols.length)];
          const busy = notes.some((x) => x.side === col.side && x.lane === col.lane
            && (Math.abs(tempo.beatToSec(x.beat) - t) < cfg.gim.trapKeyClear || (x.type === 'long' && x.beat <= beat && x.end >= beat)));
          if (busy) continue;
          notes.push({ beat: rnd(beat), side: col.side, lane: col.lane, type: 'tap', attr: 'trap' });
          n--;
        }
      }
    }
    return out.sort((a, b) => a.beat - b.beat);
  }
}

const OPP = { bottom: 'top', top: 'bottom', left: 'right', right: 'left' };
const same = (a, b) => a && b && a.side === b.side && a.lane === b.lane;
const rnd = (b) => Math.round(b * 1e6) / 1e6;
function firstSound(an) {
  for (let f = 0; f < an.frames; f++) if (an.rms[f] > an.loud * 0.1) return f * an.hopSec;
  return 0;
}
