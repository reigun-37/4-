// 클리어 빛기둥 (Day 55). Day 50 시험 화면(beam.html)의 빛기둥을 실제 게임용으로 옮김. 그리기만 한다.
// 구 자리 o = { x, y, r } 에서: 빛 고리가 모임(0~0.45초) → 위로 빛기둥이 쭉 솟음 → 빛 알갱이가 흩날리며 빛 덩어리가 위로 떠남
// a = 빛기둥 시작부터 지난 초, W = 화면 폭. 3.2초면 끝
const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

export class LightBeam {
  constructor() { this.sparks = []; this.prev = null; }

  // 구가 완전한 구로 바뀌는 정도 (빛이 터지는 순간, 0 → 1)
  whole(a) { return clamp01((a - 0.42) / 0.3); }
  // 구가 빛을 모으며 밝아지는 정도와 말랑하게 늘어나는 비율
  squash(a) {
    const kick = a > 0.45 ? Math.exp(-(a - 0.45) * 7) * Math.sin((a - 0.45) * 30) * 0.12 : -0.08 * clamp01(a / 0.45);
    return { sx: 1 - kick * 0.6, sy: 1 + kick, glow: clamp01(a / 0.45) * (1 - clamp01((a - 0.5) / 1.2)) };
  }

  draw(ctx, o, a, W) {
    const now = performance.now() / 1000, dt = this.prev == null ? 0 : Math.min(0.05, now - this.prev);
    this.prev = now;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 구 뒤 빛 (모이는 동안)
    const gl = this.squash(a).glow;
    if (gl > 0) {
      const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 4);
      g.addColorStop(0, `rgba(255,240,200,${0.6 * gl})`); g.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = g; ctx.fillRect(o.x - o.r * 4, o.y - o.r * 4, o.r * 8, o.r * 8);
    }
    // 모이는 빛 고리 (0~0.45초)
    if (a >= 0 && a < 0.5) {
      const rr = o.r * (3.2 - 2.4 * ease(a / 0.45));
      ctx.strokeStyle = `rgba(255,232,180,${0.7 * clamp01(a / 0.15)})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(o.x, o.y, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // 빛기둥: 0.45초에 위로 쭉 (0.25초), 1.1초부터 가늘어지며 사라짐
    const b = a - 0.45;
    if (b > 0 && b < 2.8) {
      const reach = ease(b / 0.25);
      const top = o.y - (o.y + 40) * reach;
      const fade = 1 - clamp01((b - 0.7) / 1.4);
      const wide = o.r * (0.55 + 0.9 * Math.exp(-b * 5)) * (0.4 + 0.6 * fade);
      for (const [w, al, col] of [[wide * 3.2, 0.18, '255,214,150'], [wide * 1.6, 0.35, '255,236,196'], [wide * 0.55, 0.95, '255,252,240']]) {
        const g = ctx.createLinearGradient(o.x - w, 0, o.x + w, 0);
        g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},${al * fade})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(o.x - w, top, w * 2, o.y - top);
      }
      // 아래쪽 뿌리 빛
      const g2 = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 3);
      g2.addColorStop(0, `rgba(255,250,235,${0.9 * fade})`); g2.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = g2; ctx.fillRect(o.x - o.r * 3, o.y - o.r * 3, o.r * 6, o.r * 6);
      // 터지는 순간 십자 반짝
      const fl = Math.exp(-b * 6);
      if (fl > 0.02) {
        ctx.fillStyle = `rgba(255,252,240,${fl})`;
        ctx.fillRect(o.x - W, o.y - 1.5, W * 2, 3);
        ctx.fillRect(o.x - 1.5, o.y - o.r * 6, 3, o.r * 12);
      }
      // 빛 알갱이: 기둥을 따라 올라가고, 옆으로 흩날림
      if (b < 1.4) for (let i = 0; i < 3; i++) {
        const side = Math.random() < 0.35;
        this.sparks.push({
          x: o.x + (Math.random() - 0.5) * wide * 1.2, y: side ? o.y : o.y - Math.random() * (o.y - top),
          vx: (Math.random() - 0.5) * (side ? 260 : 40), vy: -(side ? 80 + Math.random() * 160 : 200 + Math.random() * 400),
          life: 0.6 + Math.random() * 0.9, age: 0, s: 1 + Math.random() * 2.2,
        });
      }
      // 위로 떠나는 빛 덩어리 (메인 신전에서 구에 떨어질 빛)
      const up = clamp01((b - 0.15) / 1.3);
      if (up > 0 && up < 1) {
        const y = o.y - (o.y + 60) * ease(up);
        const g3 = ctx.createRadialGradient(o.x, y, 0, o.x, y, o.r * 1.4);
        g3.addColorStop(0, 'rgba(255,255,250,1)'); g3.addColorStop(0.3, 'rgba(255,240,200,.6)'); g3.addColorStop(1, 'rgba(255,220,160,0)');
        ctx.fillStyle = g3; ctx.fillRect(o.x - o.r * 1.4, y - o.r * 1.4, o.r * 2.8, o.r * 2.8);
      }
    }
    // 빛 알갱이 움직이기
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.age += dt; if (p.age > p.life) { this.sparks.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97;
      ctx.fillStyle = `rgba(255,238,200,${1 - p.age / p.life})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export { ease };
