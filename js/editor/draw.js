// 에디터 타임라인 그리기 (Day 29, Day 30 격자·노트). 그리기만 담당한다.
// 시간은 아래→위로 흐른다 (위쪽이 앞으로 나올 부분). 재생 위치 줄은 아래에서 playheadAt 높이에 고정.
// 칸(세로줄) × 박자(가로줄) 직사각형 격자. 마디선은 진하게(마디 번호), 박자선은 중간, 비트 나누기 줄은 연하게.
// 4면은 네 가장자리에 면 띠(누르면 그 면으로), 오른쪽 가는 줄에 다른 면 노트를 작은 표시로.

import { peakBetween } from './wave.js';

const SIDE_KO = { top: '상단', bottom: '하단', left: '좌측', right: '우측' };

// 화면 나누기: 칸 영역 좌표 (editor.js의 터치 계산도 같은 값을 씀)
export function areaOf(w, h, st) {
  const ep = st.mode === 4 ? st.edgePx : 0;
  const x0 = ep + 22, x1 = w - ep - (st.mode === 4 ? 12 : 6);
  return { ep, x0, x1, colW: (x1 - x0) / st.cols.length, top: ep, bottom: h - ep };
}

export function drawTimeline(cv, st) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0b0d14';
  g.fillRect(0, 0, w, h);

  const { pos, zoom, tempo, duration, beatsPerBar, cols } = st;
  const A = areaOf(w, h, st);
  const py = h * (1 - st.playheadAt);
  const yOf = (t) => py - (t - pos) * zoom;
  const yB = (b) => yOf(tempo.beatToSec(b));
  const tTop = pos + py / zoom, tBot = pos - (h - py) / zoom;

  // 곡 범위 밖은 어둡게
  const y0 = yOf(0), yEnd = yOf(duration);
  g.fillStyle = '#05060a';
  if (y0 < h) g.fillRect(0, y0, w, h - y0);
  if (yEnd > 0) g.fillRect(0, 0, w, yEnd);

  // 칸 바탕: 모서리 칸은 살짝 밝게, 나머지는 하나 걸러 아주 연하게
  cols.forEach((c, i) => {
    const x = A.x0 + i * A.colW;
    g.fillStyle = c.side === 'corner' ? 'rgba(255,255,255,0.05)' : i % 2 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.03)';
    g.fillRect(x, 0, A.colW, h);
  });

  // 파형 (켰을 때만)
  if (st.wave) {
    const cx = (A.x0 + A.x1) / 2, half = (A.x1 - A.x0) * 0.46;
    g.fillStyle = 'rgba(63,150,255,0.30)';
    for (let y = 0; y < h; y++) {
      const ta = pos + (py - y - 1) / zoom, tb = pos + (py - y) / zoom;
      if (tb < 0 || ta > duration) continue;
      const a = peakBetween(st.wave, ta, tb) * half;
      if (a > 0.3) g.fillRect(cx - a, y, a * 2, 1);
    }
  }

  // 가로줄: 비트 나누기 줄(연하게)·박자선·마디선
  g.font = '11px sans-serif';
  g.textBaseline = 'bottom';
  const bA = Math.floor(tempo.secToBeat(tBot)), bB = Math.ceil(tempo.secToBeat(tTop));
  const div = st.div;
  const showSub = div > 1 && ((bB - bA) * div) < h / 5;
  const showBeat = (bB - bA) < h / 5;
  for (let b = bA; b <= bB; b++) {
    if (showSub) {
      g.strokeStyle = 'rgba(200,210,255,0.10)';
      g.lineWidth = 1;
      g.beginPath();
      for (let k = 1; k < div; k++) {
        const y = Math.round(yB(b + k / div)) + 0.5;
        g.moveTo(A.x0, y); g.lineTo(A.x1, y);
      }
      g.stroke();
    }
    const bar = ((b % beatsPerBar) + beatsPerBar) % beatsPerBar === 0;
    if (!bar && !showBeat) continue;
    const y = Math.round(yB(b)) + 0.5;
    if (y < -2 || y > h + 2) continue;
    g.strokeStyle = bar ? 'rgba(63,210,255,0.85)' : 'rgba(200,210,255,0.32)';
    g.lineWidth = bar ? 1.5 : 1;
    g.beginPath(); g.moveTo(A.x0, y); g.lineTo(A.x1, y); g.stroke();
    if (bar && b >= 0) {
      g.fillStyle = 'rgba(63,210,255,0.9)';
      g.textAlign = 'right';
      g.fillText(String(Math.floor(b / beatsPerBar) + 1), A.x0 - 3, y + 5);
      g.textAlign = 'left';
    }
  }

  // 세로줄: 칸 경계
  g.strokeStyle = 'rgba(200,210,255,0.22)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i <= cols.length; i++) {
    const x = Math.round(A.x0 + i * A.colW) + 0.5;
    g.moveTo(x, 0); g.lineTo(x, h);
  }
  g.stroke();

  // 노트
  const nh = 8;
  const drawNote = (n, ci, alpha = 1) => {
    const x = A.x0 + ci * A.colW + 3, cw = A.colW - 6;
    const ys = yB(n.beat);
    g.globalAlpha = alpha;
    g.fillStyle = st.colorOf(n, ci);
    if (n.type === 'long') {
      const ye = yB(n.end);
      if (ys < -20 && ye < -20) { g.globalAlpha = 1; return; }
      g.globalAlpha = alpha * 0.35;
      if (n.attr === 'tapToLong') {
        // 탭→롱: 몸통을 점선 테두리로 (처음엔 탭처럼 보인다는 뜻)
        g.globalAlpha = alpha * 0.8;
        g.strokeStyle = g.fillStyle;
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.strokeRect(x + cw * 0.15, ye, cw * 0.7, ys - ye);
        g.setLineDash([]);
      } else g.fillRect(x + cw * 0.15, ye, cw * 0.7, ys - ye);
      g.globalAlpha = alpha;
      g.fillRect(x, ye - nh / 2, cw, nh / 2);
    } else if (ys < -20 || ys > h + 20) { g.globalAlpha = 1; return; }
    roundRect(g, x, ys - nh / 2, cw, nh, 3);
    // 속성 표시 (Day 32): 함정 = 빨강 X, 탭→롱 = 몸통 점선, 나머지는 노트 위 작은 글자. 틱이 기본과 다르면 "틱 N"
    if (n.attr === 'trap') {
      g.fillStyle = '#ff3355';
      roundRect(g, x, ys - nh / 2, cw, nh, 3);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + cw / 2 - 5, ys - 4); g.lineTo(x + cw / 2 + 5, ys + 4);
      g.moveTo(x + cw / 2 + 5, ys - 4); g.lineTo(x + cw / 2 - 5, ys + 4);
      g.stroke();
    }
    const tags = [];
    if (n.attr && n.attr !== 'trap') tags.push(st.attrKo[n.attr] + (n.attr === 'stop' ? ` ${n.at ?? 50}%` : ''));
    if (n.type === 'long' && n.tick && Math.abs(n.tick - st.defaultTick) > 1e-9) tags.push(`틱 ${Math.round(4 / n.tick)}`);
    if (tags.length) {
      g.font = '10px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillStyle = '#ffe600';
      g.fillText(tags.join(' · '), x + cw / 2, ys - nh / 2 - 1);
      g.textAlign = 'left';
    }
    if (n === st.sel) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      const ye = n.type === 'long' ? yB(n.end) : ys;
      g.strokeRect(x - 2, ye - nh / 2 - 2, cw + 4, ys - ye + nh + 4);
    }
    g.globalAlpha = 1;
  };
  for (const n of st.notes) {
    const ci = st.colIndex(n);
    if (ci >= 0) drawNote(n, ci);
  }
  if (st.preview) drawNote(st.preview, st.preview.ci, 0.6);

  // 다른 면 노트 (4면): 오른쪽 가는 줄에 작은 표시
  if (st.mode === 4) {
    for (const n of st.notes) {
      if (st.colIndex(n) >= 0) continue;
      const y = yB(n.beat);
      if (y < -4 || y > h + 4) continue;
      g.fillStyle = st.sideColor[n.side] ?? '#fff';
      g.globalAlpha = 0.8;
      g.fillRect(A.x1 + 3, y - 1.5, 6, 3);
      g.globalAlpha = 1;
    }
  }

  // 기믹 구간 (Day 33): 왼쪽 여백에 색 막대 (겹치면 옆으로), 시작점에 이름. 고른 기믹은 칸 전체를 연하게 칠함
  if (st.gimmicks?.length || st.gimPending != null) {
    g.save();
    const slots = [];
    const sorted = [...(st.gimmicks ?? [])].sort((a, b) => a.beat - b.beat);
    g.font = '10px sans-serif';
    g.textBaseline = 'bottom';
    g.textAlign = 'left';
    for (const gm of sorted) {
      let k = slots.findIndex((e) => e <= gm.beat + 1e-6);
      if (k < 0) { k = slots.length; slots.push(0); }
      slots[k] = gm.end;
      const ya = yB(gm.beat), yb = yB(gm.end);
      if (ya < -20 || yb > h + 20) continue;
      const color = st.gimDefs[gm.type]?.color ?? '#fff';
      const on = gm === st.gimSel;
      if (on) {
        g.fillStyle = color;
        g.globalAlpha = 0.12;
        g.fillRect(A.x0, yb, A.x1 - A.x0, ya - yb);
        g.globalAlpha = 1;
      }
      const bw = 5, x = A.ep + 2 + Math.min(k, 2) * (bw + 1);
      g.fillStyle = color;
      g.globalAlpha = on ? 1 : 0.75;
      g.fillRect(x, yb, bw, Math.max(2, ya - yb));
      g.globalAlpha = 1;
      if (on) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x - 0.5, yb - 0.5, bw + 1, Math.max(2, ya - yb) + 1); }
      g.fillStyle = color;
      g.fillText(st.gimLabel(gm), A.x0 + 3, ya - 2);
    }
    if (st.gimPending != null) {
      const y = yB(st.gimPending);
      g.strokeStyle = '#fff';
      g.lineWidth = 1.5;
      g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(A.ep, y); g.lineTo(A.x1, y); g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#fff';
      g.fillText('기믹 시작', A.x0 + 3, y - 2);
    }
    g.restore();
  }

  // BPM 바뀌는 점
  g.textAlign = 'right';
  tempo.points.forEach((p) => {
    const y = yB(p.beat);
    if (y < -20 || y > h + 20) return;
    g.strokeStyle = '#ffa53c';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(A.x0 + (A.x1 - A.x0) * 0.6, y); g.lineTo(A.x1, y); g.stroke();
    g.fillStyle = '#ffa53c';
    g.fillText(`BPM ${fmtBpm(p.bpm)}`, A.x1 - 3, y - 2);
  });
  g.textAlign = 'left';

  // 재생 위치 줄
  g.strokeStyle = '#ff4d6d';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, py); g.lineTo(w, py); g.stroke();

  // 4면: 가장자리 면 띠 (지금 편집 중인 면은 진하게)
  if (st.mode === 4) {
    const ep = A.ep;
    const strips = {
      top: [0, 0, w, ep], bottom: [0, h - ep, w, ep],
      left: [0, ep, ep, h - 2 * ep], right: [w - ep, ep, ep, h - 2 * ep],
    };
    g.font = '11px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [side, [x, y, sw, sh]] of Object.entries(strips)) {
      const on = side === st.face;
      g.fillStyle = '#0b0d14';
      g.fillRect(x, y, sw, sh);
      g.fillStyle = st.sideColor[side];
      g.globalAlpha = on ? 0.35 : 0.1;
      g.fillRect(x, y, sw, sh);
      g.globalAlpha = on ? 1 : 0.6;
      if (sw > sh) g.fillText(SIDE_KO[side], x + sw / 2, y + sh / 2);
      else { g.save(); g.translate(x + sw / 2, y + sh / 2); g.rotate(side === 'left' ? -Math.PI / 2 : Math.PI / 2); g.fillText(SIDE_KO[side], 0, 0); g.restore(); }
      g.globalAlpha = 1;
    }
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  }

  if (!st.loaded && !st.notes.length) {
    g.fillStyle = '#6f7ea8';
    g.textAlign = 'center';
    g.font = '13px sans-serif';
    g.fillText('위에서 음악을 열어 주세요', w / 2, h * 0.3);
    g.textAlign = 'left';
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
}

export function fmtBpm(v) {
  return (Math.round(v * 100) / 100).toString();
}
