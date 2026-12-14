// 유리 노트 그리기 (Day 50 시험): notes.html의 노트·판정선·레이저 그리기를 그대로 옮겨 게임 시험 화면(beam.html)에서 씀
// makeGlassNotes(ctx) → { setSize(w, h), box, frame(t), playing, six(가로 6키로 그림), sixGeom }
'use strict';
function makeGlassNotes(ctx) {
let W = 0, H = 0;
const COL = { top: '#ffffff', bottom: '#ffffff', left: '#ffffff', right: '#ffffff' };
const N = { top: 4, bottom: 4, left: 6, right: 6 };
const OPP = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;
const mixW = (h, k) => '#' + rgb(h).map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); // 흰색 쪽으로 섞은 색

// ---------- 판정선 네모와 레인 ----------
function box() {
  const m = Math.min(W, H) * 0.07;
  const bot = H - m - 80;
  return { l: m, r: W - m, t: m + 20, b: bot, cx: W / 2, cy: (m + 20 + bot) / 2 };
}
// 레인 선분 (판정선 위). 위·아래는 왼→오, 좌·우는 위→아래, 번호 1부터
function seg(side, lane) {
  const B = box();
  if (side === 'top' || side === 'bottom') {
    const w = (B.r - B.l) / N.top, y = side === 'top' ? B.t : B.b;
    return [{ x: B.l + w * (lane - 1), y }, { x: B.l + w * lane, y }];
  }
  const h = (B.b - B.t) / N.left, x = side === 'left' ? B.l : B.r;
  return [{ x, y: B.t + h * (lane - 1) }, { x, y: B.t + h * lane }];
}
// 원근: 중앙 작은 점에서 판정선까지 (가까울수록 커지고 빨라짐)
const persp = (p) => 1 / (1 + 3 * (1 - p));
const toward = (pt, s) => { const B = box(); return { x: B.cx + (pt.x - B.cx) * s, y: B.cy + (pt.y - B.cy) * s }; };

