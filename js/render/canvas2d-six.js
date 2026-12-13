// 가로 6키 모드 렌더러 (Day 12). 4면 렌더러를 이어받아 글자·가운데 원 그리기는 그대로 쓰고,
// 레인·판정선·노트만 한 면(아래쪽 6키, 사다리꼴)으로 그린다. 그리기만 담당하고 게임 로직은 모른다.
// 배치 좌표는 "눕혀 든 화면" 기준 (js/game/layout6.js). 세로 화면이면 캔버스를 돌려서 그린다.

import { Canvas2DRenderer, scaleAt, withLongTails, hexA, drawX } from './canvas2d.js';

export class Canvas2DSixRenderer extends Canvas2DRenderer {
  draw(state) {
    const { ctx } = this;
    const { layout, style } = state;
    if (!layout) { super.draw(state); return; }
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    // 눕힌 화면 좌표 (x, y) → 세로 화면 (세로 폭 - y, x): 폰을 전원 버튼이 위로 오게 눕혔을 때 바로 보임
    if (layout.rotated) ctx.transform(0, 1, -1, 0, layout.pw, 0);
    const color = style.color;
    this.glow = state.theme && state.glowOn ? state.theme.glow : 0; // 빛 번짐 (Day 19 테마)
    if (state.theme) this.drawBackground(state.theme, layout.width, layout.height, layout.center);
    this.drawSixEdge(layout, style);
    // 원근 변화 (Day 39): 레인 사다리꼴·노트는 옮긴 소실점(state.vp)으로. 판정선·누르는 칸·가운데 원·글자는 그대로
    // 레인 교환 (Day 40): 키·판정 칸·노트는 옮긴 배치(state.swapLayout)로. 레인 선은 그대로
    const sw = state.swapLayout ?? layout;
    const fl = state.vp ? { ...sw, vanish: state.vp } : sw;
    this.drawSixField(state.vp ? { ...layout, vanish: state.vp } : layout, color);
    this.drawSixKeys(sw, state.pressed);
    this.drawSixJudgeBoxes(sw, style, state);
    this.drawSpawn(layout, state.pulse, state.theme?.center);
    this.drawSixLongBodies(fl, color, state);
    this.drawSixNotes(fl, color, { ...state, notes: withLongTails(state.notes) });
    this.drawSixLasers(fl, color, state);
    this.drawSixFlashes(fl, color, state);
    this.drawText(layout, state);
    this.drawResult(layout, state);
    this.drawGuide(layout, state);
    this.drawPause(layout, state);
    ctx.restore();
  }

  // 아래쪽 가장자리 색 띠 (어느 쪽이 아래인지 알려 줌)
  drawSixEdge(layout, style) {
    this.ctx.fillStyle = style.color;
    this.ctx.fillRect(0, layout.height - style.edgeBar, layout.width, style.edgeBar);
  }

  // 사다리꼴 레인: 판정선 위 레인 경계에서 위쪽 끝(좁은 쪽)까지 연한 선. 바깥 두 줄은 조금 진하게
  drawSixField(layout, color) {
    const { ctx } = this;
    const top = (x) => proj(layout, { x, y: layout.judgeY }, scaleAt(0, layout.perspective));
    ctx.lineWidth = 1;
    layout.xs.forEach((x, i) => {
      const edge = i === 0 || i === layout.xs.length - 1;
      ctx.strokeStyle = hexA(color, edge ? 0.45 : 0.2);
      const t = top(x);
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(x, layout.judgeY);
      ctx.stroke();
    });
    // 레인 구분: 판정선 아래 키 줄 안에 짧고 연한 선
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    for (const x of layout.xs.slice(1, -1)) { ctx.moveTo(x, layout.judgeY); ctx.lineTo(x, layout.frame.B); }
    ctx.stroke();
  }

  drawSixKeys(layout, pressed) {
    const { ctx } = this;
    for (const k of layout.keys) {
      const a = 0.25 * (pressed[k.id] || 0);
      if (a > 0) {
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(k.x, k.y, k.w, k.h);
      }
    }
  }

  // 판정 칸 (Day 13 보완): 선 하나 대신 레인마다 노트 크기에 맞춘 긴 네모 칸. 노트가 이 칸에 딱 겹칠 때 누르면 됨
  //  칸 높이 = 노트 두께 × judgeBoxScale (data/layout6.json). Day 31 보완: 아래쪽으로만 노트 두께 × judgeBoxDown 만큼 더 길게
  drawSixJudgeBoxes(layout, style, state) {
    const { ctx } = this;
    const h0 = state.noteThickness * style.judgeBoxScale;
    const h = h0 + state.noteThickness * (style.judgeBoxDown ?? 0);
    ctx.lineWidth = style.lineWidth * 0.7;
    layout.keys.forEach((k, i) => {
      const x = k.x + 3, w = k.w - 6, y = layout.judgeY - h0 / 2;
      const lc = laneColor(style, i, style.color);
      ctx.fillStyle = hexA(lc, 0.12);
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = lc;
      ctx.shadowColor = lc;
      ctx.shadowBlur = this.glow;
      ctx.strokeRect(x, y, w, h);
      ctx.shadowBlur = 0;
    });
  }

