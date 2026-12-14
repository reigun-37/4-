// 가로 6키 모드 렌더러 (Day 12). 4면 렌더러를 이어받아 글자·구 그리기는 그대로 쓰고,
// 레인·판정선·노트만 한 면(아래쪽 6키, 사다리꼴)으로 그린다. Day 54부터 4면과 같은 유리 그림 (glass.js) 그리기만 담당하고 게임 로직은 모른다.
// 배치 좌표는 "눕혀 든 화면" 기준 (js/game/layout6.js). 세로 화면이면 캔버스를 돌려서 그린다.

import { Canvas2DRenderer, scaleAt, withLongTails } from './canvas2d.js';
import { ease } from './beam.js';

const TRAVEL = 0.7; // 클리어 때 구가 가운데로 오는 시간(초). 그 뒤 빛기둥 (Day 55)
import { glassBar, longTube, laserBand, judgeTube, hitGlow, sparkBurst } from './glass.js';

export class Canvas2DSixRenderer extends Canvas2DRenderer {
  draw(state) {
    const { ctx } = this;
    const { layout, style } = state;
    if (!layout) { super.draw(state); return; }
    ctx.fillStyle = '#04040c'; // 4면과 같은 어두운 바탕 (Day 54)
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    // 눕힌 화면 좌표 (x, y) → 세로 화면 (세로 폭 - y, x): 폰을 전원 버튼이 위로 오게 눕혔을 때 바로 보임
    if (layout.rotated) ctx.transform(0, 1, -1, 0, layout.pw, 0);
    this.glow = state.look && state.glowOn ? state.look.glow : 0; // 빛 번짐 (설정)
    this.time = performance.now() / 1000;
    // 원근 변화 (Day 39): 레인 사다리꼴·노트는 옮긴 소실점(state.vp)으로. 판정선·구·글자는 그대로
    // 레인 교환 (Day 40): 키·노트는 옮긴 배치(state.swapLayout)로. 레인 바닥은 그대로
    const sw = state.swapLayout ?? layout;
    const fl = state.vp ? { ...sw, vanish: state.vp } : sw;
    this.drawSixField(state.vp ? { ...layout, vanish: state.vp } : layout);
    this.drawSixKeys(sw, state.pressed);
    this.drawSixJudgeLine(layout);
    this.drawSixLongBodies(fl, state);
    this.drawSixNotes(fl, { ...state, notes: withLongTails(state.notes) });
    this.drawSixLasers(fl, state);
    this.drawSixFlashes(sw, state);
    this.drawSixSparks(sw, state);
    // 구 (Day 54): 오른쪽 위 모서리에 작게 (일시정지 버튼 자리, Day 50 시험 화면과 같은 자리·크기)
    // 클리어 (Day 55): 구가 0.7초 동안 커지며 가운데로 온 뒤 빛기둥. 레인은 살짝 어둡게
    const short = Math.min(layout.width, layout.height), r0 = Math.max(15, short * 0.036);
    const k = state.beamAt != null ? ease(state.beamAt / TRAVEL) : 0;
    if (k > 0) { ctx.fillStyle = `rgba(2,2,8,${0.5 * k})`; ctx.fillRect(0, 0, layout.width, layout.height); }
    const ax = layout.frame.R - r0 * 2, ay = layout.frame.T + r0 * 2, bx = layout.width / 2, by = layout.height * 0.47;
    const o = { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, r: r0 + (Math.max(26, short * 0.08) - r0) * k };
    const ba = state.beamAt != null && state.beamAt > TRAVEL ? state.beamAt - TRAVEL : null;
    this.drawOrbAt(o.x, o.y, o.r, { ...state, beamAt: ba });
    if (ba != null) this.beam.draw(ctx, o, ba, layout.width);
    this.drawText(layout, state);
    this.drawTitleCard(layout, state);
    this.drawResult(layout, state);
    this.drawGuide(layout, state);
    this.drawPause(layout, { ...state, orbCorner: true });
    ctx.restore();
  }