// ---------- 리퀴드 글래스 막대 (선분 또는 ㄱ·ㄴ 꺾인 선을 굵은 말랑한 유리로) ----------
// pts: 꺾인 선 점들, th: 두께, col: 면 색, kind: 'tap' | 'trap' | 'laser', up: 하이라이트가 놓일 쪽(화면 위쪽 방향 벡터)
function glassPath(pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); }
const mixD = (h, k) => '#' + rgb(h).map((v) => Math.round(v * (1 - k) + [7, 2, 26][0] * k).toString(16).padStart(2, '0')).join(''); // 어두운 쪽으로
// 빛은 화면 왼쪽 위에서: 가로 막대는 위쪽, 세로 막대는 왼쪽이 밝음
function segsOf(pts) { const r = []; for (let i = 0; i < pts.length - 1; i++) r.push([pts[i], pts[i + 1]]); return r; }
function lightN(a, b) { return Math.abs(b.y - a.y) < Math.abs(b.x - a.x) ? [0, -1] : [-1, 0]; }
// 하얀 반투명 유리 막대: 테두리는 밝고 속은 비쳐 보이며, 속에서 물결 같은 빛이 일렁임
function glassBar(pts, th, col, kind, a = 1, t = 0) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const dark = kind === 'trap';
  ctx.globalAlpha = a;
  // 1) 바깥 은은한 빛
  glassPath(pts);
  ctx.shadowColor = dark ? 'rgba(150,90,255,.9)' : 'rgba(255,210,140,.95)'; ctx.shadowBlur = th * 1.5;
  ctx.strokeStyle = dark ? 'rgba(120,60,200,.25)' : 'rgba(255,214,150,.22)'; ctx.lineWidth = th * 1.1; ctx.stroke();
  ctx.shadowBlur = 0;
  // 2) 몸통: 단면 방향으로 밝은 테두리 → 거의 투명한 속 → 반대쪽 테두리
  const stops = dark
    ? [[0, 'rgba(210,180,255,.9)'], [0.16, 'rgba(60,20,100,.55)'], [0.5, 'rgba(15,4,30,.75)'], [0.84, 'rgba(60,20,100,.55)'], [1, 'rgba(180,130,255,.8)']]
    : [[0, 'rgba(255,252,244,.95)'], [0.16, 'rgba(255,240,210,.5)'], [0.5, 'rgba(255,232,190,.2)'], [0.82, 'rgba(255,236,200,.42)'], [1, 'rgba(255,246,222,.9)']];
  const segs = segsOf(pts);
  if (segs.length === 1) {
    const [p, q] = segs[0], n = lightN(p, q), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, h = th / 2;
    const g = ctx.createLinearGradient(mx + n[0] * h, my + n[1] * h, mx - n[0] * h, my - n[1] * h);
    for (const [o, c] of stops) g.addColorStop(o, c);
    glassPath(pts); ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke();
  } else {
    // 모서리 ㄱ·ㄴ: 겹쳐 진해지지 않게 한 번에 (테두리 → 속 순서로 두 번 그림)
    glassPath(pts); ctx.strokeStyle = stops[0][1]; ctx.lineWidth = th; ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';
    glassPath(pts); ctx.strokeStyle = 'rgba(0,0,0,.72)'; ctx.lineWidth = th * 0.74; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    glassPath(pts); ctx.strokeStyle = stops[2][1]; ctx.lineWidth = th * 0.74; ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  // 속에서 은은히 비치는 금빛 (탁해 보이지 않게 더하기로)
  if (!dark) { glassPath(pts); ctx.strokeStyle = 'rgba(255,205,130,.22)'; ctx.lineWidth = th * 0.55; ctx.stroke(); }
  // 3) 속에서 일렁이는 물결 빛 (두 줄이 서로 다른 박자로)
  for (const [p, q] of segs) {
    const L = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / L, uy = (q.y - p.y) / L, nx = -uy, ny = ux;
    for (let w = 0; w < 2; w++) {
      ctx.beginPath();
      const K = 18;
      for (let i = 0; i <= K; i++) {
        const u = i / K, d = Math.sin(u * Math.PI * 2 * (1.5 + w * 0.7) + t * (3 + w * 1.7) + w * 2) * th * 0.13 + (w ? th * 0.08 : -th * 0.04);
        const x = p.x + ux * L * u + nx * d, y = p.y + uy * L * u + ny * d;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = dark ? `rgba(190,120,255,${w ? 0.35 : 0.6})` : `rgba(255,226,170,${w ? 0.3 : 0.55})`;
      ctx.lineWidth = Math.max(1, th * (w ? 0.06 : 0.09)); ctx.stroke();
    }
  }
  // 4) 윗면 광택 띠 + 반짝 점
  for (const [p, q] of segs) {
    const n = lightN(p, q), L = Math.hypot(q.x - p.x, q.y - p.y), ux = (q.x - p.x) / L, uy = (q.y - p.y) / L;
    const cut = Math.min(th * 0.35, L * 0.2), o = th * 0.24;
    const A = { x: p.x + ux * cut + n[0] * o, y: p.y + uy * cut + n[1] * o }, B = { x: q.x - ux * cut + n[0] * o, y: q.y - uy * cut + n[1] * o };
    const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y);
    g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(0.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,.1)');
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
    ctx.strokeStyle = g; ctx.lineWidth = th * 0.14; ctx.stroke();
  }
  { const [p, q] = segs[0], n = lightN(p, q), L = Math.hypot(q.x - p.x, q.y - p.y);
    const sx = p.x + (q.x - p.x) / L * th * 0.25 + n[0] * th * 0.2, sy = p.y + (q.y - p.y) / L * th * 0.25 + n[1] * th * 0.2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, th * 0.28);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - th, sy - th, th * 2, th * 2); }
  // 5) 레이저 머리: 속에 곧은 하얀 빛 심
  if (kind === 'laser') {
    glassPath(pts); ctx.shadowColor = '#fff'; ctx.shadowBlur = th;
    ctx.strokeStyle = `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 20)})`; ctx.lineWidth = th * 0.18; ctx.stroke();
  }
  ctx.restore();
}