  // 노트: 판정선 위 레인 구간을 소실점 쪽으로 줄여 그린 납작한 막대 (4면과 같은 원근)
  drawSixNotes(layout, color, state) {
    const { ctx } = this;
    for (const n0 of state.notes) {
      const key = layout.keys[n0.key];
      if (!key) continue;
      // 배니시·어페어 (Day 38): 롱노트 머리는 headFade만큼 (0이면 안 그림)
      const n = n0.headFade == null ? n0 : { ...n0, fade: n0.fade * n0.headFade };
      if (n.fade <= 0) continue;
      const s = scaleAt(n.t, layout.perspective);
      const th = state.noteThickness * s * (n.size ?? 1);
      const gap = 3 * s;
      const a = proj(layout, { x: key.x, y: layout.judgeY }, s);
      const b = proj(layout, { x: key.x + key.w, y: layout.judgeY }, s);
      const lc = n.trap ?? laneColor(state.style, n.key, color); // 레인마다 테마 두 색 번갈아 (Day 19 보완), 함정은 함정 색 (Day 41)
      ctx.fillStyle = hexA(lc, 0.95 * n.fade);
      ctx.shadowColor = lc;
      ctx.shadowBlur = this.glow * s * n.fade;
      ctx.fillRect(a.x + gap, a.y - th / 2, b.x - a.x - 2 * gap, th);
      ctx.shadowBlur = 0;
      // 레이저 노트 (Day 43): 하얀 빛 테두리
      if (n.laser) {
        ctx.strokeStyle = `rgba(255,255,255,${0.95 * n.fade})`;
        ctx.lineWidth = Math.max(1.5, 2.5 * s);
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = Math.max(4, this.glow) * s * n.fade;
        ctx.strokeRect(a.x + gap, a.y - th / 2, b.x - a.x - 2 * gap, th);
        ctx.shadowBlur = 0;
      }
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * n.fade})`;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.moveTo(a.x + gap, a.y);
      ctx.lineTo(b.x - gap, b.y);
      ctx.stroke();
      if (n.trap) drawX(ctx, { x: (a.x + b.x) / 2, y: a.y }, Math.max(5, th * 0.9), Math.max(1.5, 2.5 * s), n.fade); // 함정 X (Day 41)
    }
  }

  // 롱노트 몸통: 머리~꼬리 사이를 레인 모양(사다리꼴) 반투명 띠로
  drawSixLongBodies(layout, color, state) {
    const { ctx } = this;
    for (const n of state.notes) {
      if (!n.long) continue;
      const key = layout.keys[n.key];
      if (!key) continue;
      // 배니시·어페어 (Day 38): 몸통은 보이는 범위(bodyTEnd ~ bodyT)만
      const bt = n.bodyT ?? n.t, bte = n.bodyTEnd ?? n.tEnd;
      if (bt <= bte) continue;
      const sh = scaleAt(bt, layout.perspective), st = scaleAt(bte, layout.perspective);
      const A = { x: key.x, y: layout.judgeY }, B = { x: key.x + key.w, y: layout.judgeY };
      const h1 = proj(layout, A, sh), h2 = proj(layout, B, sh), t2 = proj(layout, B, st), t1 = proj(layout, A, st);
      ctx.fillStyle = hexA(laneColor(state.style, n.key, color), state.longBodyAlpha * n.fade * (n.holding ? 1.5 : 1));
      ctx.beginPath();
      ctx.moveTo(h1.x + 3 * sh, h1.y); ctx.lineTo(h2.x - 3 * sh, h2.y); ctx.lineTo(t2.x - 3 * st, t2.y); ctx.lineTo(t1.x + 3 * st, t1.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 레이저 발사 (Day 43): 맞힌 레인을 판정선에서 위쪽 끝까지 레인 모양 그대로 채움
  drawSixLasers(layout, color, state) {
    if (!state.lasers?.length) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of state.lasers) {
      const key = layout.keys[l.key];
      if (!key) continue;
      const st = scaleAt(0, layout.perspective);
      const A = { x: key.x, y: layout.judgeY }, B = { x: key.x + key.w, y: layout.judgeY };
      const t1 = proj(layout, A, st), t2 = proj(layout, B, st);
      const lc = laneColor(state.style, l.key, color);
      ctx.fillStyle = hexA(lc, l.a);
      ctx.shadowColor = lc;
      ctx.shadowBlur = Math.max(8, this.glow * 2) * l.a;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t1.x, t1.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 맞힌 노트 번쩍임: 판정선 위에 두꺼운 노트를 그렸다가 빠르게 사라짐
  drawSixFlashes(layout, color, state) {
    if (!state.flashes || !state.flashes.length) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.flashes) {
      const grow = 1 + (1 - f.a) * 1.5;
      this.drawSixNotes(layout, color, { ...state, notes: [{ key: f.key, t: 1, fade: f.a * 0.9 }], noteThickness: state.noteThickness * 1.6 * grow });
    }
    ctx.restore();
  }
}

// 레인 색: 테마의 6키 색 목록(style.laneColors)을 레인마다 번갈아. 없으면 기본 색
function laneColor(style, i, fallback) {
  const list = style?.laneColors;
  return list && list.length ? list[i % list.length] : fallback;
}

// 판정선 위의 점 q를 소실점 쪽으로 비율 s만큼 줄인 위치
function proj(layout, q, s) {
  const v = layout.vanish;
  return { x: v.x + (q.x - v.x) * s, y: v.y + (q.y - v.y) * s };
}
