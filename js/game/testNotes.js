// [임시 테스트] 노트가 중앙에서 나타나 임의의 판정선 레인으로 날아가는 것만 보여 준다.
// Day 2에서 스크롤 맵 기반 진짜 노트 시스템으로 바꾼다. 판정 없음.

export class TestNoteSpawner {
  constructor(cfg, lanes) {
    this.cfg = cfg;       // { travelMs, intervalMs }
    this.lanes = lanes;   // { top: 4, bottom: 4, left: 8, right: 8 }
    this.notes = [];      // { side, lane, start }
    this.next = 0;
  }

  // now: ms. 노트마다 진행도 t(0=생성, 1=판정선 도착)를 계산해 돌려준다
  update(now) {
    if (now >= this.next) {
      const sides = Object.keys(this.lanes);
      const side = sides[Math.floor(Math.random() * sides.length)];
      const lane = Math.floor(Math.random() * this.lanes[side]);
      this.notes.push({ side, lane, start: now });
      this.next = now + this.cfg.intervalMs;
    }
    const fade = this.cfg.fadeMs;
    this.notes = this.notes.filter((n) => now - n.start < this.cfg.travelMs + fade);
    return this.notes.map((n) => {
      const t = (now - n.start) / this.cfg.travelMs;
      return { side: n.side, lane: n.lane, t: Math.min(t, 1), fade: t > 1 ? 1 - ((now - n.start - this.cfg.travelMs) / fade) : 1 };
    });
  }
}
