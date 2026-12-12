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
    this.drawLaneGuides(layout, style);
    this.drawAreas(layout, style);
    this.drawKeys(layout, style, state.pressed);
    this.drawSpawn(layout, state.pulse);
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

  // 중앙에서 각 키 경계로 뻗는 연한 안내선 (키가 보이는 면만)
  drawLaneGuides(layout, style) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    ctx.lineWidth = 1;
    for (const side of style.visibleKeys) {
      ctx.strokeStyle = hexA(style.colors[side], 0.18);
      const keys = layout.keys[side];
      const pts = [];
      keys.forEach((k, i) => {
        const p = innerEdge(side, k);
        if (i === 0) pts.push(p.a);
        pts.push(p.b);
      });
      for (const p of pts) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
  }

  // 4면의 키 영역 (아직 키가 없는 면은 연한 상자만)
  drawAreas(layout, style) {
    const { ctx } = this;
    for (const side of Object.keys(layout.areas)) {
      const a = layout.areas[side];
      const active = style.visibleKeys.includes(side);
      ctx.fillStyle = hexA(style.colors[side], active ? 0.06 : 0.05);
      ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.strokeStyle = hexA(style.colors[side], active ? 0.5 : 0.25);
      ctx.lineWidth = 1;
      ctx.setLineDash(active ? [] : [6, 6]);
      ctx.strokeRect(a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1);
      ctx.setLineDash([]);
    }
  }

  // 보이는 면의 키: 구분선, 눌림 표시, 판정선
  drawKeys(layout, style, pressed) {
    const { ctx } = this;
    for (const side of style.visibleKeys) {
      const color = style.colors[side];
      layout.keys[side].forEach((k, i) => {
        const glow = pressed[`${side}:${i}`] || 0;
        if (glow > 0) {
          ctx.fillStyle = hexA(color, 0.35 * glow);
          ctx.fillRect(k.x, k.y, k.w, k.h);
        }
        ctx.strokeStyle = hexA(color, 0.6);
        ctx.lineWidth = 2;
        ctx.strokeRect(k.x + 4, k.y + 4, k.w - 8, k.h - 8);
      });
      // 판정선: 키 영역의 안쪽(중앙을 향한) 가장자리
      const a = layout.areas[side];
      const e = innerEdge(side, a);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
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
    ctx.fillText(`${state.version} · ${Math.round(layout.width)}×${Math.round(layout.height)}`, cx, cy + r + size * 0.12);
    ctx.fillText(`안전 영역 ${s.top}/${s.right}/${s.bottom}/${s.left} · 소리: ${state.audioState}`, cx, cy + r + size * 0.17);
  }
}

// 사각형에서 중앙을 향한 변의 양 끝점
function innerEdge(side, r) {
  switch (side) {
    case 'bottom': return { a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y } };
    case 'top':    return { a: { x: r.x, y: r.y + r.h }, b: { x: r.x + r.w, y: r.y + r.h } };
    case 'left':   return { a: { x: r.x + r.w, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } };
    default:       return { a: { x: r.x, y: r.y }, b: { x: r.x, y: r.y + r.h } };
  }
}

// '#rrggbb' 색에 투명도 붙이기
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
