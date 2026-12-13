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
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, w, h);
    if (!layout) {
      if (state.fatal) this.drawFatal(state.fatal, state.version, w, h);
      return;
    }
    this.glow = state.theme && state.glowOn ? state.theme.glow : 0; // 빛 번짐 (Day 19 테마)
    // 원근 변화 (Day 39): 노트·원근선·가운데 원은 옮긴 소실점(state.vp)으로. 판정선·누르는 칸·글자는 그대로
    // 레인 교환 (Day 40): 키·노트는 옮긴 배치(state.swapLayout)로
    const sw = state.swapLayout ?? layout;
    const fl = state.vp ? { ...sw, center: { ...sw.center, x: state.vp.x, y: state.vp.y } } : sw;

    if (state.theme) this.drawBackground(state.theme, w, h, fl.center);
    if (state.theme?.rings) this.drawRings(fl, state);
    this.drawEdgeBars(style, w, h);
    if (state.laneStripes) this.drawLaneStripes(fl);
    if (state.laneLights) this.drawLaneLights(fl, style, state.notes);
    this.drawGuides(fl, style);
    this.drawKeys(sw, state.pressed);
    this.drawLaneTicks(layout);
    this.drawJudgeLines(layout, style);
    this.drawSpawn(fl, state.pulse, state.theme?.center);
    this.drawLongBodies(fl, style, state);
    this.drawNotes(fl, style, { ...state, notes: withLongTails(state.notes) });
    this.drawLasers(fl, style, state);
    this.drawFlashes(fl, style, state);
    this.drawText(layout, state);
    this.drawResult(layout, state);
    this.drawGuide(layout, state);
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

  // 바닥 줄무늬 (설정): 레인을 하나 걸러 아주 연하게 칠함
  drawLaneStripes(layout) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (const side of Object.keys(layout.lanes)) {
      layout.lanes[side].forEach((_, i) => {
        if (i % 2 === 1) fillWedge(ctx, layout, side, i);
      });
    }
  }

  // 노트 레인 빛 (설정): 노트가 날아가는 레인을 그 면 색으로 은은하게 밝힘 (가까워질수록 진하게)
  drawLaneLights(layout, style, notes) {
    const { ctx } = this;
    for (const n of notes) {
      const key = layout.keys[n.key];
      if (!key) continue;
      for (const { side, lane } of key.lanes) {
        ctx.fillStyle = hexA(style.colors[side], (0.04 + 0.12 * n.t) * n.fade * (n.headFade ?? 1));
        fillWedge(ctx, layout, side, lane);
      }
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
  drawJudgeLines(layout, style) {
    const { ctx } = this;
    ctx.lineWidth = style.lineWidth;
    ctx.lineCap = 'butt';
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const l = layout.lines[side];
      ctx.strokeStyle = style.colors[side];
      ctx.shadowColor = style.colors[side];
      ctx.shadowBlur = this.glow;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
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

  // 원근 네모 줄 (Day 19 테마 rings): 판정선 네모를 가운데 쪽으로 줄인 연한 네모 몇 개 (깊이감)
  drawRings(layout, state) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const { L, T, R, B } = { L: layout.lines.left.x1, T: layout.lines.top.y1, R: layout.lines.right.x1, B: layout.lines.bottom.y1 };
    ctx.strokeStyle = hexA(state.theme.center, state.theme.rings);
    ctx.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      const s = scaleAt(k / 6, state.perspectiveDepth);
      ctx.strokeRect(cx + (L - cx) * s, cy + (T - cy) * s, (R - L) * s, (B - T) * s);
    }
  }

  // 노트: 레인의 판정선 구간을 중앙(소실점) 쪽으로 원근 축소해서 그린다.
  // 진행도 t에서 크기 비율 s = 1 / (1 + D·(1-t)) (D = 원근 깊이). 중앙에서 작게 → 판정선에서 원래 크기.
  // 모서리 키 노트는 두 면의 끝 레인을 이어 ㄱ·ㄴ 모양 하나로 그린다.
  drawNotes(layout, style, state) {
    const { ctx } = this;
    const { x: cx, y: cy } = layout.center;
    const D = state.perspectiveDepth;
    for (const n0 of state.notes) {
      const key = layout.keys[n0.key];
      if (!key) continue;
      // 배니시·어페어 (Day 38): 롱노트 머리는 headFade만큼 (0이면 안 그림)
      const n = n0.headFade == null ? n0 : { ...n0, fade: n0.fade * n0.headFade };
      if (n.fade <= 0) continue;
      const s = scaleAt(n.t, D);
      const p = (q) => ({ x: cx + (q.x - cx) * s, y: cy + (q.y - cy) * s });
      const th = state.noteThickness * s * (n.size ?? 1);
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
        const col = n.trap ?? style.colors[side]; // 함정(Day 41)은 함정 색
        ctx.fillStyle = hexA(col, 0.95 * n.fade);
        ctx.shadowColor = col;
        ctx.shadowBlur = this.glow * s * n.fade;
        ctx.beginPath();
        ctx.moveTo(a.x - out[0] * h, a.y - out[1] * h);
        ctx.lineTo(b.x - out[0] * h, b.y - out[1] * h);
        ctx.lineTo(b.x + out[0] * h, b.y + out[1] * h);
        ctx.lineTo(a.x + out[0] * h, a.y + out[1] * h);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        // 레이저 노트 (Day 43): 하얀 빛 테두리
        if (n.laser) {
          ctx.strokeStyle = `rgba(255,255,255,${0.95 * n.fade})`;
          ctx.lineWidth = Math.max(1.5, 2.5 * s);
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = Math.max(4, this.glow) * s * n.fade;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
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
      // 함정 (Day 41): 가운데에 흰 X (모서리 노트는 꺾이는 점에)
      if (n.trap) {
        const m = corner ? p(cornerPoint(layout, key.id)) : { x: (center[0][0].x + center[0][1].x) / 2, y: (center[0][0].y + center[0][1].y) / 2 };
        drawX(ctx, m, Math.max(5, th * 0.9), Math.max(1.5, 2.5 * s), n.fade);
      }
    }
  }

  // 롱노트 몸통 (Day 8): 머리(t)와 꼬리(tEnd) 사이를 레인 모양 그대로 반투명 띠로 칠한다.
  // 원근 때문에 중앙 쪽(꼬리)은 좁고 판정선 쪽(머리)은 넓은 사다리꼴이 된다.
  // 모서리 롱노트는 두 면의 사다리꼴이 대각선에서 만나 ㄱ·ㄴ 모양 띠가 된다.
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
      const corner = key.lanes.length > 1;
      const cp = corner ? cornerPoint(layout, key.id) : null;
      const alpha = state.longBodyAlpha * n.fade * (n.holding ? 1.5 : 1);
      for (const { side, lane } of key.lanes) {
        const { a, b } = laneSegment(layout, side, lane);
        const along = side === 'top' || side === 'bottom' ? [1, 0] : [0, 1];
        // 이웃 레인과 살짝 띄우기 (모서리 노트의 교차점 쪽은 띄우지 않음)
        const isCp = (q) => cp && Math.hypot(q.x - cp.x, q.y - cp.y) < 0.5;
        const inset = (q, sign, s) => (isCp(q) ? p(q, s) : { x: p(q, s).x + along[0] * sign * 3 * s, y: p(q, s).y + along[1] * sign * 3 * s });
        ctx.fillStyle = hexA(style.colors[side], alpha);
        ctx.beginPath();
        const h1 = inset(a, 1, sh), h2 = inset(b, -1, sh), t2 = inset(b, -1, st), t1 = inset(a, 1, st);
        ctx.moveTo(h1.x, h1.y); ctx.lineTo(h2.x, h2.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t1.x, t1.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // 레이저 발사 (Day 43): 맞힌 레인의 판정선에서 반대편(상↔하, 좌↔우) 같은 번호 레인의 판정선까지 곧은 빛줄기
  drawLasers(layout, style, state) {
    if (!state.lasers?.length) return;
    const { ctx } = this;
    const opp = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of state.lasers) {
      const key = layout.keys[l.key];
      if (!key || key.lanes.length !== 1) continue;
      const { side, lane } = key.lanes[0];
      const s1 = laneSegment(layout, side, lane), s2 = laneSegment(layout, opp[side], lane);
      const col = style.colors[side];
      ctx.fillStyle = hexA(col, l.a);
      ctx.shadowColor = col;
      ctx.shadowBlur = Math.max(8, this.glow * 2) * l.a;
      ctx.beginPath();
      ctx.moveTo(s1.a.x, s1.a.y); ctx.lineTo(s1.b.x, s1.b.y); ctx.lineTo(s2.b.x, s2.b.y); ctx.lineTo(s2.a.x, s2.a.y);
      ctx.closePath();
      ctx.fill();
      // 가운데 흰 심
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,255,255,${l.a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo((s1.a.x + s1.b.x) / 2, (s1.a.y + s1.b.y) / 2);
      ctx.lineTo((s2.a.x + s2.b.x) / 2, (s2.a.y + s2.b.y) / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 맞힌 노트 번쩍임: 판정선 위에 그 노트 모양을 면 색으로 두껍게 그렸다가 빠르게 사라짐
  drawFlashes(layout, style, state) {
    if (!state.flashes || !state.flashes.length) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.flashes) {
      const grow = 1 + (1 - f.a) * 1.5; // 사라지면서 조금 두꺼워짐
      this.drawNotes(layout, style, {
        ...state,
        notes: [{ key: f.key, t: 1, fade: f.a * 0.9 }],
        noteThickness: state.noteThickness * 1.6 * grow,
      });
    }
    ctx.restore();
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
  drawText(layout, state) {
    if (state.result) return; // 결과 화면(Day 24)이 떠 있으면 가운데 글자는 숨김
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
        ctx.fillStyle = `rgba(${hud.timing === 'fast' ? '120,180,255' : '255,150,110'},${0.5 * hud.alpha})`;
        ctx.font = font(0.032, true, true);
        ctx.fillText(hud.timing === 'fast' ? 'FAST' : 'SLOW', cx, cy - r - size * 0.06);
      }
    }

    // 원 아래쪽: 콤보, 점수
    if (hud) {
      if (hud.combo >= 2) {
        // 콤보 (Day 19 보완): 가운데 원 자리에 조금 더 크게, COMBO 글자는 원 바로 아래
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.font = font(0.09, true, true);
        ctx.fillText(String(hud.combo), cx, cy);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.font = font(0.022, true, true);
        ctx.fillText('COMBO', cx, cy + r + size * 0.04);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = font(0.038, true, true);
      ctx.fillText(String(hud.score).padStart(7, '0'), cx, cy + r + size * 0.17);
      this.drawGauge(cx, cy + r + size * 0.105, size, hud, state);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = font(0.028);
    ctx.fillText(state.message, cx, cy + r + size * 0.23);

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.font = font(0.025);
    const s = state.safe;
    ctx.fillText(state.version, cx, cy + r + size * 0.27);
    ctx.fillText(`${Math.round(layout.width)}×${Math.round(layout.height)} · 안전 영역 ${s.top}/${s.right}/${s.bottom}/${s.left} · 소리: ${state.audioState} · 보정 ${state.latencyMs}ms · ${state.fps ?? '-'}fps`, cx, cy + r + size * 0.31);
  }

  // 게이지 (Day 24): COMBO와 점수 사이에 가로 막대. 찬 곳은 파란색, 닳은 곳은 빨간색 (Day 24 보완, 색·크기는 config.gaugeBar)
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
    const accent = state.theme?.sides?.bottom ?? '#00f0ff';
    const accent2 = state.theme?.sides?.top ?? '#ff2bd6';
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
    const accent = state.theme?.sides?.bottom ?? '#00f0ff';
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
    const accent = state.theme?.sides?.bottom ?? '#00f0ff';
    const tg = state.pauseTarget;
    if (tg) {
      if (tg.button) {
        // 6키: 모서리의 작은 원 버튼 (두 줄 ‖ 표시)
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
    const w = layout.width, h = layout.height;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (pz.mode === 'count') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `bold ${Math.round(size * 0.22)}px 'TBDisplay', system-ui, sans-serif`;
      ctx.shadowColor = accent;
      ctx.shadowBlur = this.glow * 1.5;
      ctx.fillText(String(pz.count), w / 2, h / 2);
      ctx.shadowBlur = 0;
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, w, h);
    const bs = pz.buttons;
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(Math.max(22, size * 0.065))}px system-ui, sans-serif`;
    ctx.shadowColor = accent;
    ctx.shadowBlur = this.glow;
    ctx.fillText('일시정지', w / 2, bs[0].y - bs[0].h * 0.9);
    ctx.shadowBlur = 0;
    for (const [i, b] of bs.entries()) {
      const main = i === 0;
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
      ctx.font = `bold ${Math.round(b.h * 0.38)}px system-ui, sans-serif`;
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
    }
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
const JUDGE_COLORS = {
  Perfect: '140,240,255',
  Great: '130,255,150',
  Good: '255,220,110',
  Bad: '255,160,90',
  Miss: '255,90,110',
  Trap: '255,40,70',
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
