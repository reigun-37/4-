// [임시 테스트] 노트가 중앙에서 나타나 임의의 판정선 레인으로 날아가는 것만 보여 준다.
// Day 2에서 스크롤 맵 기반 진짜 노트 시스템으로 바꾼다. 판정 없음.

export class TestNoteSpawner {
  constructor(cfg, keyCount) {
    this.cfg = cfg;           // { travelMs, intervalMs, fadeMs }
    this.keyCount = keyCount; // 서로 다른 키 수 (16). 모서리 키 노트는 ㄱ·ㄴ 모양 하나로 내려온다
    this.notes = [];          // { key, start }
    this.next = 0;
  }

  // now: ms. 노트마다 진행도 t(0=생성, 1=판정선 도착)를 계산해 돌려준다
  update(now) {
    if (now >= this.next) {
      const key = Math.floor(Math.random() * this.keyCount);
      this.notes.push({ key, start: now });
      this.next = now + this.cfg.intervalMs;
    }
    const fade = this.cfg.fadeMs;
    this.notes = this.notes.filter((n) => now - n.start < this.cfg.travelMs + fade);
    return this.notes.map((n) => {
      const t = (now - n.start) / this.cfg.travelMs;
      return { key: n.key, t: Math.min(t, 1), fade: t > 1 ? 1 - ((now - n.start - this.cfg.travelMs) / fade) : 1 };
    });
  }
}
