// Canvas 2D 렌더러. 화면 그리기만 담당하고 게임 로직은 모른다.
// 나중에 WebGL로 바꿀 때는 같은 메서드를 가진 다른 렌더러를 만들어 바꿔 끼운다.
// Day 53: 4면은 「무너진 신전의 신성한 구」 그림 (하얀 유리 판정선, 금빛 유리 노트, 가운데 구). 유리 그리기 도구는 glass.js
//  (가로 6키는 canvas2d-six.js가 따로 그림. Day 54에 바꿈)
import { glassBar, longTube, laserBand, judgeTube, hitGlow, sparkBurst } from './glass.js';
import { LightBeam, ease } from './beam.js';
import { landView } from '../game/layout.js';

export class Canvas2DRenderer {
  constructor(canvas) {
    this.beam = new LightBeam();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.resize();
  }

  // 고해상도 화면(레티나)에서도 선명하게 그리도록 픽셀 비율을 반영
  resize() {
    const dpr = renderDpr();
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
    ctx.fillStyle = '#04040c'; // 밤하늘보다 어두운 바탕 (Day 53)
    ctx.fillRect(0, 0, w, h);
    if (!layout) {
      if (state.fatal) this.drawFatal(state.fatal, state.version, w, h);
      return;
    }
    // 화면이 가로인 4면 (Day 58): 세로로 계산한 판을 눕혀 그림 (세로 왼쪽 면이 화면 아래)
    if (layout.screenRot) { ctx.save(); ctx.transform(0, -1, 1, 0, 0, layout.width); }
    this.drawBoard(state);
    if (layout.screenRot) ctx.restore();
  }

  drawBoard(state) {
    const { ctx, width: w, height: h } = this;
    const { layout, style } = state;
    this.glow = state.look && state.glowOn ? state.look.glow : 0; // 빛 번짐 (설정)
    this.time = performance.now() / 1000; // 유리 속 물결 빛이 일렁이는 시각
    // 원근 변화 (Day 39): 노트·원근선·가운데 원은 옮긴 소실점(state.vp)으로. 판정선·누르는 칸·글자는 그대로
    // 레인 교환 (Day 40): 키·노트는 옮긴 배치(state.swapLayout)로
    const sw = state.swapLayout ?? layout;
    const fl = state.vp ? { ...sw, center: { ...sw.center, x: state.vp.x, y: state.vp.y } } : sw;

    if (state.laneStripes) this.drawLaneStripes(fl);
    if (state.laneLights) this.drawLaneLights(fl, style, state.notes);
    this.drawGuides(fl, style);
    this.drawKeys(sw, state.pressed);
    this.drawJudgeLines(layout, style);
    this.drawLongBodies(fl, style, state);
    this.drawNotes(fl, style, { ...state, notes: withLongTails(state.notes) });
    this.drawLasers(fl, style, state);
    this.drawFlashes(fl, style, state);
    this.drawSparks(fl, state);
    // 4면 가로 보기 (Day 57): 세로 화면이면 구·빛기둥·가운데 글자·결과·안내를 눕혀서 그림 (폰을 가로로 들고 함)
    const land = landView(layout);
    if (land) { ctx.save(); land.apply(ctx); }
    const lf = land ? land.view(fl) : fl, ll = land ? land.view(layout) : layout;
    this.drawOrb(lf, state);
    // 클리어 빛기둥 (Day 55): 가운데 구에서 위로
    if (state.beamAt != null) this.beam.draw(ctx, { x: lf.center.x, y: lf.center.y, r: Math.max(15, Math.min(w, h) * 0.036) }, state.beamAt, ll.width);
    this.drawText(ll, state);
    this.drawTitleCard(ll, state);
    this.drawResult(ll, state);
    this.drawGuide(ll, state);
    if (land) ctx.restore();
    this.drawPause(layout, state);
  }

  // 설정 파일 오류 (Day 9): 게임을 그릴 수 없을 때 가운데에 오류 글자만
  drawFatal(msg, version, w, h) {
    const { ctx } = this;
    const size = Math.min(w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,140,140,0.9)';
    ctx.font = `bold ${Math.round(size * 0.04)}px system-ui, sans-serif`;
    ctx.fillText(msg, w / 2, h / 2, w * 0.92);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = `${Math.round(size * 0.03)}px system-ui, sans-serif`;
    ctx.fillText(version, w / 2, h / 2 + size * 0.07);
  }