  // 사다리꼴 레인 (Day 54): 레인 바닥을 아주 연한 금빛으로 번갈아 칠하고, 레인 경계는 연한 하얀 선
  drawSixField(layout) {
    const { ctx } = this;
    const s0 = scaleAt(0, layout.perspective);
    const top = (x) => proj(layout, { x, y: layout.judgeY }, s0);
    for (let i = 0; i < layout.xs.length - 1; i++) {
      const a = top(layout.xs[i]), b = top(layout.xs[i + 1]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(layout.xs[i + 1], layout.judgeY); ctx.lineTo(layout.xs[i], layout.judgeY); ctx.closePath();
      ctx.fillStyle = i % 2 ? 'rgba(255,236,200,.025)' : 'rgba(255,236,200,.05)';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of layout.xs) { const t = top(x); ctx.moveTo(t.x, t.y); ctx.lineTo(x, layout.judgeY); }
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

  // 판정선 (Day 54): 네모 판정 칸 대신 하얀 유리 관 하나 + 레인 경계 작은 점 (4면과 같은 모양)
  drawSixJudgeLine(layout) {
    const { ctx } = this;
    const th = this.tubeTh(layout), xs = layout.xs, y = layout.judgeY;
    judgeTube(ctx, { x: xs[0], y }, { x: xs[xs.length - 1], y }, th);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (const x of xs.slice(1, -1)) { ctx.beginPath(); ctx.arc(x, y, th * 0.16, 0, Math.PI * 2); ctx.fill(); }
  }

  // 레인 하나를 판정선 위에서 소실점 쪽으로 s만큼 줄인 양 끝 (gap = 레인 폭 비율만큼 양쪽 띄움)
  lanePts(layout, key, s, gap = 0.14) {
    const g = key.w * gap;
    return [proj(layout, { x: key.x + g, y: layout.judgeY }, s), proj(layout, { x: key.x + key.w - g, y: layout.judgeY }, s)];
  }

  // 노트 (Day 54): 4면과 같은 금빛 유리 막대. 함정은 보랏빛 어두운 유리, 롱노트 꼬리(size < 1)는 0.7배
  drawSixNotes(layout, state) {
    for (const n of state.notes) {
      const key = layout.keys[n.key];
      if (!key) continue;
      const fade = n.fade * (n.headFade ?? 1); // 배니시·어페어 (Day 38)
      if (fade <= 0) continue;
      const s = scaleAt(n.t, layout.perspective);
      const tail = (n.size ?? 1) < 1;
      glassBar(this.ctx, this.lanePts(layout, key, s), state.noteThickness * s * (tail ? 0.7 : 1), n.trap ? 'trap' : 'tap', fade * (tail ? 0.85 : 1), this.time);
    }
  }

  // 롱노트 몸통 (Day 54): 속에 빛이 흐르는 유리 관 (사다리꼴)
  drawSixLongBodies(layout, state) {
    for (const n of state.notes) {
      if (!n.long) continue;
      const key = layout.keys[n.key];
      if (!key) continue;
      const bt = n.bodyT ?? n.t, bte = n.bodyTEnd ?? n.tEnd; // 배니시·어페어 (Day 38)
      if (bt <= bte) continue;
      const [h1, h2] = this.lanePts(layout, key, scaleAt(bt, layout.perspective), 0.06);
      const [t1, t2] = this.lanePts(layout, key, scaleAt(bte, layout.perspective), 0.06);
      longTube(this.ctx, h1, h2, t2, t1, !!n.holding, this.time, n.fade);
    }
  }

  // 레이저 발사 (Day 43, Day 54 유리): 맞힌 레인을 판정선에서 위쪽 끝까지 롱노트 모양 빛줄기로 채움
  drawSixLasers(layout, state) {
    if (!state.lasers?.length) return;
    const s0 = scaleAt(0, layout.perspective);
    for (const l of state.lasers) {
      const key = layout.keys[l.key];
      if (!key) continue;
      const [a1, b1] = this.lanePts(layout, key, 1, 0.06), [a2, b2] = this.lanePts(layout, key, s0, 0.06);
      laserBand(this.ctx, a1, b1, a2, b2, state.noteThickness, l.a, this.time);
    }
  }

  // 빛 조각 (Day 67): 맞힌 레인 판정선에서 소실점 쪽으로
  drawSixSparks(layout, state) {
    if (!state.sparks?.length) return;
    const th = this.tubeTh(layout), c = state.sparksCfg;
    for (const f of state.sparks) {
      const key = layout.keys[f.key];
      if (!key) continue;
      sparkBurst(this.ctx, [this.lanePts(layout, key, 1, 0.02)], layout.vanish, th, f.k, f.seed, f.big ? c.perfect : c.great);
    }
  }

  // 맞힌 노트 (Day 54): 판정선 유리 속이 그 레인만큼 환하게 차올랐다가 사라짐
  drawSixFlashes(layout, state) {
    if (!state.flashes || !state.flashes.length) return;
    const th = this.tubeTh(layout);
    for (const f of state.flashes) {
      const key = layout.keys[f.key];
      if (!key) continue;
      hitGlow(this.ctx, [this.lanePts(layout, key, 1, 0.02)], th, f.a);
    }
  }
}

// 판정선 위의 점 q를 소실점 쪽으로 비율 s만큼 줄인 위치
function proj(layout, q, s) {
  const v = layout.vanish;
  return { x: v.x + (q.x - v.x) * s, y: v.y + (q.y - v.y) * s };
}
