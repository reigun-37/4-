// Canvas 2D 렌더러. 화면 그리기만 담당하고 게임 로직은 모른다.
// 나중에 WebGL로 바꿀 때는 같은 메서드를 가진 다른 렌더러를 만들어 바꿔 끼운다.

export class Canvas2DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.resize();
  }

  // 고해상도 화면(레티나)에서도 선명하게 그리도록 픽셀 비율을 반영
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // state: 게임 쪽에서 넘겨주는 그릴 정보 (layout, style, pressed 등)
  draw(state) {
    const { ctx, width: w, height: h } = this;
    const { layout, style } = state;
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, w, h);
    if (!layout) return;

    this.drawEdgeBars(style, w, h);
    if (state.laneAid === 1) this.drawLaneStripes(layout);
    if (state.laneAid === 3) this.drawLaneLights(layout, style, state.notes);
    this.drawGuides(layout, style);
    this.drawKeys(layout, state.pressed);
    this.drawLaneTicks(layout);
    this.drawJudgeLines(layout, style, state.laneAid);
    if (state.laneAid === 2) this.drawLineTicks(layout, style);
    this.drawSpawn(layout, state.pulse);
    this.drawNotes(layout, style, state);
    this.drawText(layout, state);
  }

  // 화면 가장자리 색 띠: 각 면이 모서리까지 닿고, 모서리는 대각선으로 나눈다
  drawEdgeBars(style, w, h) {
    const { ctx } = this;
    const t = style.edgeBar;
    const c = style.colors;
    const poly = (color, pts) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath();
      ctx.fill();
    };
    poly(c.top,    [0, 0, w, 0, w - t, t, t, t]);
    poly(c.bottom, [0, h, w, h, w - t, h - t, t, h - t]);
    poly(c.left,   [0, 0, t, t, t, h - t, 0, h]);
    poly(c.right,  [w, 0, w - t, t, w - t, h - t, w, h]);
  }

  // [구분 1] 바닥 줄무늬: 레인을 하나 걸러 아주 연하게 칠함
  drawLaneStripes(layout) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (const side of Object.keys(layout.lanes)) {
      layout.lanes[side].forEach((_, i) => {
        if (i % 2 === 1) fillWedge(ctx, layout, side, i);
      });
    }
  }

  // [구분 3] 노트가 날아가는 레인을 그 면 색으로 은은하게 밝힘 (가까워질수록 진하게)
  drawLaneLights(layout, style, notes) {
    const { ctx } = this;
    for (const n of notes) {
      const key = layout.keys[n.key];
      if (!key) continue;
      for (const { side, lane } of key.lanes) {
        ctx.fillStyle = hexA(style.colors[side], (0.04 + 0.12 * n.t) * n.fade);
        fillWedge(ctx, layout, side, lane);
      }
    }
  }

  // [구분 2] 판정선 위 레인 경계에 짧은 눈금
  drawLineTicks(layout, style) {
    const { ctx } = this;
    const { xs, ys } = layout.grid;
    const ln = layout.lines;
    const len = 9;
    ctx.lineWidth = 2;
    for (const side of Object.keys(ln)) {
      const l = ln[side];
      ctx.strokeStyle = style.colors[side];
      ctx.beginPath();
      if (side === 'top' || side === 'bottom') {
        for (const x of xs.slice(2, -2)) { ctx.moveTo(x, l.y1 - len); ctx.lineTo(x, l.y1 + len); }
        // 모서리 레인 경계
        for (const x of [xs[1], xs[xs.length - 2]]) { ctx.moveTo(x, l.y1 - len); ctx.lineTo(x, l.y1 + len); }
      } else {
        for (const y of ys.slice(1, -1)) { ctx.moveTo(l.x1 - len, y); ctx.lineTo(l.x1 + len, y); }
      }
      ctx.stroke();
    }
  }

  // 원근선: 중앙에서 각 면 판정선 위의 레인 경계로 뻗는 연한 선 (맨 끝 두 줄은 모서리에서 겹쳐 보기 힘들어 뺌)
  drawGuides(layout, style) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const { xs, ys } = layout.grid;
    const ln = layout.lines;
    const ends = {
      top: xs.slice(1, -1).map((x) => [x, ln.top.y1]),
      bottom: xs.slice(1, -1).map((x) => [x, ln.bottom.y1]),
      left: ys.slice(1, -1).map((y) => [ln.left.x1, y]),
      right: ys.slice(1, -1).map((y) => [ln.right.x1, y]),
    };
    ctx.lineWidth = 1;
    for (const side of Object.keys(ends)) {
      ctx.strokeStyle = hexA(style.colors[side], 0.22);
      ctx.beginPath();
      for (const [x, y] of ends[side]) { ctx.moveTo(cx, cy); ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }

  // 키(터치 칸): 평소엔 보이지 않고, 누를 때만 잠깐 밝아짐
  drawKeys(layout, pressed) {
    const { ctx } = this;
    for (const k of layout.keys) {
      const glow = pressed[k.id] || 0;
      const a = 0.25 * glow;
      if (a > 0) {
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(k.x, k.y, k.w, k.h);
      }
    }
  }

  // 레인 구분: 판정선 바깥쪽 키 줄 안에 짧고 연한 선
  drawLaneTicks(layout) {
    const { ctx } = this;
    const { L, T, R, B } = layout.frame;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const { xs, ys } = layout.grid;
    const d = layout.lanes.bottom[1].h; // 누르는 칸 깊이
    for (const x of xs.slice(1, -1)) { ctx.moveTo(x, B - d); ctx.lineTo(x, B); ctx.moveTo(x, T); ctx.lineTo(x, T + d); }
    for (const y of ys.slice(1, -1)) { ctx.moveTo(L, y); ctx.lineTo(L + d, y); ctx.moveTo(R - d, y); ctx.lineTo(R, y); }
    ctx.stroke();
  }

  // 판정선 4개: 서로 만나는 점(모서리 교차점)까지만 그림
  drawJudgeLines(layout, style, laneAid) {
    const { ctx } = this;
    ctx.lineWidth = style.lineWidth;
    ctx.lineCap = 'butt';
    if (laneAid === 4) {
      // [구분 4] 레인마다 색을 진하게·연하게 번갈아
      for (const side of ['left', 'right', 'top', 'bottom']) {
        layout.lanes[side].forEach((_, i) => {
          const seg = laneSegment(layout, side, i);
          ctx.strokeStyle = laneShade(style.colors[side], i);
          ctx.beginPath();
          ctx.moveTo(seg.a.x, seg.a.y);
          ctx.lineTo(seg.b.x, seg.b.y);
          ctx.stroke();
        });
      }
      return;
    }
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const l = layout.lines[side];
      ctx.strokeStyle = style.colors[side];
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
    }
  }

  // 노트: 레인의 판정선 구간을 중앙(소실점) 쪽으로 원근 축소해서 그린다.
  // 진행도 t에서 크기 비율 s = 1 / (1 + D·(1-t)) (D = 원근 깊이). 중앙에서 작게 → 판정선에서 원래 크기.
  // 모서리 키 노트는 두 면의 끝 레인을 이어 ㄱ·ㄴ 모양 하나로 그린다.
  drawNotes(layout, style, state) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const D = state.perspectiveDepth;
    for (const n of state.notes) {
      const key = layout.keys[n.key];
      if (!key) continue;
      const s = 1 / (1 + D * (1 - n.t));
      const p = (q) => ({ x: cx + (q.x - cx) * s, y: cy + (q.y - cy) * s });
      const th = state.noteThickness * s;
      const gap = 3 * s; // 이웃 레인과 살짝 띄우기
      const corner = key.lanes.length > 1;
      const center = []; // 흰 중심선용 점들
      for (const { side, lane } of key.lanes) {
        let { a, b } = laneSegment(layout, side, lane);
        // 모서리 노트: 교차점 쪽 끝은 두께 절반만큼 늘려 ㄱ·ㄴ 꺾임을 메우고, 반대쪽 끝만 띄움
        const along = side === 'top' || side === 'bottom' ? [1, 0] : [0, 1];
        const cornerPt = corner ? cornerPoint(layout, key.id) : null;
        a = p(a); b = p(b);
        const ext = (pt, sign) => ({ x: pt.x + along[0] * sign, y: pt.y + along[1] * sign });
        const aIsCorner = cornerPt && Math.hypot(a.x - p(cornerPt).x, a.y - p(cornerPt).y) < 0.5;
        const bIsCorner = cornerPt && !aIsCorner;
        a = ext(a, aIsCorner ? -th / 2 : gap);
        b = ext(b, bIsCorner ? th / 2 : -gap);
        const out = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[side];
        const h = th / 2;
        const base = state.laneAid === 4 ? laneShade(style.colors[side], lane) : style.colors[side];
        ctx.fillStyle = withAlpha(base, 0.95 * n.fade);
        ctx.beginPath();
        ctx.moveTo(a.x - out[0] * h, a.y - out[1] * h);
        ctx.lineTo(b.x - out[0] * h, b.y - out[1] * h);
        ctx.lineTo(b.x + out[0] * h, b.y + out[1] * h);
        ctx.lineTo(a.x + out[0] * h, a.y + out[1] * h);
        ctx.closePath();
        ctx.fill();
        center.push([a, b]);
      }
      // 흰 중심선 (모서리 노트는 꺾인 한 줄로 이어져 하나의 노트로 보이게)
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * n.fade})`;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      if (corner) {
        const cp = p(cornerPoint(layout, key.id));
        const far = (seg) => (Math.hypot(seg[0].x - cp.x, seg[0].y - cp.y) > Math.hypot(seg[1].x - cp.x, seg[1].y - cp.y) ? seg[0] : seg[1]);
        const f1 = far(center[0]), f2 = far(center[1]);
        ctx.moveTo(f1.x, f1.y); ctx.lineTo(cp.x, cp.y); ctx.lineTo(f2.x, f2.y);
      } else {
        ctx.moveTo(center[0][0].x, center[0][0].y); ctx.lineTo(center[0][1].x, center[0][1].y);
      }
      ctx.stroke();
    }
  }

  // 중앙 생성 영역 (터치하면 퍼지는 원)
  drawSpawn(layout, pulse) {
    const { ctx } = this;
    const { x, y, r } = layout.center;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (pulse > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${pulse * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + (1 - pulse) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 글자 UI: 중앙에 연하게 (설계 원칙 6)
  drawText(layout, state) {
    const { ctx } = this;
    const { x: cx, y: cy, r } = layout.center;
    const size = Math.min(layout.width, layout.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = `bold ${Math.round(size * 0.06)}px system-ui, sans-serif`;
    ctx.fillText('4면 리듬게임', cx, cy - r - size * 0.08);

    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = `${Math.round(size * 0.035)}px system-ui, sans-serif`;
    ctx.fillText(state.message, cx, cy + r + size * 0.06);

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = `${Math.round(size * 0.03)}px system-ui, sans-serif`;
    const s = state.safe;
    ctx.fillText(state.version, cx, cy + r + size * 0.12);
    ctx.fillText(`${Math.round(layout.width)}×${Math.round(layout.height)} · 안전 영역 ${s.top}/${s.right}/${s.bottom}/${s.left} · 소리: ${state.audioState}`, cx, cy + r + size * 0.17);
  }
}

// 판정선 위에서 한 레인이 차지하는 구간 (양 끝점). 모서리 레인은 판정선 끝(교차점)까지로 자름
function laneSegment(layout, side, lane) {
  const { xs, ys } = layout.grid;
  const ln = layout.lines[side];
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  if (side === 'top' || side === 'bottom') {
    return {
      a: { x: clamp(xs[lane], ln.x1, ln.x2), y: ln.y1 },
      b: { x: clamp(xs[lane + 1], ln.x1, ln.x2), y: ln.y1 },
    };
  }
  return {
    a: { x: ln.x1, y: clamp(ys[lane], ln.y1, ln.y2) },
    b: { x: ln.x1, y: clamp(ys[lane + 1], ln.y1, ln.y2) },
  };
}

// 중앙에서 한 레인의 판정선 구간까지 이어지는 부채꼴(삼각형) 칠하기
function fillWedge(ctx, layout, side, lane) {
  const { a, b } = laneSegment(layout, side, lane);
  const { x, y } = layout.center;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.closePath();
  ctx.fill();
}

// [구분 4] 짝수 번째 레인은 원래 색, 홀수 번째 레인은 흰색을 섞어 연하게
function laneShade(hex, lane) {
  if (lane % 2 === 0) return hex;
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * 0.55);
  return `rgb(${mix((n >> 16) & 255)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

// '#rrggbb' 또는 'rgb(r,g,b)' 색에 투명도 붙이기
function withAlpha(color, a) {
  if (color.startsWith('#')) return hexA(color, a);
  return color.replace('rgb(', 'rgba(').replace(')', `,${a})`);
}

// 모서리 키의 판정선 교차점
function cornerPoint(layout, id) {
  const ln = layout.lines;
  return { x: id[1] === 'L' ? ln.left.x1 : ln.right.x1, y: id[0] === 'T' ? ln.top.y1 : ln.bottom.y1 };
}

// '#rrggbb' 색에 투명도 붙이기
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
