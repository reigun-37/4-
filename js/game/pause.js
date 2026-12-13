// 일시정지와 재개 (Day 22). 그리기와 판정은 모른다. 버튼 위치와 상태만 관리한다.
//  - 4면: 가운데 원을, 가로 6키: 오른쪽 위 빈 모서리의 작은 버튼을 누르면 일시정지
//    (config.pause.holdMs만큼 길게 눌러야 함. Day 22 보완: 0 = 누르는 순간 바로)
//  - 일시정지 화면: 이어하기(3·2·1 센 뒤 멈춘 자리부터), 처음부터 다시, 나가기(메뉴로)
//  - 다른 앱으로 가거나 화면이 꺼지거나 멈췄다 돌아오면 자동 일시정지 (js/main.js)
// 좌표는 모두 배치 좌표 (가로 6키는 눕혀 든 화면 기준, js/game/layout6.js)

export const PAUSE_ITEMS = [
  { id: 'resume', label: '이어하기' },
  { id: 'restart', label: '처음부터 다시' },
  { id: 'exit', label: '나가기' },
];

export class PauseControl {
  constructor(cfg) {
    this.cfg = cfg;      // config.pause { holdMs, countdownSec, gapMs }
    this.mode = null;    // null(플레이 중) | 'menu'(일시정지 화면) | 'count'(이어하기 3·2·1)
    this.countStart = 0;
    this.hold = null;    // 길게 누르는 중 { pointerId, start }
  }

  get active() { return this.mode !== null; }

  // 일시정지를 누르는 곳: 4면은 가운데 원, 6키는 모서리 버튼 { x, y, r }
  target(layout) {
    if (!layout.six) {
      const c = layout.center;
      return { x: c.x, y: c.y, r: Math.max(c.r * 1.5, 36) };
    }
    const short = Math.min(layout.width, layout.height);
    const r = Math.max(22, short * 0.055);
    const { R, T } = layout.frame;
    return { x: R - r, y: T + r, r, button: true };
  }

  // 일시정지 화면 버튼 위치 (화면 가운데에 세로로)
  buttons(layout) {
    const { width: w, height: h } = layout;
    const short = Math.min(w, h);
    const bw = Math.min(w * 0.7, 300);
    const bh = Math.max(46, short * 0.11);
    const gap = bh * 0.3;
    const total = PAUSE_ITEMS.length * bh + (PAUSE_ITEMS.length - 1) * gap;
    const y0 = h / 2 - total / 2 + bh * 0.4;
    return PAUSE_ITEMS.map((it, i) => ({ ...it, x: w / 2 - bw / 2, y: y0 + i * (bh + gap), w: bw, h: bh }));
  }

  hitButton(layout, x, y) {
    return this.buttons(layout).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
  }

  isOnTarget(layout, x, y) {
    const t = this.target(layout);
    return Math.hypot(x - t.x, y - t.y) <= t.r * (t.button ? 1.3 : 1);
  }

  startHold(pointerId) { this.hold = { pointerId, start: performance.now() }; }
  endHold(pointerId) { if (this.hold && (pointerId === undefined || this.hold.pointerId === pointerId)) this.hold = null; }

  // 길게 누른 정도 0~1 (화면에 원이 차오르는 표시)
  holdProgress() {
    if (!this.hold) return 0;
    if (this.cfg.holdMs <= 0) return 1; // 0이면 누르는 순간 바로 (Day 22 보완)
    return Math.min(1, (performance.now() - this.hold.start) / this.cfg.holdMs);
  }

  open() { this.mode = 'menu'; this.hold = null; }
  close() { this.mode = null; this.hold = null; }
  startCount() { this.mode = 'count'; this.countStart = performance.now(); }

  // 이어하기 3·2·1: 남은 숫자 (0이면 다 셌음)
  countLeft() {
    const left = this.cfg.countdownSec - (performance.now() - this.countStart) / 1000;
    return left > 0 ? Math.ceil(left) : 0;
  }
}
