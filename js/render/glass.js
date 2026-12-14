// 유리 그림 도구 (Day 53). Day 50 시험 화면(glassnotes.js, beam.html)의 노트·판정선·롱노트·레이저 그리기를 실제 렌더러용으로 옮김.
// 그리기만 하고 게임은 모른다. 모두 ctx(캔버스)와 점·두께를 받아 그린다. t = 초 (속 물결 빛이 일렁이는 시각)

// 점들을 이은 선 (모서리 노트는 ㄱ·ㄴ 꺾인 선)
function path(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); }
function segsOf(pts) { const r = []; for (let i = 0; i < pts.length - 1; i++) r.push([pts[i], pts[i + 1]]); return r; }
// 빛은 화면 왼쪽 위에서: 가로 막대는 위쪽, 세로 막대는 왼쪽이 밝음
function lightN(a, b) { return Math.abs(b.y - a.y) < Math.abs(b.x - a.x) ? [0, -1] : [-1, 0]; }

// 노트의 신성한 빛 색 (구의 금빛 속빛과 같은 따뜻한 빛)
export const HOLY = [255, 226, 176];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// 하얀 반투명 유리 막대 (노트). kind: 'tap' | 'trap'(보랏빛 어두운 유리) | 'laser'(속에 하얀 빛 심), a = 진하기
export function glassBar(ctx, pts, th, kind = 'tap', a = 1, t = 0) {
  if (a <= 0 || th <= 0) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const dark = kind === 'trap';
  ctx.globalAlpha = Math.min(1, a);
  // 1) 바깥 은은한 빛
  path(ctx, pts);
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
    path(ctx, pts); ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke();
  } else {
    // 모서리 ㄱ·ㄴ: 겹쳐 진해지지 않게 한 번에 (테두리 → 속 순서로 두 번 그림)
    path(ctx, pts); ctx.strokeStyle = stops[0][1]; ctx.lineWidth = th; ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';
    path(ctx, pts); ctx.strokeStyle = 'rgba(0,0,0,.72)'; ctx.lineWidth = th * 0.74; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    path(ctx, pts); ctx.strokeStyle = stops[2][1]; ctx.lineWidth = th * 0.74; ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  // 속에서 은은히 비치는 금빛
  if (!dark) { path(ctx, pts); ctx.strokeStyle = 'rgba(255,205,130,.22)'; ctx.lineWidth = th * 0.55; ctx.stroke(); }
  // 3) 속에서 일렁이는 물결 빛 (두 줄이 서로 다른 박자로). 아주 작은 노트는 생략 (멀리 있어 안 보임)
  if (th > 4) for (const [p, q] of segs) {
    const L = Math.hypot(q.x - p.x, q.y - p.y) || 1, ux = (q.x - p.x) / L, uy = (q.y - p.y) / L, nx = -uy, ny = ux;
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
    const n = lightN(p, q), L = Math.hypot(q.x - p.x, q.y - p.y) || 1, ux = (q.x - p.x) / L, uy = (q.y - p.y) / L;
    const cut = Math.min(th * 0.35, L * 0.2), o = th * 0.24;
    const A = { x: p.x + ux * cut + n[0] * o, y: p.y + uy * cut + n[1] * o }, B = { x: q.x - ux * cut + n[0] * o, y: q.y - uy * cut + n[1] * o };
    const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y);
    g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(0.5, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,.1)');
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
    ctx.strokeStyle = g; ctx.lineWidth = th * 0.14; ctx.stroke();
  }
  { const [p, q] = segs[0], n = lightN(p, q), L = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const sx = p.x + (q.x - p.x) / L * th * 0.25 + n[0] * th * 0.2, sy = p.y + (q.y - p.y) / L * th * 0.25 + n[1] * th * 0.2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, th * 0.28);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - th, sy - th, th * 2, th * 2); }
  // 5) 레이저 노트: 속에 곧은 하얀 빛 심 (반짝임)
  if (kind === 'laser') {
    path(ctx, pts); ctx.shadowColor = '#fff'; ctx.shadowBlur = th;
    ctx.strokeStyle = `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 20)})`; ctx.lineWidth = th * 0.18; ctx.stroke();
  }
  ctx.restore();
}

