// 판정과 점수 (Day 3). 그리기와 분리된 순수 로직.
// 판정 시각은 노트의 time(채보 시간값)으로만 정한다. 화면 위치(스크롤 맵)는 판정에 쓰지 않는다.
//
// 점수 = 만점 × (판정 비율의 합 ÷ 전체 노트 수), 반올림.
//  - 전체 노트 수를 모르는 데모에서는 "지금까지 판정된 노트 수"로 나눈다 (지금까지의 실력 그대로 환산).
//  - 채보가 생기면(Day 4) setTotal(노트 수)로 전체 수를 알려 주면 된다.
//  - 나눗셈 결과를 마지막에 한 번만 반올림하므로 노트 수가 몇 개든 전부 Perfect면 정확히 만점이다.

export class Judge {
  constructor(cfg) {
    this.cfg = cfg;
    this.windows = cfg.judge;                       // 좁은 것부터
    this.maxWindow = this.windows[this.windows.length - 1].ms;
    this.reset();
  }

  reset() {
    this.total = null;      // 전체 노트 수 (모르면 null)
    this.judged = 0;        // 판정된 노트 수
    this.ratioSum = 0;      // 판정 비율의 합
    this.combo = 0;
    this.maxCombo = 0;
    this.gauge = 50;        // 게이지 (%). 표시·실패 처리는 Day 24
    this.counts = {};       // 판정별 개수
    this.fast = 0;
    this.slow = 0;
    this.last = null;       // 마지막 판정 { name, timing('fast'|'slow'|null), at }
  }

  setTotal(n) { this.total = n; }

  get score() {
    const div = this.total ?? this.judged;
    return div > 0 ? Math.round((this.cfg.maxScore * this.ratioSum) / div) : 0;
  }

  // key 키를 now(ms)에 눌렀을 때. notes에서 아직 판정 안 된 그 키의 노트 중 가장 가까운 것을 판정한다.
  // 판정한 노트를 돌려주고, 범위 안에 노트가 없으면 null (헛누름: 아무 일 없음).
  press(notes, key, now) {
    let best = null;
    for (const n of notes) {
      if (n.key !== key || n.judged) continue;
      const d = Math.abs(now - n.time);
      if (d <= this.maxWindow && (!best || d < Math.abs(now - best.time))) best = n;
    }
    if (!best) return null;
    const diff = now - best.time;                       // 음수 = 빠름, 양수 = 느림
    const w = this.windows.find((x) => Math.abs(diff) <= x.ms);
    const timing = w === this.windows[0] ? null : diff < 0 ? 'fast' : 'slow';
    this.apply(best, w, timing, now);
    return best;
  }

  // 판정 범위를 지나도록 안 눌린 노트를 Miss 처리. Miss가 된 노트 목록을 돌려준다.
  update(notes, now) {
    const missed = [];
    for (const n of notes) {
      if (!n.judged && now - n.time > this.maxWindow) {
        this.apply(n, this.cfg.miss, null, now);
        missed.push(n);
      }
    }
    return missed;
  }

  apply(note, w, timing, now) {
    note.judged = w.name;
    this.judged++;
    this.ratioSum += w.ratio;
    this.counts[w.name] = (this.counts[w.name] || 0) + 1;
    this.combo = w.combo ? this.combo + 1 : 0;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.gauge = Math.min(100, Math.max(0, this.gauge + w.gauge));
    if (timing === 'fast') this.fast++;
    if (timing === 'slow') this.slow++;
    this.last = { name: w.name, timing, at: now };
  }
}