  // 바닥 줄무늬 (설정): 레인을 하나 걸러 아주 연하게 칠함
  drawLaneStripes(layout) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,214,150,0.05)'; // 금빛 (Day 50 결정)
    for (const side of Object.keys(layout.lanes)) {
      layout.lanes[side].forEach((_, i) => {
        if (i % 2 === 1) fillWedge(ctx, layout, side, i);
      });
    }
  }

  // 노트 레인 빛 (설정): 노트가 날아가는 레인을 금빛으로 은은하게 밝힘 (가까워질수록 진하게). 모서리·함정 노트는 뺌
  drawLaneLights(layout, style, notes) {
    const { ctx } = this;
    for (const n of notes) {
      const key = layout.keys[n.key];
      if (!key || key.lanes.length > 1 || n.trap) continue;
      for (const { side, lane } of key.lanes) {
        ctx.fillStyle = `rgba(255,214,150,${(0.04 + 0.12 * Math.min(1, n.t)) * n.fade * (n.headFade ?? 1)})`;
        fillWedge(ctx, layout, side, lane);
      }
    }
  }

  // 원근선 (Day 53): 가운데에서 네 모서리로 아주 연한 선 4개 (깊이감만)
  drawGuides(layout) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const ln = layout.lines;
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [x, y] of [[ln.left.x1, ln.top.y1], [ln.right.x1, ln.top.y1], [ln.left.x1, ln.bottom.y1], [ln.right.x1, ln.bottom.y1]]) { ctx.moveTo(cx, cy); ctx.lineTo(x, y); }
    ctx.stroke();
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

  // 판정선 굵기 (Day 53): 짧은 변의 2%, 최소 7
  tubeTh(layout) { return Math.max(7, Math.min(layout.width, layout.height) * 0.02); }

  // 판정선 4개 (Day 53): 하얀 유리 관. 서로 만나는 점(모서리 교차점)까지. 레인 경계는 작은 점
  drawJudgeLines(layout) {
    const { ctx } = this;
    const th = this.tubeTh(layout);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const l = layout.lines[side];
      judgeTube(ctx, { x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }, th);
    }
    const { xs, ys } = layout.grid, ln = layout.lines;
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    const dot = (x, y) => { ctx.beginPath(); ctx.arc(x, y, th * 0.16, 0, Math.PI * 2); ctx.fill(); };
    for (const x of xs.slice(1, -1)) if (x > ln.top.x1 && x < ln.top.x2) { dot(x, ln.top.y1); dot(x, ln.bottom.y1); }
    for (const y of ys.slice(1, -1)) if (y > ln.left.y1 && y < ln.left.y2) { dot(ln.left.x1, y); dot(ln.right.x1, y); }
  }

  // 가운데 구 (Day 53): 지금 진행 상태의 구 그림(state.orb = assets/orb의 이름, 없으면 빛만). 일시정지 버튼 자리
  //  반지름 = 짧은 변 × 0.036 (최소 15, Day 50 시험과 같음). 누르면(pulse) 빛 고리가 퍼짐
  drawOrb(layout, state) {
    const { x, y } = layout.center;
    this.drawOrbAt(x, y, Math.max(15, Math.min(layout.width, layout.height) * 0.036), state);
  }
  // 구 하나를 (x, y)에 반지름 r로 (6키는 오른쪽 위 모서리, Day 54)
  drawOrbAt(x, y, r, state) {
    const { ctx } = this;
    // 뒤에 은은한 금빛
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, `rgba(255,232,190,${state.orb ? 0.22 : 0.5})`); g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    if (!state.orb) { // 조각이 아직 0~1개: 구 없이 빛 한 점
      const c = ctx.createRadialGradient(x, y, 0, x, y, r * 0.8);
      c.addColorStop(0, 'rgba(255,252,240,.95)'); c.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = c; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    // 빛기둥 (Day 55): 빛을 모으며 말랑하게 눌렸다 튀고, 빛이 터지는 순간 완전한 구로 바뀜
    const ba = state.beamAt;
    const sq = ba != null ? this.beam.squash(ba) : { sx: 1, sy: 1 };
    const whole = ba != null ? this.beam.whole(ba) : 0;
    const S = r / 0.3; // 그림 속 구 반지름 = 그림의 0.3
    ctx.save(); ctx.translate(x, y); ctx.scale(sq.sx, sq.sy);
    if (state.orb && whole < 1) {
      const im = this.orbImage(state.orb);
      if (im.complete && im.naturalWidth) { ctx.globalAlpha = 1 - whole; ctx.drawImage(im, -S, -S, S * 2, S * 2); }
    }
    if (whole > 0) {
      const im = this.orbImage('full');
      if (im.complete && im.naturalWidth) { ctx.globalAlpha = whole; ctx.drawImage(im, -S, -S, S * 2, S * 2); }
    }
    ctx.restore();
    if (state.pulse > 0) {
      ctx.strokeStyle = `rgba(255,236,190,${state.pulse * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + (1 - state.pulse) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  orbImage(name) {
    this.orbs ??= {};
    if (!this.orbs[name]) { const im = new Image(); im.src = `assets/orb/${name}.png`; this.orbs[name] = im; }
    return this.orbs[name];
  }

  // 테마 바탕 (Day 19): 그라데이션 + 별 + 가운데 은은한 빛. 크기나 테마가 바뀔 때만 다시 만들어 두고 매 프레임 붙여 넣음
  drawBackground(theme, w, h, center) {
    const key = `${w}x${h}:${theme.id}`;
    if (this.bgKey !== key) {
      this.bgKey = key;
      const dpr = renderDpr();
      const c = this.bgCanvas ?? (this.bgCanvas = document.createElement('canvas'));
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, theme.background[0]);
      grad.addColorStop(1, theme.background[1] ?? theme.background[0]);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < theme.stars; i++) {
        g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`;
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, 0.3 + rnd() * 1.2, 0, Math.PI * 2);
        g.fill();
      }
      if (theme.sun) {
        const r = Math.min(w, h) * theme.sun.radius;
        const rg = g.createRadialGradient(center.x, center.y, 0, center.x, center.y, r);
        rg.addColorStop(0, hexA(theme.sun.color, theme.sun.alpha));
        rg.addColorStop(1, hexA(theme.sun.color, 0));
        g.fillStyle = rg;
        g.fillRect(0, 0, w, h);
      }
    }
    this.ctx.drawImage(this.bgCanvas, 0, 0, w, h);
  }

  // 노트의 막대 점들 (Day 53): 판정선 위 레인 구간을 중앙(소실점) 쪽으로 원근 축소. 진행도 t에서 크기 비율 s = scaleAt(t)
  //  보통 노트는 양 끝을 레인 폭의 14%씩 띄운 막대, 모서리 키 노트는 두 면 끝 레인을 이은 ㄱ·ㄴ 꺾인 막대 하나
  notePts(layout, key, s, gap = 0.14) {
    const { x: cx, y: cy } = layout.center;
    const p = (q) => ({ x: cx + (q.x - cx) * s, y: cy + (q.y - cy) * s });
    if (key.lanes.length > 1) {
      const cp = cornerPoint(layout, key.id);
      const far = ({ side, lane }) => { const { a, b } = laneSegment(layout, side, lane); return Math.hypot(a.x - cp.x, a.y - cp.y) > Math.hypot(b.x - cp.x, b.y - cp.y) ? a : b; };
      return [p(far(key.lanes[0])), p(cp), p(far(key.lanes[1]))];
    }
    const { side, lane } = key.lanes[0];
    const { a, b } = laneSegment(layout, side, lane);
    const g = gap; // 이웃 노트와 틈 + 둥근 끝 자리
    return [p({ x: a.x + (b.x - a.x) * g, y: a.y + (b.y - a.y) * g }), p({ x: b.x - (b.x - a.x) * g, y: b.y - (b.y - a.y) * g })];
  }

  // 노트 (Day 53): 금빛이 비치는 하얀 유리 막대. 함정은 보랏빛 어두운 유리. 롱노트 꼬리(size < 1)는 0.7배 막대
  drawNotes(layout, style, state) {
    const { ctx } = this;
    const D = state.perspectiveDepth;
    for (const n of state.notes) {
      const key = layout.keys[n.key];
      if (!key) continue;
      // 배니시·어페어 (Day 38): 롱노트 머리는 headFade만큼 (0이면 안 그림)
      const fade = n.fade * (n.headFade ?? 1);
      if (fade <= 0) continue;
      const s = scaleAt(n.t, D);
      const tail = (n.size ?? 1) < 1;
      const th = state.noteThickness * s * (tail ? 0.7 : 1);
      glassBar(ctx, this.notePts(layout, key, s), th, n.trap ? 'trap' : 'tap', fade * (tail ? 0.85 : 1), this.time);
    }
  }

  // 롱노트 몸통 (Day 53): 머리(t)와 꼬리(tEnd) 사이를 속에 빛이 흐르는 유리 관으로 (원근 때문에 꼬리 쪽이 좁은 사다리꼴)
  //  모서리 롱노트는 두 면 끝 레인에 관 두 개가 꼭짓점에서 만나 ㄱ·ㄴ 모양
  drawLongBodies(layout, style, state) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const D = state.perspectiveDepth;
    for (const n of state.notes) {
      if (!n.long) continue;
      const key = layout.keys[n.key];
      if (!key) continue;
      // 배니시·어페어 (Day 38): 몸통은 보이는 범위(bodyTEnd ~ bodyT)만
      const bt = n.bodyT ?? n.t, bte = n.bodyTEnd ?? n.tEnd;
      if (bt <= bte) continue;
      const sh = scaleAt(bt, D), st = scaleAt(bte, D);
      const p = (q, s) => ({ x: cx + (q.x - cx) * s, y: cy + (q.y - cy) * s });
      for (const { side, lane } of key.lanes) {
        const { a, b } = laneSegment(layout, side, lane);
        longTube(ctx, p(a, sh), p(b, sh), p(b, st), p(a, st), !!n.holding, this.time, n.fade);
      }
    }
  }

  // 레이저 발사 (Day 43, Day 53 유리): 맞힌 레인의 판정선에서 반대편(상↔하, 좌↔우) 같은 번호 레인의 판정선까지
  //  롱노트와 같은 모양(머리 막대 + 빛이 흐르는 관 + 꼬리 막대)이 진한 빛 바탕 위에
  drawLasers(layout, style, state) {
    if (!state.lasers?.length) return;
    const opp = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    for (const l of state.lasers) {
      const key = layout.keys[l.key];
      if (!key || key.lanes.length !== 1) continue;
      const { side, lane } = key.lanes[0];
      const s1 = laneSegment(layout, side, lane), s2 = laneSegment(layout, opp[side], lane);
      laserBand(this.ctx, s1.a, s1.b, s2.a, s2.b, state.noteThickness, l.a, this.time);
    }
  }

  // 맞힌 노트 (Day 53): 판정선 유리 속이 그 노트 모양으로 환하게 차올랐다가 사라짐
  drawFlashes(layout, style, state) {
    if (!state.flashes || !state.flashes.length) return;
    const th = this.tubeTh(layout);
    for (const f of state.flashes) {
      const key = layout.keys[f.key];
      if (!key) continue;
      const pts = this.notePts(layout, key, 1, 0);
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
      hitGlow(this.ctx, segs, th, f.a);
    }
  }

  // 빛 조각 (Day 67): 맞힌 판정선에서 가운데 쪽으로 튀는 금빛 유리 조각
  drawSparks(layout, state) {
    if (!state.sparks?.length) return;
    const th = this.tubeTh(layout), c = state.sparksCfg, to = layout.center;
    for (const f of state.sparks) {
      const key = layout.keys[f.key];
      if (!key) continue;
      const pts = this.notePts(layout, key, 1, 0), segs = [];
      for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]);
      sparkBurst(this.ctx, segs, to, th, f.k, f.seed, f.big ? c.perfect : c.great);
    }
  }

  // 중앙 생성 영역 (터치하면 퍼지는 원)
  drawSpawn(layout, pulse, color = '#ffffff') {
    const { ctx } = this;
    const { x, y, r } = layout.center;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexA(color, 0.45);
    ctx.shadowColor = color;
    ctx.shadowBlur = this.glow * 0.6;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (pulse > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${pulse * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + (1 - pulse) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 글자 UI: 중앙에 연하게 (설계 원칙 6)
  // 곡 시작 카드 (Day 68): 가운데에 유리 카드로 곡 제목, 아래에 4면/6키 · 채보 이름 · 난이도. 살짝 떠오르며 나타났다 사라짐
  drawTitleCard(layout, state) {
    const tc = state.titleCard;
    if (!tc || tc.a <= 0 || !tc.title) return;
    const { ctx } = this;
    const size = Math.min(layout.width, layout.height);
    const cx = layout.center.x, cy = layout.center.y - (1 - tc.a) * size * 0.02;
    ctx.save();
    ctx.globalAlpha = tc.a;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tFont = `bold ${Math.round(size * 0.058)}px system-ui, sans-serif`, sFont = `${Math.round(size * 0.03)}px system-ui, sans-serif`;
    ctx.font = tFont; const tw = ctx.measureText(tc.title).width;
    ctx.font = sFont; const sw = ctx.measureText(tc.sub).width;
    const w = Math.min(layout.width * 0.86, Math.max(tw, sw) + size * 0.16), h = size * 0.2;
    const x = cx - w / 2, y = cy - h / 2;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,250,240,0.16)'); g.addColorStop(1, 'rgba(255,236,200,0.05)');
    ctx.fillStyle = 'rgba(6,6,18,0.55)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h * 0.22); ctx.fill();
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'rgba(255,214,150,0.5)'; ctx.shadowBlur = size * 0.03;
    ctx.strokeStyle = 'rgba(255,236,200,0.4)'; ctx.lineWidth = Math.max(1, size * 0.003); ctx.stroke();
    ctx.shadowBlur = size * 0.02;
    ctx.fillStyle = '#fff6e6'; ctx.font = tFont;
    ctx.fillText(tc.title, cx, cy - h * 0.14, w - size * 0.06);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,226,176,0.85)'; ctx.font = sFont;
    ctx.fillText(tc.sub, cx, cy + h * 0.25, w - size * 0.06);
    ctx.restore();
  }

  drawText(layout, state) {
    if (state.result || state.beamAt != null) return; // 결과 화면(Day 24)·클리어 빛기둥(Day 55) 때는 가운데 글자를 숨김
    const { ctx } = this;
    const { x: cx, y: cy, r } = layout.center;
    const size = Math.min(layout.width, layout.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // disp: 영문·숫자 글꼴 TBDisplay (Day 21, css/style.css). 한글이 들어간 글자는 기본 글꼴
    const font = (k, bold = false, disp = false) => `${bold ? 'bold ' : ''}${Math.round(size * k)}px ${disp ? "'TBDisplay', " : ''}system-ui, sans-serif`;
    const hud = state.hud;

    // 원 위쪽: 판정 글자, 그 아래 빠름·느림
    if (hud && hud.judge) {
      const color = JUDGE_COLORS[hud.judge] || '255,255,255';
      ctx.fillStyle = `rgba(${color},${0.55 * hud.alpha})`;
      ctx.font = font(0.07 * (1 + 0.12 * hud.pop), true, true);
      ctx.shadowColor = `rgb(${color})`;
      ctx.shadowBlur = this.glow * 0.8 * hud.alpha;
      ctx.fillText(hud.judge.toUpperCase(), cx, cy - r - size * 0.12);
      ctx.shadowBlur = 0;
      if (hud.timing) {
        ctx.fillStyle = `rgba(${hud.timing === 'fast' ? '255,226,170' : '190,150,255'},${0.5 * hud.alpha})`; // 빠름 금빛, 느림 보랏빛 (Day 53)
        ctx.font = font(0.032, true, true);
        ctx.fillText(hud.timing === 'fast' ? 'FAST' : 'SLOW', cx, cy - r - size * 0.06);
      }
    }
    if (hud?.hits) this.drawTimingBar(cx, cy - r - size * 0.025, size, hud, state);

    // 원(구) 아래쪽: 콤보, 게이지, 점수 (Day 53: 콤보를 구 위가 아니라 아래로, 글자는 금빛)
    if (hud) {
      if (hud.combo >= 2) {
        ctx.fillStyle = 'rgba(255,226,176,0.42)';
        ctx.font = font(0.09, true, true);
        ctx.fillText(String(hud.combo), cx, cy + r + size * 0.075);
        ctx.fillStyle = 'rgba(255,226,176,0.26)';
        ctx.font = font(0.022, true, true);
        ctx.fillText('COMBO', cx, cy + r + size * 0.13);
      }
      ctx.fillStyle = 'rgba(255,226,176,0.34)';
      ctx.font = font(0.038, true, true);
      ctx.fillText(String(hud.score).padStart(7, '0'), cx, cy + r + size * 0.22);
      this.drawGauge(cx, cy + r + size * 0.165, size, hud, state);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = font(0.028);
    // 정식은 꼭 필요한 안내만, 버전·크기·fps 같은 개발용 글씨는 개발자 모드에서만 (Day 65)
    if (!state.dev) { if (state.notice) ctx.fillText(state.notice, cx, cy + r + size * 0.28); return; }
    ctx.fillText(state.message, cx, cy + r + size * 0.28);

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.font = font(0.025);
    const s = state.safe;
    ctx.fillText(state.version, cx, cy + r + size * 0.32);
    ctx.fillText(`${Math.round(layout.width)}×${Math.round(layout.height)} · 안전 영역 ${s.top}/${s.right}/${s.bottom}/${s.left} · 소리: ${state.audioState} · 보정 ${state.latencyMs}ms · ${state.fps ?? '-'}fps`, cx, cy + r + size * 0.36);
  }

  // 타이밍 막대 (Day 60): 가운데 = 딱 맞음, 왼쪽 = 빠름, 오른쪽 = 느림. 막대 폭 = ±Bad 범위.
  //  Perfect 범위는 조금 밝은 금빛 띠. 친 자리마다 짧은 세로 금(빠름 금빛, 느림 보랏빛, 서서히 사라짐). 맨 마지막 것은 조금 길게
  drawTimingBar(cx, y, size, hud, state) {
    const { ctx } = this;
    const b = state.timingCfg ?? { width: 0.34, alpha: 0.5 };
    const w = size * b.width, half = w / 2, range = hud.hitRange || 200;
    const perfect = (state.perfectMs ?? 50) / range * half;
    const h = Math.max(2, size * 0.006);
    ctx.fillStyle = `rgba(255,226,176,${0.12 * b.alpha / 0.5})`;
    ctx.fillRect(cx - half, y - h / 2, w, h);
    ctx.fillStyle = `rgba(255,226,176,${0.28 * b.alpha / 0.5})`;
    ctx.fillRect(cx - perfect, y - h / 2, perfect * 2, h);
    ctx.fillRect(cx - 0.5, y - h * 2.5, 1, h * 5);
    hud.hits.forEach((it, i) => {
      const x = cx + Math.max(-1, Math.min(1, it.diff / range)) * half;
      const last = i === hud.hits.length - 1;
      const mh = size * (last ? 0.03 : 0.02);
      const col = Math.abs(it.diff) <= (state.perfectMs ?? 50) ? '255,240,210' : it.diff < 0 ? '255,226,170' : '190,150,255';
      ctx.fillStyle = `rgba(${col},${b.alpha * it.fade})`;
      ctx.fillRect(x - 1, y - mh / 2, 2, mh);
    });
  }

  // 게이지 (Day 24): COMBO와 점수 사이에 가로 막대. 찬 곳은 금빛, 닳은 곳은 어두운 보랏빛 (Day 53, 색·크기는 config.gaugeBar)
  drawGauge(cx, y, size, hud, state) {
    const { ctx } = this;
    const g = state.gaugeBar;
    const w = size * g.width, h = Math.max(4, size * g.thick);
    const fw = (w * hud.gauge) / 100;
    ctx.fillStyle = hexA(g.empty, g.emptyAlpha);
    ctx.fillRect(cx - w / 2 + fw, y - h / 2, w - fw, h);
    ctx.fillStyle = hexA(g.fill, g.fillAlpha);
    ctx.shadowColor = g.fill;
    ctx.shadowBlur = this.glow * 0.6;
    ctx.fillRect(cx - w / 2, y - h / 2, fw, h);
    ctx.shadowBlur = 0;
  }

  // 결과 화면 (Day 24): 채보가 끝나면 덮어 그림. 랭크 크게, 점수, 정확도·최대 콤보, 판정별 개수, 빠름·느림, 버튼
  // 세로 화면은 위아래로 쌓고, 가로 화면(6키)은 왼쪽(랭크·점수)과 오른쪽(개수·버튼)으로 나눔
  drawResult(layout, state) {
    const res = state.result;
    if (!res) return;
    const { ctx } = this;
    const w = layout.width, h = layout.height;
    const size = Math.min(w, h);
    const wide = w > h;
    const accent = state.look?.sides?.bottom ?? '#00f0ff';
    const accent2 = state.look?.sides?.top ?? '#ff2bd6';
    const font = (px, bold = false, disp = false) => `${bold ? 'bold ' : ''}${Math.round(px)}px ${disp ? "'TBDisplay', " : ''}system-ui, sans-serif`;
    const FAIL = '#ff5a6e';
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 왼쪽(또는 위쪽): 곡 이름, 자동 플레이, FAIL, 랭크, 점수, 정확도·최대 콤보
    const lx = wide ? w * 0.3 : w / 2;
    const Y = wide
      ? { title: 0.12, auto: 0.2, fail: 0.28, rank: 0.46, score: 0.68, line: 0.79 }
      : { title: 0.1, auto: 0.145, fail: 0.2, rank: 0.29, score: 0.39, line: 0.44 };
    const rankPx = wide ? h * 0.3 : size * 0.24;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = font(size * (wide ? 0.06 : 0.048), true);
    ctx.fillText(res.title, lx, h * Y.title);
    if (res.auto) {
      ctx.fillStyle = hexA(accent, 0.9);
      ctx.font = font(size * (wide ? 0.045 : 0.036), true);
      ctx.fillText('자동 플레이', lx, h * Y.auto);
    }
    if (res.failed) {
      ctx.fillStyle = FAIL;
      ctx.font = font(size * (wide ? 0.07 : 0.06), true, true);
      ctx.shadowColor = FAIL;
      ctx.shadowBlur = this.glow;
      ctx.fillText('FAIL', lx, h * Y.fail);
      ctx.shadowBlur = 0;
    }
    if (res.practice) {
      // 연습 모드 (Day 27): 랭크·점수 대신 "연습 끝"만. 정확도·판정별 개수는 아래 그대로
      ctx.fillStyle = '#fff';
      ctx.font = font(size * (wide ? 0.1 : 0.09), true);
      ctx.shadowColor = accent;
      ctx.shadowBlur = this.glow;
      ctx.fillText('연습 끝', lx, h * (Y.rank + Y.score) / 2);
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = res.failed ? FAIL : '#fff';
      ctx.font = font(rankPx, true, true);
      ctx.shadowColor = res.failed ? FAIL : accent;
      ctx.shadowBlur = this.glow * 1.5;
      ctx.fillText(res.rank, lx, h * Y.rank);
      ctx.shadowColor = res.failed ? FAIL : accent2;
      ctx.shadowBlur = this.glow * 0.8;
      ctx.fillText(res.rank, lx, h * Y.rank);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = font(size * (wide ? 0.085 : 0.075), true, true);
      ctx.fillText(res.score, lx, h * Y.score);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = font(size * (wide ? 0.045 : 0.038));
    ctx.fillText(`정확도 ${res.accuracy}% · 최대 콤보 ${res.combo}`, lx, h * Y.line);

    // 오른쪽(또는 아래쪽): 판정별 개수 (왼쪽 칸), 빠름·느림 (오른쪽 칸)
    const gw = wide ? Math.min(w * 0.36, 320) : Math.min(w * 0.72, 300);
    const gx = (wide ? w * 0.75 : w / 2) - gw / 2;
    const gy = wide ? h * 0.14 : h * 0.51;
    const rowH = wide ? h * 0.1 : size * 0.065;
    const colW = gw / 2;
    const fs = size * (wide ? 0.048 : 0.04);
    const cell = (label, n, color, col, row) => {
      const x = gx + col * colW, y = gy + row * rowH;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = font(fs);
      ctx.fillText(label, x, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = `rgb(${color})`;
      ctx.font = font(fs, true, true);
      ctx.fillText(String(n), x + colW - colW * 0.12, y);
    };
    res.counts.forEach((c, i) => cell(c.name, c.n, JUDGE_COLORS[c.name] || '255,255,255', 0, i));
    cell('빠름', res.fast, '120,180,255', 1, 0);
    cell('느림', res.slow, '255,150,110', 1, 1);
    ctx.textAlign = 'center';

    // 버튼: 다시 하기(강조), 곡 선택 (연습 모드는 메인 메뉴·다시 하기·구간 다시 고르기)
    for (const b of state.resultButtons) {
      const main = !!b.main;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, b.h * 0.3);
      ctx.fillStyle = main ? hexA(accent, 0.18) : 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = main ? accent : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      if (main) { ctx.shadowColor = accent; ctx.shadowBlur = this.glow; }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = font(b.h * 0.38, true);
      const tw = ctx.measureText(b.label).width; // 글자가 버튼보다 길면 줄여서 (Day 27 연습 모드 버튼)
      if (tw > b.w * 0.9) ctx.font = font((b.h * 0.38 * b.w * 0.9) / tw, true);
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
    }
    if (!state.dev) return; // 버전은 개발자 모드에서만 (Day 65)
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = font(size * 0.025);
    ctx.fillText(state.version, w / 2, h - Math.max(14, size * 0.03) - (state.safe?.bottom ?? 0));
  }

  // 튜토리얼 안내 (Day 26): 반투명 바탕 위에 안내 글자(\n 줄바꿈)와 버튼 두 개. 멈춘 노트가 비쳐 보이게 바탕은 옅게
  drawGuide(layout, state) {
    const g = state.guide;
    if (!g) return;
    const { ctx } = this;
    const w = layout.width, h = layout.height;
    const size = Math.min(w, h);
    const wide = w > h;
    const accent = state.look?.sides?.bottom ?? '#00f0ff';
    ctx.fillStyle = g.end ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = g.text.split('\n');
    const fs = Math.max(16, size * (wide ? 0.05 : 0.045));
    const lh = fs * 1.45;
    const y0 = (wide ? h * 0.42 : h * 0.4) - ((lines.length - 1) * lh) / 2;
    ctx.font = `bold ${Math.round(fs)}px system-ui, sans-serif`;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#fff';
    lines.forEach((ln, i) => ctx.fillText(ln, w / 2, y0 + i * lh));
    ctx.shadowBlur = 0;
    for (const [i, b] of g.buttons.entries()) {
      const main = i === 0;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, b.h * 0.3);
      ctx.fillStyle = main ? hexA(accent, 0.25) : 'rgba(0,0,0,0.5)';
      ctx.fill();
      ctx.strokeStyle = main ? accent : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      if (main) { ctx.shadowColor = accent; ctx.shadowBlur = this.glow; }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(b.h * 0.38)}px system-ui, sans-serif`;
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
    }
  }

  // 일시정지 (Day 22): 길게 누르는 표시(원이 차오름), 6키 모서리 버튼, 일시정지 화면, 3·2·1
  drawPause(layout, state) {
    const { ctx } = this;
    const size = Math.min(layout.width, layout.height);
    const accent = state.look?.sides?.bottom ?? '#00f0ff';
    const tg = state.pauseTarget;
    if (tg) {
      if (tg.button && !state.orbCorner) {
        // 6키: 모서리의 작은 원 버튼 (두 줄 ‖ 표시). Day 54부터는 그 자리에 구를 그려서 안 씀
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tg.x, tg.y, tg.r * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        const bw = tg.r * 0.16, bh = tg.r * 0.6;
        ctx.fillRect(tg.x - bw * 2, tg.y - bh / 2, bw, bh);
        ctx.fillRect(tg.x + bw, tg.y - bh / 2, bw, bh);
      }
      if (tg.p > 0) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(3, size * 0.008);
        ctx.shadowColor = accent;
        ctx.shadowBlur = this.glow;
        ctx.beginPath();
        ctx.arc(tg.x, tg.y, tg.button ? tg.r * 0.8 : tg.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tg.p);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    const pz = state.pause;
    if (!pz || !pz.mode) return;
    // 일시정지 화면 (Day 55): 유리판은 HTML(js/ui/pausemenu.js)이 그림. 여기서는 이어하기 3·2·1만
    if (pz.mode !== 'count') return;
    const w = layout.width, h = layout.height;
    // 금빛 고리가 1초마다 한 바퀴 차오르고 가운데 숫자. 4면은 구 자리, 6키는 화면 가운데
    const cx = layout.six ? w / 2 : layout.center.x, cy = layout.six ? h / 2 : layout.center.y;
    const left = Math.max(0, (pz.countLeftMs ?? 0) / 1000);
    const f = left - Math.floor(left); // 지금 숫자의 남은 몫 (고리가 1 → 0으로 줄어듦)
    const rr = Math.max(size * 0.13, 40);
    ctx.save();
    ctx.fillStyle = 'rgba(4,4,12,.35)'; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,214,150,.18)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,150,.95)'; ctx.shadowColor = 'rgb(255,214,150)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke();
    ctx.shadowBlur = 0;
    const pop = 1 + Math.max(0, f - 0.8) * 1.5;
    ctx.font = `700 ${Math.round(rr * 0.9 * pop)}px Cinzel, 'TBDisplay', serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255,248,232,${0.4 + 0.6 * Math.min(1, f * 3)})`;
    if (!layout.six && h > w) { ctx.translate(cx, cy); ctx.rotate(Math.PI / 2); ctx.translate(-cx, -cy); } // 4면 세로 화면: 숫자도 가로 방향
    ctx.fillText(String(pz.count), cx, cy + rr * 0.06);
    ctx.restore();
  }
}

// 그리는 해상도 배율. 기본은 폰 화면 그대로(devicePixelRatio).
// 버벅임 시험용 (Day 21): 주소 뒤 ?dpr=2 또는 ?dpr=1 이면 그 배율로 낮춰 그림 (덜 선명하지만 가벼움)
function renderDpr() {
  const want = Number(new URLSearchParams(location.search).get('dpr'));
  const dev = window.devicePixelRatio || 1;
  return want > 0 ? Math.min(dev, want) : dev;
}

// 진행도 t에서 크기 비율 (원근). 판정선을 지난 노트(t > 1)는 원근식을 그대로 쓰면
// 분모가 0을 지나 반대편에 뒤집혀 나타나므로, 판정선 뒤로는 천천히 조금만 더 밀려나게 한다.
export function scaleAt(t, D) {
  return t <= 1 ? 1 / (1 + D * (1 - t)) : 1 + (t - 1) * 0.5;
}

// 롱노트 꼬리(끝점) 표시: 머리보다 얇은 막대를 그릴 노트 목록에 끼워 넣는다 (먼 것부터 그리도록 정렬)
export function withLongTails(notes) {
  const out = [];
  for (const n of notes) {
    out.push(n);
    if (n.long && n.tEnd > 0 && (n.tailFade ?? 1) > 0) out.push({ key: n.key, t: n.tEnd, fade: n.fade * 0.9 * (n.tailFade ?? 1), size: 0.45 });
  }
  return out.sort((a, b) => a.t - b.t);
}

// 판정 글자 색 (r,g,b)
const JUDGE_COLORS = { // Day 53: 금빛 (좋을수록 밝게), 놓침·함정은 어두운 보랏빛
  Perfect: '255,240,205',
  Great: '255,214,150',
  Good: '230,186,120',
  Bad: '196,146,104',
  Miss: '160,110,240',
  Trap: '130,70,220',
};

// 함정 노트 X 표시 (Day 41): 중심 m, 반지름 r, 선 두께 lw
export function drawX(ctx, m, r, lw, a) {
  ctx.strokeStyle = `rgba(255,255,255,${0.95 * a})`;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(m.x - r, m.y - r); ctx.lineTo(m.x + r, m.y + r);
  ctx.moveTo(m.x + r, m.y - r); ctx.lineTo(m.x - r, m.y + r);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

// 판정선 위에서 한 레인이 차지하는 구간 (양 끝점). 모서리 레인은 판정선 끝(교차점)까지로 자름
//  레인 번호가 소수면(레인 교환으로 미끄러지는 중, Day 40) 격자 사이를 곧게 나눈 자리
function laneSegment(layout, side, lane) {
  const g = layout.grid;
  const at = (arr, f) => { const i = Math.max(0, Math.min(arr.length - 2, Math.floor(f))); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); };
  const xs = { [lane]: at(g.xs, lane), [lane + 1]: at(g.xs, lane + 1) };
  const ys = { [lane]: at(g.ys, lane), [lane + 1]: at(g.ys, lane + 1) };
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

// 모서리 키의 판정선 교차점
function cornerPoint(layout, id) {
  const ln = layout.lines;
  return { x: id[1] === 'L' ? ln.left.x1 : ln.right.x1, y: id[0] === 'T' ? ln.top.y1 : ln.bottom.y1 };
}

// '#rrggbb' 색에 투명도 붙이기
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