// 롱노트 몸통 = 속에 빛이 흐르는 유리 관. h1,h2 = 머리 쪽 양 끝, t2,t1 = 꼬리 쪽 양 끝, hold = 누르는 중(더 밝게), k = 진하기
export function longTube(ctx, h1, h2, t2, t1, hold, t, k = 1) {
  if (k <= 0) return;
  const col = HOLY;
  ctx.save(); ctx.globalAlpha = Math.min(1, k);
  ctx.beginPath(); ctx.moveTo(h1.x, h1.y); ctx.lineTo(h2.x, h2.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t1.x, t1.y); ctx.closePath();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  { const g = ctx.createLinearGradient(h1.x, h1.y, h2.x, h2.y), m = hold ? 1.6 : 1;
    g.addColorStop(0, `rgba(255,255,255,${0.32 * m})`); g.addColorStop(0.1, rgba(col, 0.1 * m)); g.addColorStop(0.5, rgba(col, 0.07 * m));
    g.addColorStop(0.85, rgba(col, 0.28 * m)); g.addColorStop(1, rgba([255, 243, 223], 0.45 * m));
    ctx.fillStyle = g; ctx.fill(); }
  // 흐르는 빛 (꼬리 → 머리 쪽으로)
  const hm = { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2 }, tm = { x: (t1.x + t2.x) / 2, y: (t1.y + t2.y) / 2 };
  const hw = Math.hypot(h2.x - h1.x, h2.y - h1.y), tw = Math.hypot(t2.x - t1.x, t2.y - t1.y);
  const minX = Math.min(h1.x, t1.x, h2.x, t2.x) - 40, minY = Math.min(h1.y, t1.y, h2.y, t2.y) - 40;
  const maxX = Math.max(h1.x, t1.x, h2.x, t2.x) + 40, maxY = Math.max(h1.y, t1.y, h2.y, t2.y) + 40;
  for (let j = 0; j < 3; j++) {
    const u = ((t * 1.3 + j / 3) % 1);
    const c1 = { x: tm.x + (hm.x - tm.x) * u, y: tm.y + (hm.y - tm.y) * u };
    const g = ctx.createRadialGradient(c1.x, c1.y, 0, c1.x, c1.y, Math.max(8, (tw + (hw - tw) * u) * 0.6));
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.4, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  }
  ctx.restore();
  // 관의 양옆 유리 테두리
  ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = Math.min(1, k);
  for (const [p, q] of [[h1, t1], [h2, t2]]) {
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}

// 레이저 빛줄기 = 롱노트와 같은 모양(머리 막대 + 빛이 흐르는 유리 관 + 꼬리 막대)을 진한 빛 바탕 위에.
// a1,b1 = 친 쪽 레인 양 끝, a2,b2 = 반대편 끝, th = 노트 두께, k = 진하기
const LASER_SOLID = 0.82; // 뒤 노트를 가리는 정도 (0~1)
export function laserBand(ctx, a1, b1, a2, b2, th, k, t) {
  if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = Math.min(1, k) * LASER_SOLID;
  ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(a2.x, a2.y); ctx.closePath();
  { const g = ctx.createLinearGradient(a1.x, a1.y, b1.x, b1.y);
    g.addColorStop(0, '#f3d49a'); g.addColorStop(0.5, '#fff1d6'); g.addColorStop(1, '#f3d49a'); ctx.fillStyle = g; ctx.fill(); }
  ctx.restore();
  longTube(ctx, a1, b1, b2, a2, true, t, k);
  const wid = Math.hypot(b1.x - a1.x, b1.y - a1.y) || 1, along = [(b1.x - a1.x) / wid, (b1.y - a1.y) / wid], g = wid * 0.14;
  const cap = (p, q) => [{ x: p.x + along[0] * g, y: p.y + along[1] * g }, { x: q.x - along[0] * g, y: q.y - along[1] * g }];
  glassBar(ctx, cap(a2, b2), th * 0.7, 'tap', 0.85 * k, t); // 꼬리
  glassBar(ctx, cap(a1, b1), th, 'tap', k, t);              // 머리
}

// 판정선: 하얀 유리 관 (a → b), th = 굵기
export function judgeTube(ctx, a, b, th) {
  ctx.save(); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.shadowColor = '#ffffff'; ctx.shadowBlur = th * 1.4; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = th * 1.3; ctx.stroke();
  ctx.shadowBlur = 0;
  { const n = lightN(a, b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = th / 2;
    const g = ctx.createLinearGradient(mx + n[0] * h, my + n[1] * h, mx - n[0] * h, my - n[1] * h);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.2, 'rgba(255,255,255,.25)'); g.addColorStop(0.55, 'rgba(255,255,255,.15)'); g.addColorStop(0.85, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,.85)');
    ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke(); }
  // 윗면 광택 한 줄
  const n = lightN(a, b);
  ctx.translate(n[0] * th * 0.18, n[1] * th * 0.18);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = th * 0.14; ctx.stroke();
  ctx.restore();
}

// 맞힌 자리: 판정선 유리 속이 환하게 차오름 (segs = [[p, q], …], a = 1 → 0으로 사라짐)
export function hitGlow(ctx, segs, th, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const [p, q] of segs) {
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.shadowColor = '#ffffff'; ctx.shadowBlur = th * 3 * a;
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`; ctx.lineWidth = th * (1.2 + (1 - a) * 1.2); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = th * 0.35; ctx.stroke();
  }
  ctx.restore();
}

// 빛 조각 (Day 67): 맞힌 판정선(segs)에서 금빛 유리 조각이 튀어 흩어짐. 대부분 안쪽(to 쪽)으로, 일부는 바깥으로
//  k = 0(막 튐) → 1(사라짐), seed = 조각마다 같은 모양이 되게 하는 수, cfg = config.sparks.perfect / great
export function sparkBurst(ctx, segs, to, th, k, seed, cfg) {
  if (k >= 1 || !segs.length) return;
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const e = 1 - Math.pow(1 - k, 3), a = Math.pow(1 - k, 1.4);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < cfg.n; i++) {
    const [p, q] = segs[Math.floor(rnd() * segs.length)];
    const u = 0.1 + rnd() * 0.8, x0 = p.x + (q.x - p.x) * u, y0 = p.y + (q.y - p.y) * u;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1, tx = (q.x - p.x) / len, ty = (q.y - p.y) / len;
    let nx = -ty, ny = tx;
    if ((to.x - x0) * nx + (to.y - y0) * ny < 0) { nx = -nx; ny = -ny; } // 안쪽을 향하게
    const side = rnd() < 0.75 ? 1 : -0.45, sp = (rnd() - 0.5) * 1.4;
    const dist = cfg.speed * th * (0.55 + rnd() * 0.7) * e;
    const x = x0 + (nx * side + tx * sp) * dist, y = y0 + (ny * side + ty * sp) * dist;
    const r = cfg.size * th * (0.6 + rnd() * 0.7) * (1 - k * 0.5), rot = rnd() * 6.28 + k * (rnd() - 0.5) * 8;
    const c = Math.cos(rot), sn = Math.sin(rot), w = r * 0.45;
    const dia = (rr, ww) => { ctx.beginPath(); ctx.moveTo(x + c * rr, y + sn * rr); ctx.lineTo(x - sn * ww, y + c * ww); ctx.lineTo(x - c * rr, y - sn * rr); ctx.lineTo(x + sn * ww, y - c * ww); ctx.closePath(); };
    ctx.shadowColor = rgba(HOLY, 1); ctx.shadowBlur = th * 0.9 * a;
    dia(r, w); ctx.fillStyle = rgba(HOLY, 0.85 * a); ctx.fill();
    ctx.shadowBlur = 0;
    dia(r * 0.5, w * 0.5); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill();
  }
  ctx.restore();
}