// ---------- 판정선: 굵은 유리 관 (면 색이 은은히 차 있음) ----------
const flash = { top: [], bottom: [], left: [], right: [] }; // 레인별 맞힌 빛 [시각]
function drawLines(t) {
  const B = box();
  const sides = { top: [{ x: B.l, y: B.t }, { x: B.r, y: B.t }], right: [{ x: B.r, y: B.t }, { x: B.r, y: B.b }], bottom: [{ x: B.r, y: B.b }, { x: B.l, y: B.b }], left: [{ x: B.l, y: B.b }, { x: B.l, y: B.t }] };
  const th = Math.max(7, Math.min(W, H) * 0.02);
  for (const s of ['top', 'right', 'bottom', 'left']) {
    const [a, b] = sides[s];
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.shadowColor = COL[s]; ctx.shadowBlur = th * 1.4; ctx.strokeStyle = rgba(COL[s], 0.25); ctx.lineWidth = th * 1.3; ctx.stroke();
    ctx.shadowBlur = 0;
    { const n = lightN(a, b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = th / 2;
      const g = ctx.createLinearGradient(mx + n[0] * h, my + n[1] * h, mx - n[0] * h, my - n[1] * h);
      g.addColorStop(0, rgba(mixW(COL[s], 0.8), 0.9)); g.addColorStop(0.2, rgba(COL[s], 0.25)); g.addColorStop(0.55, rgba(COL[s], 0.15)); g.addColorStop(0.85, rgba(COL[s], 0.6)); g.addColorStop(1, rgba(mixW(COL[s], 0.5), 0.85));
      ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke(); }
    ctx.translate(s === 'left' || s === 'right' ? -th * 0.18 : 0, s === 'top' || s === 'bottom' ? -th * 0.18 : 0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = th * 0.14; ctx.stroke();
    ctx.restore();
    // 레인 구분 작은 눈금
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let k = 1; k < N[s]; k++) { const [p] = seg(s, k + 1); ctx.beginPath(); ctx.arc(p.x, p.y, th * 0.16, 0, Math.PI * 2); ctx.fill(); }
  }
  // 맞힌 자리: 판정선 유리 속이 환하게 차오름
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const s in flash) for (let i = flash[s].length - 1; i >= 0; i--) {
    const f = flash[s][i], a = 1 - (t - f.t) / 0.35;
    if (a <= 0) { flash[s].splice(i, 1); continue; }
    for (const [p, q] of f.segs) {
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
      ctx.shadowColor = f.col; ctx.shadowBlur = th * 3 * a;
      ctx.strokeStyle = rgba(f.col, 0.9 * a); ctx.lineWidth = th * (1.2 + (1 - a) * 1.2); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = th * 0.35; ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- 노트 ----------
// { side, lane, corner: 'tl'|'tr'|'bl'|'br'|null, t0(생성), t1(도착), tEnd(롱노트 끝), kind }
const notes = [], lasers = [];
let speed = 1;
const ARRIVE = 1.2; // 생성 → 판정선 (초)
function cornerPts(c, s) {
  // 모서리 칸: 두 면 끝 레인을 이은 ㄱ·ㄴ (꺾이는 점 = 네모 꼭짓점)
  const B = box(), wH = (B.r - B.l) / N.top, hV = (B.b - B.t) / N.left;
  const P = { tl: [{ x: B.l + wH, y: B.t }, { x: B.l, y: B.t }, { x: B.l, y: B.t + hV }], tr: [{ x: B.r - wH, y: B.t }, { x: B.r, y: B.t }, { x: B.r, y: B.t + hV }],
    bl: [{ x: B.l + wH, y: B.b }, { x: B.l, y: B.b }, { x: B.l, y: B.b - hV }], br: [{ x: B.r - wH, y: B.b }, { x: B.r, y: B.b }, { x: B.r, y: B.b - hV }] }[c];
  return P.map((p) => toward(p, s));
}
// 노트의 신성한 빛 색 (구의 금빛 속빛과 같은 따뜻한 빛, 완전 흰색은 아님)
const HOLY = '#ffe2b0';
const CORNER_COL = { tl: '#ffffff', tr: '#ffffff', bl: '#ffffff', br: '#ffffff' };
function notePts(n, s) {
  if (n.corner) return cornerPts(n.corner, s);
  const [a, b] = seg(n.side, n.lane);
  const along = n.side === 'top' || n.side === 'bottom' ? [1, 0] : [0, 1];
  const L = Math.hypot(b.x - a.x, b.y - a.y), g = L * 0.14; // 이웃 노트와 틈 + 둥근 끝 자리
  return [toward({ x: a.x + along[0] * g, y: a.y + along[1] * g }, s), toward({ x: b.x - along[0] * g, y: b.y - along[1] * g }, s)];
}
const noteCol = (n) => (n.corner ? CORNER_COL[n.corner] : COL[n.side]);

let mode = 'mix', nextAt = 0;
function spawn(t) {
  const sides = ['top', 'bottom', 'left', 'right'];
  const side = sides[(Math.random() * 4) | 0], lane = 2 + ((Math.random() * (N[side] - 2)) | 0);
  const base = { side, lane, corner: null, t0: t, t1: t + ARRIVE, kind: 'tap' };
  let k = mode;
  if (mode === 'mix') { const r = Math.random(); k = r < 0.45 ? 'tap' : r < 0.62 ? 'long' : r < 0.74 ? 'trap' : r < 0.87 ? 'laser' : 'corner'; }
  if (k === 'long') { base.kind = 'long'; base.tEnd = base.t1 + 0.7 + Math.random() * 0.8; }
  else if (k === 'trap') base.kind = 'trap';
  else if (k === 'laser') base.kind = 'laser'; // 생김새는 탭과 같음, 칠 때 레이저만 발사
  else if (k === 'corner') { base.corner = ['tl', 'tr', 'bl', 'br'][(Math.random() * 4) | 0]; if (Math.random() < 0.4) { base.kind = 'long'; base.tEnd = base.t1 + 0.9; } }
  notes.push(base);
}

// 유리 관 단면: 양 끝 테두리는 밝고, 속은 맑고, 한쪽에 색이 고임
function tubeStops(g, col, k) {
  g.addColorStop(0, `rgba(255,255,255,${0.32 * k})`); g.addColorStop(0.1, rgba(col, 0.1 * k)); g.addColorStop(0.5, rgba(col, 0.07 * k));
  g.addColorStop(0.85, rgba(col, 0.28 * k)); g.addColorStop(1, rgba(mixW(col, 0.6), 0.45 * k));
}
// 롱노트 몸통 = 속에 빛이 흐르는 유리 관. h1,h2 = 머리 쪽 양 끝, t1,t2 = 꼬리 쪽 양 끝 (레이저도 이걸 그대로 씀)
function longTube(h1, h2, t2, t1, hold, t, k = 1) {
  const col = HOLY;
  ctx.save(); ctx.globalAlpha = k;
  ctx.beginPath(); ctx.moveTo(h1.x, h1.y); ctx.lineTo(h2.x, h2.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t1.x, t1.y); ctx.closePath();
  ctx.clip();
  // 흐르는 빛 (꼬리 → 머리 쪽으로)
  ctx.globalCompositeOperation = 'lighter';
  { const g = ctx.createLinearGradient(h1.x, h1.y, h2.x, h2.y); tubeStops(g, col, hold ? 1.6 : 1); ctx.fillStyle = g; ctx.fill(); }
  const hm = { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2 }, tm = { x: (t1.x + t2.x) / 2, y: (t1.y + t2.y) / 2 };
  const hw = Math.hypot(h2.x - h1.x, h2.y - h1.y), tw = Math.hypot(t2.x - t1.x, t2.y - t1.y);
  for (let j = 0; j < 3; j++) {
    const u = ((t * 1.3 + j / 3) % 1);
    const c1 = { x: tm.x + (hm.x - tm.x) * u, y: tm.y + (hm.y - tm.y) * u };
    const g = ctx.createRadialGradient(c1.x, c1.y, 0, c1.x, c1.y, Math.max(8, (tw + (hw - tw) * u) * 0.6));
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.4, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(Math.min(h1.x, t1.x, h2.x, t2.x) - 40, Math.min(h1.y, t1.y, h2.y, t2.y) - 40, 9999, 9999);
  }
  ctx.restore();
  // 관의 양옆 유리 테두리
  ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = k;
  for (const [p, q] of [[h1, t1], [h2, t2]]) {
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}
function drawLongBody(n, t) {
  const pH = Math.min(1, (t - n.t0) / ARRIVE), pT = Math.max(0, Math.min(1, (t - (n.tEnd - ARRIVE)) / ARRIVE));
  if (pH <= pT) return;
  const sH = persp(pH), sT = persp(pT);
  const segs = n.corner ? [[cornerPts(n.corner, 1)[0], cornerPts(n.corner, 1)[1]], [cornerPts(n.corner, 1)[1], cornerPts(n.corner, 1)[2]]] : [seg(n.side, n.lane)];
  for (const [a0, b0] of segs) longTube(toward(a0, sH), toward(b0, sH), toward(b0, sT), toward(a0, sT), n.hold, t);
}

function drawNotes(t) {
  const thBase = Math.max(10, Math.min(W, H) * 0.032);
  // 롱노트 몸통 먼저
  for (const n of notes) if (n.kind === 'long') drawLongBody(n, t);
  for (const n of notes) {
    const p = (t - n.t0) / ARRIVE;
    // 끝 꼬리 (롱노트 끝도 작은 유리 막대)
    if (n.kind === 'long') {
      const pe = (t - (n.tEnd - ARRIVE)) / ARRIVE;
      if (pe > 0 && pe < 1) { const s = persp(pe); glassBar(notePts(n, s), thBase * s * 0.7, noteCol(n), 'tap', 0.85, t); }
    }
    if (p < 0 || p > 1) continue;
    const s = persp(p);
    glassBar(notePts(n, s), thBase * s, noteCol(n), n.kind === 'trap' ? 'trap' : 'tap', Math.min(1, p * 4), t);
  }
}

function hit(n, t) {
  const pts = notePts(n, 1), col = noteCol(n);
  const segs = []; for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
  flash[n.side].push({ t, col, segs });
  if (n.kind === 'laser') lasers.push({ side: n.side, lane: n.lane, t });
}

// 레이저 발사: 레이저 노트를 판정선에서 치면, 그 레인 판정선 → 반대편 같은 번호 레인 판정선까지 곧은 빛줄기
// 레이저 = 누른 순간 아주 잠깐 롱노트로 바뀜: 롱노트와 똑같은 모양(머리 막대 + 빛이 흐르는 유리 관 + 꼬리 막대)이
// 친 판정선에서 반대편 같은 번호 레인 판정선까지. a1,b1 = 친 쪽 레인 양 끝, a2,b2 = 반대편
const LASER_SOLID = 0.82; // 레이저 진하기 (뒤 노트를 가리는 정도, 0~1)
function laserBand(a1, b1, a2, b2, k, t) {
  // 진한 바탕: 롱노트와 같은 모양 아래에 불투명한 빛을 깔아 뒤 노트를 가림
  ctx.save(); ctx.globalAlpha = k * LASER_SOLID;
  ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(a2.x, a2.y); ctx.closePath();
  { const g = ctx.createLinearGradient(a1.x, a1.y, b1.x, b1.y);
    g.addColorStop(0, '#f3d49a'); g.addColorStop(0.5, '#fff1d6'); g.addColorStop(1, '#f3d49a'); ctx.fillStyle = g; ctx.fill(); }
  ctx.restore();
  longTube(a1, b1, b2, a2, true, t, k);
  const th = Math.max(10, Math.min(W, H) * 0.032), wid = Math.hypot(b1.x - a1.x, b1.y - a1.y), along = [(b1.x - a1.x) / wid, (b1.y - a1.y) / wid], g = wid * 0.14;
  const cap = (p, q) => [{ x: p.x + along[0] * g, y: p.y + along[1] * g }, { x: q.x - along[0] * g, y: q.y - along[1] * g }];
  glassBar(cap(a2, b2), th * 0.7, '#ffffff', 'tap', 0.85 * k, t); // 꼬리 (롱노트 끝과 같은 크기)
  glassBar(cap(a1, b1), th, '#ffffff', 'tap', k, t);              // 머리
}
function drawLasers(t) {
  for (let i = lasers.length - 1; i >= 0; i--) {
    const L = lasers[i], age = t - L.t, a = age < 0.14 ? 1 : 1 - (age - 0.14) / 0.06; // 0.2초 (계획서 Day 43)
    if (a <= 0) { lasers.splice(i, 1); continue; }
    // 판정선 레인 폭 그대로 반대편 같은 번호 레인까지 (순간 쭉 뻗음)
    const [a1, b1] = seg(L.side, L.lane), [a2f, b2f] = seg(OPP[L.side], L.lane);
    const reach = Math.min(1, age / 0.05), lerp = (p, q) => ({ x: p.x + (q.x - p.x) * reach, y: p.y + (q.y - p.y) * reach });
    laserBand(a1, b1, lerp(a1, a2f), lerp(b1, b2f), a, t);
  }
}


// ---------- 가로 6키 (Day 50 시험): 실제 게임 6키 배치(data/layout6.json, js/game/layout6.js)와 같은 계산 ----------
// 아래쪽 판정선 6레인, 위쪽 끝(노트 생성)에서 판정선 폭의 0.3배로 좁아지는 사다리꼴
const L6 = { lanes: 6, fieldWidth: 0.88, topRatio: 0.3, topInset: 0.04, lineInset: 0.10, edgeMargin: 16 };
function six() {
  const short = Math.min(W, H), m = L6.edgeMargin;
  const L = m, R = W - m, T = m, Bt = H - m;
  const judgeY = Bt - Math.round(short * L6.lineInset), spawnY = T + Math.round(short * L6.topInset);
  const cx = (L + R) / 2, fw = (R - L) * L6.fieldWidth, x1 = cx - fw / 2;
  const xs = Array.from({ length: L6.lanes + 1 }, (_, i) => x1 + (fw * i) / L6.lanes);
  const r0 = L6.topRatio, vy = (spawnY - r0 * judgeY) / (1 - r0);
  return { L, R, T, B: Bt, judgeY, spawnY, cx, xs, vy, r0, short };
}
const persp6 = (p) => { const r0 = L6.topRatio; return 1 / (1 + (1 / r0 - 1) * (1 - p)); };
const tow6 = (S, x, s) => ({ x: S.cx + (x - S.cx) * s, y: S.vy + (S.judgeY - S.vy) * s });
function lane6(S, i, s, gap = 0.14) { const a = S.xs[i], b = S.xs[i + 1], g = (b - a) * gap; return [tow6(S, a + g, s), tow6(S, b - g, s)]; }
const notes6 = [], lasers6 = [], flash6 = [];
function spawn6(t) {
  const lane = (Math.random() * 6) | 0, r = Math.random();
  const n = { lane, t0: t, t1: t + ARRIVE, kind: r < 0.5 ? 'tap' : r < 0.7 ? 'long' : r < 0.82 ? 'trap' : 'laser' };
  if (n.kind === 'long') n.tEnd = n.t1 + 0.7 + Math.random() * 0.8;
  notes6.push(n);
}
function hit6(n, t) {
  const S = six(); flash6.push({ t, seg: lane6(S, n.lane, 1, 0.02) });
  if (n.kind === 'laser') lasers6.push({ lane: n.lane, t });
}
function drawField6(t) {
  const S = six(), th = Math.max(7, S.short * 0.02);
  // 레인 바닥 (아주 연하게 번갈아) + 레인 경계
  for (let i = 0; i < 6; i++) {
    const a = tow6(S, S.xs[i], S.r0), b = tow6(S, S.xs[i + 1], S.r0);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(S.xs[i + 1], S.judgeY); ctx.lineTo(S.xs[i], S.judgeY); ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(255,236,200,.025)' : 'rgba(255,236,200,.05)'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) { const a = tow6(S, S.xs[i], S.r0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(S.xs[i], S.judgeY); ctx.stroke(); }
  // 판정선: 하얀 유리 관 (4면과 같은 모양)
  const a = { x: S.xs[0], y: S.judgeY }, b = { x: S.xs[6], y: S.judgeY };
  ctx.save(); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.shadowColor = '#ffffff'; ctx.shadowBlur = th * 1.4; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = th * 1.3; ctx.stroke();
  ctx.shadowBlur = 0;
  { const g = ctx.createLinearGradient(0, S.judgeY - th / 2, 0, S.judgeY + th / 2);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.2, 'rgba(255,255,255,.25)'); g.addColorStop(0.55, 'rgba(255,255,255,.15)'); g.addColorStop(0.85, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,.85)');
    ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(a.x, a.y - th * 0.18); ctx.lineTo(b.x, b.y - th * 0.18); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = th * 0.14; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.arc(S.xs[i], S.judgeY, th * 0.16, 0, Math.PI * 2); ctx.fill(); }
  // 맞힌 자리 빛
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = flash6.length - 1; i >= 0; i--) {
    const f = flash6[i], k = 1 - (t - f.t) / 0.35;
    if (k <= 0) { flash6.splice(i, 1); continue; }
    const [p, q] = f.seg;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = th * 3 * k;
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * k})`; ctx.lineWidth = th * (1.2 + (1 - k) * 1.2); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = th * 0.35; ctx.stroke();
  }
  ctx.restore();
}
function drawNotes6(t) {
  const S = six(), thBase = Math.max(10, S.short * 0.032);
  for (const n of notes6) if (n.kind === 'long') {
    const pH = Math.min(1, (t - n.t0) / ARRIVE), pT = Math.max(0, Math.min(1, (t - (n.tEnd - ARRIVE)) / ARRIVE));
    if (pH <= pT) continue;
    const [h1, h2] = lane6(S, n.lane, persp6(pH), 0.06), [t1, t2] = lane6(S, n.lane, persp6(pT), 0.06);
    longTube(h1, h2, t2, t1, n.hold, t);
  }
  for (const n of notes6) {
    if (n.kind === 'long') { const pe = (t - (n.tEnd - ARRIVE)) / ARRIVE; if (pe > 0 && pe < 1) { const s = persp6(pe); glassBar(lane6(S, n.lane, s), thBase * s * 0.7, '#ffffff', 'tap', 0.85, t); } }
    const p = (t - n.t0) / ARRIVE;
    if (p < 0 || p > 1) continue;
    const s = persp6(p);
    glassBar(lane6(S, n.lane, s), thBase * s, '#ffffff', n.kind === 'trap' ? 'trap' : 'tap', Math.min(1, p * 4), t);
  }
  // 레이저: 친 레인을 판정선부터 위쪽 끝까지 롱노트 모양으로 채움 (0.2초)
  for (let i = lasers6.length - 1; i >= 0; i--) {
    const Lz = lasers6[i], age = t - Lz.t, k = age < 0.14 ? 1 : 1 - (age - 0.14) / 0.06;
    if (k <= 0) { lasers6.splice(i, 1); continue; }
    const reach = Math.min(1, age / 0.05), s2 = 1 + (S.r0 - 1) * reach;
    const [a1, b1] = lane6(S, Lz.lane, 1, 0.06), [a2, b2] = lane6(S, Lz.lane, s2, 0.06);
    laserBand(a1, b1, a2, b2, k, t);
  }
}

// ---------- 레인 구분 보조 (설정 화면의 바닥 줄무늬·노트 레인 빛, Day 50 금빛으로) ----------
// 설정은 폰에 저장된 값(rhythm4.settings)을 읽음. 기본 꺼짐. 4면에만
let aids = { laneStripes: false, laneLights: false };
try { aids = { ...aids, ...JSON.parse(localStorage.getItem('rhythm4.settings') || '{}') }; } catch (e) {}
function wedge(side, lane) { // 가운데 점 → 그 레인 판정선 양 끝 (세모)
  const B = box(), [a, b] = seg(side, lane);
  ctx.beginPath(); ctx.moveTo(B.cx, B.cy); ctx.lineTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.closePath(); ctx.fill();
}
function drawLaneAids(t) {
  if (aids.laneStripes) {
    ctx.fillStyle = 'rgba(255,214,150,0.05)';
    for (const side of ['top', 'bottom', 'left', 'right']) for (let i = 2; i <= N[side]; i += 2) wedge(side, i);
  }
  if (aids.laneLights) {
    for (const n of notes) {
      if (n.corner || n.kind === 'trap') continue;
      const p = Math.min(1, Math.max(0, (t - n.t0) / ARRIVE));
      ctx.fillStyle = `rgba(255,214,150,${0.04 + 0.12 * p})`;
      wedge(n.side, n.lane);
    }
  }
}

// 매 프레임: 노트 만들기(자동), 판정선 도착 = 자동으로 침, 그리기
const api = { playing: true };
api.setSize = (w, h) => { W = w; H = h; };
api.box = box;
api.six = false;
api.sixGeom = six;
api.frame = (t) => {
  if (api.six) {
    if (api.playing && t > nextAt) { spawn6(t); nextAt = t + 0.28 + Math.random() * 0.25; }
    for (let i = notes6.length - 1; i >= 0; i--) {
      const n = notes6[i];
      if (!n.hitDone && t >= n.t1) { n.hitDone = true; if (n.kind !== 'trap') hit6(n, t); }
      if (n.kind === 'long' && t >= n.t1 && t < n.tEnd) { n.hold = true; if (((t * 8) | 0) !== n.tick) { n.tick = (t * 8) | 0; hit6(n, t); } }
      if (t > (n.tEnd ?? n.t1) + 0.05) notes6.splice(i, 1);
    }
    drawField6(t); drawNotes6(t);
    return;
  }
  if (api.playing && t > nextAt) { spawn(t); nextAt = t + 0.28 + Math.random() * 0.25; }
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (!n.hitDone && t >= n.t1) { n.hitDone = true; if (n.kind !== 'trap') hit(n, t); }
    if (n.kind === 'long' && t >= n.t1 && t < n.tEnd) { n.hold = true; if (((t * 8) | 0) !== n.tick) { n.tick = (t * 8) | 0; hit(n, t); } }
    if (t > (n.tEnd ?? n.t1) + 0.05) notes.splice(i, 1);
  }
  const B = box();
  ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1;
  for (const [x, y] of [[B.l, B.t], [B.r, B.t], [B.l, B.b], [B.r, B.b]]) { ctx.beginPath(); ctx.moveTo(B.cx, B.cy); ctx.lineTo(x, y); ctx.stroke(); }
  drawLaneAids(t);
  drawLines(t);
  drawNotes(t);
  drawLasers(t);
};
return api;
}
